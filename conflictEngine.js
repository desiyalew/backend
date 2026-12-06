import {
  CONFIRMED_SCHEDULE_STATUSES, CATEGORY_META, WORKING_HOURS, LIFECYCLE_LABELS
} from "../config/constants.js";

export function addInterval(baseMs, type, n) {
  const d = new Date(baseMs);
  if (type === "daily") d.setDate(d.getDate() + n);
  else if (type === "weekly") d.setDate(d.getDate() + 7 * n);
  else if (type === "monthly") d.setMonth(d.getMonth() + n);
  else if (type === "quarterly") d.setMonth(d.getMonth() + 3 * n);
  else if (type === "annual") d.setFullYear(d.getFullYear() + n);
  return d.getTime();
}

export function expandOccurrences(schedule, horizonEnd, maxCount = 90) {
  const duration = schedule.endAt - schedule.startAt;
  const rec = schedule.recurrence || { type: "none" };
  if (!rec.type || rec.type === "none") return [{ start: schedule.startAt, end: schedule.endAt }];
  const until = Math.min(rec.until || horizonEnd, horizonEnd);
  const occurrences = [];
  let i = 0;
  while (occurrences.length < maxCount) {
    const start =
      rec.type === "custom"
        ? schedule.startAt + i * (rec.intervalDays || 1) * 86400000
        : addInterval(schedule.startAt, rec.type, i);
    if (start > until) break;
    occurrences.push({ start, end: start + duration });
    i += 1;
  }
  return occurrences;
}

export function occurrencesInRange(schedules, rangeStart, rangeEnd) {
  const out = [];
  (schedules || []).forEach((s) => {
    if (["cancelled", "rejected"].includes(s.status)) return;
    expandOccurrences(s, rangeEnd, 120).forEach((o) => {
      if (o.end > rangeStart && o.start < rangeEnd) {
        out.push({ schedule: s, start: o.start, end: o.end });
      }
    });
  });
  return out.sort((a, b) => a.start - b.start);
}

export function techniciansInvolved(schedule, teams) {
  if (schedule.scopeType === "team") {
    const team = (teams || []).find((t) => t.id === schedule.teamId);
    return team ? team.technicianIds : [];
  }
  return schedule.technicianId ? [schedule.technicianId] : [];
}

export function rangesOverlap(aFrom, aTo, bFrom, bTo) {
  return aFrom <= bTo && bFrom <= aTo;
}

export function firstOverlap(occA, occB) {
  for (const a of occA) {
    for (const b of occB) {
      if (a.start < b.end && b.start < a.end) return { a, b };
    }
  }
  return null;
}

export function isWithinWorkingHours(ms) {
  const h = new Date(ms).getHours();
  return h >= WORKING_HOURS.startHour && h < WORKING_HOURS.endHour;
}

export function isHoliday(ms, holidays) {
  const d = new Date(ms).toISOString().slice(0, 10);
  return (holidays || []).includes(d);
}

export function findScheduleConflicts(candidate, allSchedules, teams, unavailability, opts = {}) {
  const horizon = opts.horizon || Date.now() + 366 * 86400000;
  const others = (allSchedules || []).filter(
    (s) => s.id !== candidate.id && !["cancelled", "rejected"].includes(s.status)
  );
  const candTechs = techniciansInvolved(candidate, teams);
  const candOcc = expandOccurrences(candidate, horizon);
  const conflicts = [];

  others.forEach((other) => {
    const otherTechs = techniciansInvolved(other, teams);
    const sharedTechs = candTechs.filter((id) => otherTechs.includes(id));
    if (sharedTechs.length) {
      const hit = firstOverlap(candOcc, expandOccurrences(other, horizon));
      if (hit) {
        conflicts.push({
          type: "technician_double_booking",
          schedule: other,
          occurrence: hit.a,
          message: `Technician already scheduled for "${other.title}"`,
        });
      }
    }
    if (
      (candidate.exclusive || other.exclusive) &&
      CONFIRMED_SCHEDULE_STATUSES.includes(other.status) &&
      other.buildingId === candidate.buildingId &&
      rangesOverlap(candidate.floorFrom, candidate.floorTo, other.floorFrom, other.floorTo)
    ) {
      const hit = firstOverlap(candOcc, expandOccurrences(other, horizon));
      if (hit) {
        conflicts.push({
          type: "location_exclusive",
          schedule: other,
          occurrence: hit.a,
          message: `Building ${candidate.buildingId} floor range is already exclusively reserved by "${other.title}"`,
        });
      }
    }
    if (
      candidate.resources &&
      candidate.resources.length &&
      other.resources &&
      other.resources.length &&
      CONFIRMED_SCHEDULE_STATUSES.includes(other.status)
    ) {
      const shared = candidate.resources.filter((r) => other.resources.includes(r));
      if (shared.length) {
        const hit = firstOverlap(candOcc, expandOccurrences(other, horizon));
        if (hit) {
          conflicts.push({
            type: "resource_conflict",
            schedule: other,
            occurrence: hit.a,
            message: `Resource "${shared[0]}" is already reserved by "${other.title}"`,
          });
        }
      }
    }
  });

  candTechs.forEach((techId) => {
    (unavailability || [])
      .filter((u) => u.technicianId === techId)
      .forEach((u) => {
        const hit = firstOverlap(candOcc, [{ start: u.startAt, end: u.endAt }]);
        if (hit) {
          conflicts.push({
            type: "technician_unavailable",
            schedule: null,
            occurrence: hit.a,
            message: `Technician is marked unavailable (${u.reason || "leave"})`,
          });
        }
      });
  });

  return conflicts;
}

export function runConflictEngine(candidate, ctx) {
  const { schedules, teams, unavailability, buildings, users, assets, holidays } = ctx;
  const base = findScheduleConflicts(candidate, schedules, teams, unavailability, { buildings }).map((c) => ({
    ...c,
    severity: c.type === "technician_double_booking" ? "critical" : "high",
    suggestion:
      c.type === "technician_double_booking"
        ? "Assign a different qualified technician, or move this activity to a free time slot."
        : c.type === "location_exclusive"
        ? "Choose a different floor range or wait until the exclusive reservation ends."
        : c.type === "resource_conflict"
        ? "Reserve a different resource or reschedule outside the conflicting window."
        : "Reassign to a technician who is available during this window.",
  }));
  const conflicts = [...base];
  const candTechs = techniciansInvolved(candidate, teams);
  const horizon = Date.now() + 366 * 86400000;
  const candOcc = expandOccurrences(candidate, horizon);

  if (candidate.assetId) {
    (schedules || [])
      .filter((s) => s.id !== candidate.id && s.assetId === candidate.assetId && !["cancelled", "rejected"].includes(s.status))
      .forEach((other) => {
        const hit = firstOverlap(candOcc, expandOccurrences(other, horizon));
        if (hit) {
          const asset = (assets || []).find((a) => a.id === candidate.assetId);
          conflicts.push({
            type: "asset_conflict",
            schedule: other,
            severity: "critical",
            message: `Asset ${asset ? asset.tag : candidate.assetId} already has "${other.title}" scheduled during this window`,
            suggestion: "Reschedule one of the two activities so the asset is not double-booked.",
          });
        }
      });
  }

  const requiredCategory = Object.entries(CATEGORY_META).find(
    ([, m]) => m.activityType === candidate.activityType
  )?.[0];
  if (requiredCategory && requiredCategory !== "default") {
    candTechs.forEach((techId) => {
      const t = (users || []).find((u) => u.id === techId);
      if (t && t.role === "technician" && t.skills && t.skills.length && !t.skills.includes(requiredCategory)) {
        conflicts.push({
          type: "skill_mismatch",
          schedule: null,
          severity: "high",
          message: `${t.name} is not marked as qualified for ${requiredCategory}`,
          suggestion: `Assign a technician with the "${requiredCategory}" skill, or add it to ${t.name}'s skill list.`,
        });
      }
    });
  }

  candTechs.forEach((techId) => {
    const t = (users || []).find((u) => u.id === techId);
    if (t && t.status !== "active") {
      conflicts.push({
        type: "inactive_technician",
        schedule: null,
        severity: "critical",
        message: `${t.name}'s account is inactive`,
        suggestion: "Reassign to an active technician or reactivate the account first.",
      });
    }
  });

  if (candidate.assetId) {
    const asset = (assets || []).find((a) => a.id === candidate.assetId);
    if (asset && ["temporarily_unavailable", "retired", "disposed"].includes(asset.lifecycleStatus)) {
      conflicts.push({
        type: "unavailable_asset",
        schedule: null,
        severity: "high",
        message: `Asset ${asset.tag} is ${LIFECYCLE_LABELS[asset.lifecycleStatus] || asset.lifecycleStatus}`,
        suggestion: "Confirm the asset is actually ready for this activity before scheduling it.",
      });
    }
  }

  const outOfHours = candOcc.some((o) => !isWithinWorkingHours(o.start));
  if (outOfHours) {
    conflicts.push({
      type: "working_hours",
      schedule: null,
      severity: "medium",
      message: `Falls outside working hours (${WORKING_HOURS.startHour}:00–${WORKING_HOURS.endHour}:00)`,
      suggestion: "Move the start time inside the working-hours window.",
    });
  }

  const onHoliday = candOcc.some((o) => isHoliday(o.start, holidays || []));
  if (onHoliday) {
    conflicts.push({
      type: "holiday",
      schedule: null,
      severity: "medium",
      message: "Falls on a configured holiday/non-working day",
      suggestion: "Move to the next working day.",
    });
  }

  return conflicts;
}

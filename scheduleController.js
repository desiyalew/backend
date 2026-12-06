import { store } from "../data/store.js";
import { visibleSchedulesFor } from "../engines/rbacEngine.js";
import { runConflictEngine } from "../engines/conflictEngine.js";
import { generateUnitSchedule } from "../engines/intelligentScheduler.js";
import { uid } from "../config/seedData.js";

const SCHEDULE_TRANSITIONS = {
  submit: { to: "pending_approval", label: "submitted for approval" },
  approve: { to: "approved", label: "approved" },
  reject: { to: "rejected", label: "rejected" },
  publish: { to: "published", label: "published" },
  start: { to: "in_progress", label: "marked in progress" },
  complete: { to: "completed", label: "marked completed" },
  cancel: { to: "cancelled", label: "cancelled" },
};

export const scheduleController = {
  getAll(req, res) {
    const user = req.user;
    const schedules = user
      ? visibleSchedulesFor(user, store.schedules, store.teams)
      : store.schedules;
    return res.json({ success: true, schedules });
  },

  getById(req, res) {
    const { id } = req.params;
    const schedule = store.schedules.find((s) => s.id === id);
    if (!schedule) {
      return res.status(404).json({ success: false, error: "Schedule not found." });
    }
    return res.json({ success: true, schedule });
  },

  checkConflicts(req, res) {
    const candidate = req.body;
    const conflicts = runConflictEngine(candidate, {
      schedules: store.schedules,
      teams: store.teams,
      unavailability: store.unavailability,
      buildings: store.buildings,
      users: store.users,
      assets: store.assets,
      holidays: store.holidays,
    });
    return res.json({ success: true, conflicts });
  },

  createOrRevise(req, res) {
    const { candidate, existingId } = req.body;
    const user = req.user || { id: "u-staff", name: "Staff" };
    const now = Date.now();

    if (existingId) {
      const existing = store.schedules.find((s) => s.id === existingId);
      if (!existing) {
        return res.status(404).json({ success: false, error: "Target schedule to revise not found." });
      }

      existing.status = "rescheduled";
      existing.history.push({
        id: uid(),
        ts: now,
        actorName: user.name,
        action: "superseded",
        details: `Superseded by new revision v${existing.version + 1}`,
      });

      const newSchedule = {
        ...candidate,
        id: uid(),
        version: existing.version + 1,
        previousVersionId: existing.id,
        status: "draft",
        createdBy: user.id,
        createdByName: user.name,
        createdAt: now,
        updatedBy: null,
        updatedByName: null,
        updatedAt: now,
        approvedBy: null,
        approvedByName: null,
        approvedAt: null,
        history: [
          {
            id: uid(),
            ts: now,
            actorName: user.name,
            action: "revised",
            details: `New revision (v${existing.version + 1}) created by ${user.name} from v${existing.version}`,
          },
        ],
      };

      store.schedules.push(newSchedule);
      store.pushAudit({
        unit: candidate.unit,
        action: "schedule_revision",
        details: `${user.name} created revision v${existing.version + 1} of "${existing.title}"`,
        actorId: user.id,
        actorName: user.name,
      });

      return res.status(201).json({ success: true, schedule: newSchedule, superseded: existing });
    } else {
      const newSchedule = {
        ...candidate,
        id: uid(),
        version: 1,
        previousVersionId: null,
        status: "draft",
        createdBy: user.id,
        createdByName: user.name,
        createdAt: now,
        updatedBy: null,
        updatedByName: null,
        updatedAt: now,
        approvedBy: null,
        approvedByName: null,
        approvedAt: null,
        history: [
          {
            id: uid(),
            ts: now,
            actorName: user.name,
            action: "created",
            details: `Schedule created as draft by ${user.name}`,
          },
        ],
      };

      store.schedules.unshift(newSchedule);
      store.pushAudit({
        unit: candidate.unit,
        action: "schedule_created",
        details: `${user.name} created schedule "${candidate.title}"`,
        actorId: user.id,
        actorName: user.name,
      });

      return res.status(201).json({ success: true, schedule: newSchedule });
    }
  },

  transition(req, res) {
    const { id } = req.params;
    const { action } = req.body;
    const user = req.user || { id: "u-staff", name: "Staff" };

    const t = SCHEDULE_TRANSITIONS[action];
    if (!t) {
      return res.status(400).json({ success: false, error: `Invalid transition action: ${action}` });
    }

    const sched = store.schedules.find((s) => s.id === id);
    if (!sched) {
      return res.status(404).json({ success: false, error: "Schedule not found." });
    }

    const now = Date.now();
    sched.status = t.to;
    if (action === "approve") {
      sched.approvedBy = user.id;
      sched.approvedByName = user.name;
      sched.approvedAt = now;
    }
    sched.history.push({
      id: uid(),
      ts: now,
      actorName: user.name,
      action,
      details: `${user.name} ${t.label} this schedule`,
    });

    store.pushAudit({
      unit: sched.unit,
      action: "schedule_" + action,
      details: `${user.name} ${t.label} "${sched.title}"`,
      actorId: user.id,
      actorName: user.name,
    });

    let createdInspection = null;
    if (action === "start" && sched.assetId) {
      const asset = store.assets.find((a) => a.id === sched.assetId);
      const template = asset ? store.templates.find((tp) => tp.category === asset.category) : null;
      if (asset && template) {
        createdInspection = {
          id: uid(),
          unit: sched.unit,
          assetId: asset.id,
          templateId: template.id,
          scheduleId: sched.id,
          buildingId: sched.buildingId,
          floorOrder: sched.floorFrom,
          technicianId: sched.technicianId,
          technicianName: sched.technicianName,
          status: "started",
          results: [],
          score: null,
          startedAt: now,
          completedAt: null,
          reviewedBy: null,
          reviewedAt: null,
          findingIds: [],
          createdAt: now,
          history: [{ id: uid(), ts: now, actorName: user.name, details: "Inspection started from schedule" }],
        };
        store.inspections.unshift(createdInspection);
      }
    }

    return res.json({ success: true, schedule: sched, createdInspection });
  },

  generateBatch(req, res) {
    const { unit, period = "all" } = req.body;
    if (!unit) {
      return res.status(400).json({ success: false, error: "Unit is required." });
    }

    const result = generateUnitSchedule(unit, period, {
      assets: store.assets,
      users: store.users,
      teams: store.teams,
      schedules: store.schedules,
      unavailability: store.unavailability,
      assignments: store.assignments,
      buildings: store.buildings,
      holidays: store.holidays,
    });

    return res.json({ success: true, result });
  },

  publishBatch(req, res) {
    const { proposed, unit, period = "all" } = req.body;
    const user = req.user || { id: "u-staff", name: "Staff" };
    const now = Date.now();
    const batchId = uid();

    if (!proposed || !Array.isArray(proposed) || !proposed.length) {
      return res.status(400).json({ success: false, error: "Proposed schedules array is required." });
    }

    const records = proposed.map((p) => ({
      id: uid(),
      unit: p.unit,
      activityType: p.activityType,
      scopeType: p.scopeType,
      technicianId: p.technicianId,
      technicianName: p.technicianName,
      teamId: null,
      teamName: null,
      assetId: p.assetId,
      buildingId: p.buildingId,
      floorFrom: p.floorFrom,
      floorTo: p.floorTo,
      startAt: p.startAt,
      endAt: p.endAt,
      recurrence: p.recurrence,
      priority: p.priority,
      resources: [],
      exclusive: false,
      remarks: p.remarks,
      title: p.title,
      status: "published",
      version: 1,
      previousVersionId: null,
      createdBy: user.id,
      createdByName: user.name,
      createdAt: now,
      updatedBy: null,
      updatedByName: null,
      updatedAt: now,
      approvedBy: user.id,
      approvedByName: user.name,
      approvedAt: now,
      history: [
        {
          id: uid(),
          ts: now,
          actorName: user.name,
          action: "generated",
          details: `Generated and published by Intelligent Scheduler (batch ${batchId.slice(0, 6)}) — reviewed by ${user.name}`,
        },
      ],
    }));

    store.schedules = [...records, ...store.schedules];
    store.pushAudit({
      unit,
      action: "schedule_batch_published",
      details: `${user.name} published ${records.length} auto-generated activities for ${unit.toUpperCase()} (${period})`,
      actorId: user.id,
      actorName: user.name,
    });

    return res.status(201).json({ success: true, count: records.length, batchId, schedules: records });
  },
};

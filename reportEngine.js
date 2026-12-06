import { ACTIVITY_META, SUB_UNIT_META, IBMS_SUB_UNITS } from "../config/constants.js";
import { occurrencesInRange } from "./conflictEngine.js";

export function computeReportSnapshot(unit, periodStart, periodEnd, tickets = [], schedules = [], inspections = []) {
  const uTickets = (tickets || []).filter(
    (t) => t.unit === unit && t.createdAt >= periodStart && t.createdAt < periodEnd
  );
  const resolved = uTickets.filter((t) => t.resolvedAt);
  const uSchedules = (schedules || []).filter((s) => s.unit === unit);
  const inspectionTypes = Object.keys(ACTIVITY_META).filter(
    (k) => ACTIVITY_META[k].group === "inspection"
  );
  const inspOcc = occurrencesInRange(
    uSchedules.filter((s) => inspectionTypes.includes(s.activityType)),
    periodStart,
    periodEnd
  );

  const uInspections = (inspections || []).filter((i) => i.unit === unit);

  // Sub-unit breakdown for IBMS Team Leader & consolidated reporting
  const subUnitBreakdown = {};
  if (unit === "ibms") {
    IBMS_SUB_UNITS.forEach((sub) => {
      const subInsps = uInspections.filter((i) => i.subUnit === sub);
      const subScores = subInsps.filter((i) => typeof i.score === "number").map((i) => i.score);
      const avgScore = subScores.length ? (subScores.reduce((a, b) => a + b, 0) / subScores.length).toFixed(1) : null;
      subUnitBreakdown[sub] = {
        label: SUB_UNIT_META[sub]?.label || sub,
        totalInspections: subInsps.length,
        completed: subInsps.filter((i) => i.status === "completed" || i.status === "approved").length,
        pendingReview: subInsps.filter((i) => i.status === "completed").length,
        approved: subInsps.filter((i) => i.status === "approved").length,
        findingsCount: subInsps.reduce((acc, i) => acc + (i.findingIds?.length || 0), 0),
        avgScore: avgScore ? `${avgScore}%` : "N/A",
      };
    });
  }

  return {
    ticketsOpened: uTickets.length,
    ticketsResolved: resolved.length,
    ticketsOpen: uTickets.filter((t) => t.status !== "resolved" && t.status !== "closed").length,
    slaBreached: uTickets.filter(
      (t) => Date.now() > t.dueAt && t.status !== "resolved" && t.status !== "closed"
    ).length,
    avgResolutionHrs: resolved.length
      ? (resolved.reduce((s, t) => s + (t.resolvedAt - t.createdAt), 0) / resolved.length / 3600000).toFixed(1)
      : null,
    inspectionsScheduled: inspOcc.length,
    inspectionsCompleted: inspOcc.filter((o) => o.schedule.status === "completed").length,
    activitiesCompleted: occurrencesInRange(uSchedules, periodStart, periodEnd).filter(
      (o) => o.schedule.status === "completed"
    ).length,
    subUnitBreakdown,
  };
}

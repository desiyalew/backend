import { store } from "../data/store.js";
import { computeReportSnapshot } from "../engines/reportEngine.js";
import { uid } from "../config/seedData.js";

const PERIOD_DAYS = {
  daily: 1,
  weekly: 7,
  monthly: 30,
  quarterly: 90,
  annual: 365,
};

export const reportController = {
  getAll(req, res) {
    const { unit } = req.query;
    const reports = unit ? store.reports.filter((r) => r.unit === unit) : store.reports;
    return res.json({ success: true, reports });
  },

  generate(req, res) {
    const { unit, type = "weekly" } = req.body;
    const user = req.user || { id: "u-staff", name: "Staff" };

    if (!unit) {
      return res.status(400).json({ success: false, error: "Unit is required." });
    }

    const periodEnd = Date.now();
    const days = PERIOD_DAYS[type] || 7;
    const periodStart = periodEnd - days * 86400000;

    const data = computeReportSnapshot(
      unit,
      periodStart,
      periodEnd,
      store.tickets,
      store.schedules,
      store.inspections
    );

    const report = {
      id: uid(),
      unit,
      type,
      periodStart,
      periodEnd,
      data,
      generatedAt: Date.now(),
      generatedBy: user.id,
      generatedByName: user.name,
      status: "generated",
    };

    store.reports.unshift(report);
    store.pushAudit({
      unit,
      action: "report",
      details: `${user.name} generated ${type} report for ${unit.toUpperCase()}`,
      actorId: user.id,
      actorName: user.name,
    });

    return res.status(201).json({ success: true, report });
  },
};

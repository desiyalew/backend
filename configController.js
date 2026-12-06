import { store } from "../data/store.js";
import { runSlaEscalationSweep } from "../engines/slaEngine.js";
import { uid } from "../config/seedData.js";

export const configController = {
  getBuildings(req, res) {
    return res.json({ success: true, buildings: store.buildings });
  },

  getAssignments(req, res) {
    const { unit } = req.query;
    const assignments = unit
      ? store.assignments.filter((a) => a.unit === unit)
      : store.assignments;
    return res.json({ success: true, assignments });
  },

  addAssignment(req, res) {
    const data = req.body;
    const user = req.user || { id: "u-staff", name: "Staff" };

    const rec = {
      id: uid(),
      createdAt: Date.now(),
      createdBy: user.id,
      createdByName: user.name,
      ...data,
    };

    store.assignments.push(rec);
    store.pushAudit({
      unit: data.unit,
      action: "assignment",
      details: `${user.name} assigned ${data.technicianName} to building ${data.buildingId}`,
      actorId: user.id,
      actorName: user.name,
    });

    return res.status(201).json({ success: true, assignment: rec });
  },

  deleteAssignment(req, res) {
    const { id } = req.params;
    const user = req.user || { id: "u-staff", name: "Staff" };
    const rec = store.assignments.find((a) => a.id === id);

    store.assignments = store.assignments.filter((a) => a.id !== id);
    if (rec) {
      store.pushAudit({
        unit: rec.unit,
        action: "assignment",
        details: `${user.name} removed ${rec.technicianName}'s assignment to building ${rec.buildingId}`,
        actorId: user.id,
        actorName: user.name,
      });
    }

    return res.json({ success: true, message: "Assignment removed." });
  },

  getEscalationConfig(req, res) {
    return res.json({ success: true, config: store.escalationConfig });
  },

  updateEscalationConfig(req, res) {
    const { unit, config } = req.body;
    const user = req.user || { id: "u-staff", name: "Staff" };

    store.escalationConfig[unit] = config;
    store.pushAudit({
      unit,
      action: "escalation_config",
      details: `${user.name} updated escalation thresholds for ${unit.toUpperCase()}`,
      actorId: user.id,
      actorName: user.name,
    });

    return res.json({ success: true, config: store.escalationConfig });
  },

  getHolidays(req, res) {
    return res.json({ success: true, holidays: store.holidays });
  },

  heartbeat(req, res) {
    const now = Date.now();
    // SLA Sweep
    const { changed, tickets } = runSlaEscalationSweep(
      store.tickets,
      store.escalationConfig,
      (t, roleLabel) => {
        store.pushAudit({
          unit: t.unit,
          action: "escalation",
          details: `${t.number} auto-escalated to ${roleLabel} (SLA breach)`,
          actorId: "system",
          actorName: "Automatic SLA monitor",
        });
      }
    );
    if (changed) {
      store.tickets = tickets;
    }

    // Missed schedule sweep
    let missedCount = 0;
    store.schedules = store.schedules.map((s) => {
      if (
        ["approved", "published"].includes(s.status) &&
        s.recurrence?.type === "none" &&
        s.endAt < now
      ) {
        missedCount++;
        return {
          ...s,
          status: "missed",
          history: [
            ...s.history,
            {
              id: uid(),
              ts: now,
              actorName: "Automatic scheduler",
              action: "missed",
              details: "Automatically marked Missed — end time passed without being started",
            },
          ],
        };
      }
      return s;
    });

    return res.json({
      success: true,
      slaEscalated: changed,
      missedSchedulesCount: missedCount,
      timestamp: now,
    });
  },
};

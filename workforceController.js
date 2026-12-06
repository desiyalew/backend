import { store } from "../data/store.js";
import { findScheduleConflicts, techniciansInvolved } from "../engines/conflictEngine.js";
import { technicianCovers } from "../engines/rbacEngine.js";
import { uid } from "../config/seedData.js";

export const workforceController = {
  getTeams(req, res) {
    const { unit } = req.query;
    const teams = unit ? store.teams.filter((t) => t.unit === unit) : store.teams;
    return res.json({ success: true, teams });
  },

  createTeam(req, res) {
    const { unit, name } = req.body;
    const user = req.user || { id: "u-staff", name: "Staff" };

    if (!unit || !name || !name.trim()) {
      return res.status(400).json({ success: false, error: "Unit and team name are required." });
    }

    const newTeam = {
      id: uid(),
      unit,
      name: name.trim(),
      technicianIds: [],
    };

    store.teams.push(newTeam);
    store.pushAudit({
      unit,
      action: "team",
      details: `${user.name} created team "${name.trim()}"`,
      actorId: user.id,
      actorName: user.name,
    });

    return res.status(201).json({ success: true, team: newTeam });
  },

  addTeamMember(req, res) {
    const { teamId } = req.params;
    const { technicianId } = req.body;

    const team = store.teams.find((t) => t.id === teamId);
    if (!team) {
      return res.status(404).json({ success: false, error: "Team not found." });
    }

    if (!team.technicianIds.includes(technicianId)) {
      team.technicianIds.push(technicianId);
    }

    return res.json({ success: true, team });
  },

  removeTeamMember(req, res) {
    const { teamId, technicianId } = req.params;

    const team = store.teams.find((t) => t.id === teamId);
    if (!team) {
      return res.status(404).json({ success: false, error: "Team not found." });
    }

    team.technicianIds = team.technicianIds.filter((id) => id !== technicianId);
    return res.json({ success: true, team });
  },

  getUnavailability(req, res) {
    const { unit } = req.query;
    const unavail = unit
      ? store.unavailability.filter((u) => u.unit === unit)
      : store.unavailability;
    return res.json({ success: true, unavailability: unavail });
  },

  addUnavailability(req, res) {
    const data = req.body;
    const user = req.user || { id: "u-staff", name: "Staff" };
    const tech = store.users.find((u) => u.id === data.technicianId);

    const rec = {
      id: uid(),
      ...data,
      technicianName: tech ? tech.name : "Technician",
      createdBy: user.id,
      createdByName: user.name,
      createdAt: Date.now(),
    };

    store.unavailability.push(rec);
    store.pushAudit({
      unit: data.unit,
      action: "unavailability",
      details: `${user.name} marked ${tech ? tech.name : "technician"} unavailable ${new Date(
        data.startAt
      ).toLocaleDateString()}–${new Date(data.endAt).toLocaleDateString()} (${data.reason || "Leave"})`,
      actorId: user.id,
      actorName: user.name,
    });

    return res.status(201).json({ success: true, record: rec });
  },

  removeUnavailability(req, res) {
    const { id } = req.params;
    store.unavailability = store.unavailability.filter((u) => u.id !== id);
    return res.json({ success: true, message: "Unavailability record removed." });
  },

  findAvailableTechnicians(req, res) {
    const { unit, buildingId, floorOrder, startAt, endAt } = req.query;
    const start = Number(startAt) || Date.now();
    const end = Number(endAt) || start + 3600000;
    const floor = Number(floorOrder) || 1;

    const techs = store.users.filter(
      (u) => u.unit === unit && u.role === "technician" && u.status === "active"
    );

    const results = techs
      .map((t) => {
        const covers = technicianCovers(store.assignments, t.id, buildingId, floor);
        const candidate = {
          id: "probe",
          unit,
          activityType: "maintenance_round",
          scopeType: "technician",
          technicianId: t.id,
          teamId: null,
          buildingId,
          floorFrom: floor,
          floorTo: floor,
          startAt: start,
          endAt: end,
          recurrence: { type: "none" },
          resources: [],
          exclusive: false,
          status: "draft",
        };
        const conflicts = findScheduleConflicts(candidate, store.schedules, store.teams, store.unavailability, {
          buildings: store.buildings,
        });
        const workload = store.schedules.filter(
          (s) =>
            techniciansInvolved(s, store.teams).includes(t.id) &&
            ["approved", "published", "in_progress"].includes(s.status)
        ).length;
        return { tech: t, covers, available: conflicts.length === 0, conflicts, workload };
      })
      .sort((a, b) => b.available - a.available || b.covers - a.covers || a.workload - b.workload);

    return res.json({ success: true, results });
  },

  getHolidays(req, res) {
    return res.json({ success: true, holidays: store.holidays });
  },
};

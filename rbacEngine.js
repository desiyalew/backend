import { ESCALATION_CHAIN, MGMT_CHAIN, IBMS_SUB_UNITS } from "../config/constants.js";

export function getUserSubUnits(user) {
  if (!user) return [];
  if (["system_admin", "facility_director", "department_manager"].includes(user.role)) {
    return IBMS_SUB_UNITS;
  }
  if (user.role === "team_leader") {
    return user.assignedSubUnits || IBMS_SUB_UNITS;
  }
  if (user.role === "engineer" || user.role === "technician") {
    return user.subUnit ? [user.subUnit] : [];
  }
  return [];
}

export function canAccessSubUnit(user, subUnit) {
  if (!user || !subUnit) return false;
  const userSubs = getUserSubUnits(user);
  return userSubs.includes(subUnit);
}

export function visibleTicketsFor(user, tickets, assignments) {
  if (!user) return [];
  if (["system_admin", "facility_director", "department_manager"].includes(user.role)) {
    return tickets;
  }
  if (user.role === "team_leader") {
    return tickets.filter((t) => t.unit === user.unit);
  }
  if (user.role === "engineer" || user.role === "vendor_engineer") {
    return tickets.filter((t) => t.unit === user.unit && (t.assigneeId === user.id || !t.assigneeId));
  }
  if (user.role === "technician") {
    return tickets.filter((t) => {
      if (t.unit !== user.unit) return false;
      if (t.assigneeId === user.id) return true;
      const coverage = (assignments || []).find(
        (a) =>
          a.technicianId === user.id &&
          a.unit === user.unit &&
          a.buildingId === t.buildingId &&
          t.floorOrder >= a.floorFrom &&
          t.floorOrder <= a.floorTo
      );
      return !!coverage;
    });
  }
  if (user.role === "requester") {
    return tickets.filter((t) => t.requesterId === user.id);
  }
  return [];
}

export function visibleSchedulesFor(user, schedules, teams) {
  if (!user) return [];
  if (["system_admin", "facility_director", "department_manager"].includes(user.role)) {
    return schedules;
  }
  if (user.role === "team_leader") {
    return schedules.filter((s) => s.unit === user.unit);
  }
  if (user.role === "technician") {
    const userTeams = (teams || []).filter((t) => t.technicianIds?.includes(user.id)).map((t) => t.id);
    return schedules.filter(
      (s) =>
        s.unit === user.unit &&
        (s.technicianId === user.id || userTeams.includes(s.teamId))
    );
  }
  return [];
}

// Granular IBMS Inspection Access Control
export function visibleInspectionTemplatesFor(user, templates = []) {
  if (!user) return [];
  if (["system_admin", "facility_director", "department_manager"].includes(user.role)) {
    return templates;
  }
  const allowedSubUnits = getUserSubUnits(user);
  if (user.role === "team_leader") {
    return templates.filter((t) => !t.subUnit || allowedSubUnits.includes(t.subUnit));
  }
  if (user.role === "engineer" || user.role === "technician") {
    return templates.filter((t) => t.subUnit && allowedSubUnits.includes(t.subUnit));
  }
  return [];
}

export function visibleInspectionsFor(user, inspections = []) {
  if (!user) return [];
  if (["system_admin", "facility_director", "department_manager"].includes(user.role)) {
    return inspections;
  }
  const allowedSubUnits = getUserSubUnits(user);
  if (user.role === "team_leader") {
    return inspections.filter((i) => !i.subUnit || allowedSubUnits.includes(i.subUnit));
  }
  if (user.role === "engineer") {
    return inspections.filter((i) => i.subUnit && allowedSubUnits.includes(i.subUnit));
  }
  if (user.role === "technician") {
    return inspections.filter(
      (i) => i.subUnit && allowedSubUnits.includes(i.subUnit) && (i.inspectorId === user.id || i.status === "completed" || i.status === "approved")
    );
  }
  return [];
}

export function canCreateTemplate(user, subUnit) {
  if (!user) return false;
  if (user.role === "system_admin") return true;
  if (user.role === "team_leader") {
    return getUserSubUnits(user).includes(subUnit);
  }
  if (user.role === "engineer") {
    return user.subUnit === subUnit;
  }
  // Technicians cannot author templates
  return false;
}

export function canConductInspection(user, subUnit) {
  if (!user) return false;
  if (user.role === "system_admin") return true;
  if (user.role === "technician" || user.role === "engineer") {
    return getUserSubUnits(user).includes(subUnit);
  }
  return false;
}

export function canReviewInspection(user, inspection) {
  if (!user || !inspection) return false;
  if (user.role === "system_admin") return true;
  if (user.role === "team_leader") {
    return getUserSubUnits(user).includes(inspection.subUnit);
  }
  return false;
}

export function technicianCovers(assignments, technicianId, buildingId, floor) {
  return (assignments || []).some(
    (a) =>
      a.technicianId === technicianId &&
      a.buildingId === buildingId &&
      floor >= a.floorFrom &&
      floor <= a.floorTo
  );
}

export function getHandoffOptions(user, ticket, users, assignments) {
  if (!user || !ticket) return { label: null, targets: [] };
  const currentRole = ticket.assigneeRole;
  const currentIdx = ESCALATION_CHAIN.indexOf(currentRole);

  const canHandoff =
    user.id === ticket.assigneeId ||
    user.role === "team_leader" ||
    user.role === "department_manager" ||
    user.role === "facility_director" ||
    user.role === "system_admin";

  if (!canHandoff) return { label: null, targets: [] };

  if (currentRole === "technician" || currentIdx === 0) {
    const engineers = (users || []).filter(
      (u) => u.unit === ticket.unit && u.role === "engineer" && u.status === "active"
    );
    const peerTechs = (users || []).filter(
      (u) => u.unit === ticket.unit && u.role === "technician" && u.id !== ticket.assigneeId && u.status === "active"
    ).map((t) => ({
      ...t,
      inRange: technicianCovers(assignments, t.id, ticket.buildingId, ticket.floorOrder),
    }));

    return {
      label: "Escalate to Engineer or Reassign Peer",
      targets: [...engineers, ...peerTechs],
    };
  }

  if (currentRole === "engineer" || currentIdx === 1) {
    const vendors = (users || []).filter(
      (u) => u.unit === ticket.unit && u.role === "vendor_engineer" && u.status === "active"
    );
    const peerEngineers = (users || []).filter(
      (u) => u.unit === ticket.unit && u.role === "engineer" && u.id !== ticket.assigneeId && u.status === "active"
    );

    return {
      label: "Escalate to Vendor Engineer or Reassign Engineer",
      targets: [...vendors, ...peerEngineers],
    };
  }

  if (currentRole === "vendor_engineer" || currentIdx === 2) {
    const otherVendors = (users || []).filter(
      (u) => u.unit === ticket.unit && u.role === "vendor_engineer" && u.id !== ticket.assigneeId && u.status === "active"
    );
    return {
      label: "Reassign Vendor Engineer",
      targets: otherVendors,
    };
  }

  return { label: null, targets: [] };
}

export function canEditStatus(user, ticket) {
  if (!user || !ticket) return false;
  if (["system_admin", "facility_director", "department_manager"].includes(user.role)) return true;
  if (user.role === "team_leader" && user.unit === ticket.unit) return true;
  if (user.id === ticket.assigneeId) return true;
  return false;
}

export function canEditPriority(user, ticket) {
  if (!user || !ticket) return false;
  if (["system_admin", "facility_director", "department_manager"].includes(user.role)) return true;
  if (user.role === "team_leader" && user.unit === ticket.unit) return true;
  return false;
}

export function runAccessAudit(users, tickets, assignments, templates = [], inspections = [], scopeUnit = null) {
  const targetUsers = scopeUnit ? (users || []).filter((u) => u.unit === scopeUnit) : users || [];
  const tests = [];

  targetUsers.forEach((u) => {
    const visibleTickets = visibleTicketsFor(u, tickets, assignments);
    const visibleTemplates = visibleInspectionTemplatesFor(u, templates);
    const visibleInspectionsList = visibleInspectionsFor(u, inspections);

    if (u.role === "requester") {
      const others = visibleTickets.filter((t) => t.requesterId !== u.id);
      tests.push({
        user: `${u.name} (Requester)`,
        test: "Requester sandboxing",
        pass: others.length === 0,
        detail: others.length ? `Leaked ${others.length} ticket(s) from other requesters` : "Only viewing own tickets",
      });
    }

    if (u.role === "engineer" && u.unit === "ibms") {
      const foreignTemplates = visibleTemplates.filter((t) => t.subUnit && t.subUnit !== u.subUnit);
      tests.push({
        user: `${u.name} (${u.subUnit?.toUpperCase() || "IBMS"} Engineer)`,
        test: "IBMS Sub-Unit Template Isolation",
        pass: foreignTemplates.length === 0,
        detail: foreignTemplates.length
          ? `Leaked ${foreignTemplates.length} foreign sub-unit template(s)`
          : `Strictly scoped to ${u.subUnit?.toUpperCase() || "own"} sub-unit templates`,
      });
    }

    if (u.role === "technician" && u.unit === "ibms") {
      const foreignInspections = visibleInspectionsList.filter((i) => i.subUnit && i.subUnit !== u.subUnit);
      tests.push({
        user: `${u.name} (${u.subUnit?.toUpperCase() || "IBMS"} Technician)`,
        test: "IBMS Sub-Unit Inspection Isolation",
        pass: foreignInspections.length === 0,
        detail: foreignInspections.length
          ? `Leaked ${foreignInspections.length} foreign sub-unit inspection record(s)`
          : `Strictly scoped to ${u.subUnit?.toUpperCase() || "own"} sub-unit inspections`,
      });
    }

    if (u.role === "team_leader" && u.unit === "ibms") {
      const assigned = u.assignedSubUnits || [];
      const unassignedTemplates = visibleTemplates.filter((t) => t.subUnit && !assigned.includes(t.subUnit));
      tests.push({
        user: `${u.name} (IBMS Team Leader)`,
        test: "Team Leader Assigned Sub-Unit Scope",
        pass: unassignedTemplates.length === 0,
        detail: unassignedTemplates.length
          ? `Leaked ${unassignedTemplates.length} unassigned sub-unit template(s)`
          : `Oversight strictly restricted to ${assigned.length} assigned sub-units`,
      });
    }
  });

  return tests;
}

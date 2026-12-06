import {
  UNIT_ORDER, UNIT_PREFIX, UNIT_META, BUILDINGS_DEFAULT,
  ESCALATION_CHAIN, MGMT_CHAIN, SLA_HOURS, DEFAULT_CHECKLISTS, subUnitForCategory
} from "./constants.js";

export const uid = () => Math.random().toString(36).slice(2, 10);
export const slugify = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, ".").replace(/(^\.|\.$)/g, "");

export const ROLE_PASSWORD = {
  system_admin: "admin123",
  facility_director: "director123",
  department_manager: "deptmgr123",
  team_leader: "lead123",
  engineer: "eng123",
  technician: "tech123",
  vendor_engineer: "vendor123",
  requester: "demo123",
};

export function defaultEscalationConfig() {
  const cfg = {};
  UNIT_ORDER.forEach((u) => {
    cfg[u] = {
      graceToTeamLeaderHrs: 0,
      graceToUnitManagerHrs: 24,
      graceToOperationManagerHrs: 72,
    };
  });
  return cfg;
}

export function computeDueAt(createdAt, priority) {
  return createdAt + SLA_HOURS[priority] * 3600 * 1000;
}

export function computeMgmtLevel(ticket, cfg, now) {
  if (ticket.status === "resolved" || ticket.status === "closed") {
    return ticket.mgmtEscalationLevel || 0;
  }
  if (now <= ticket.dueAt) return 0;
  const hrsPast = (now - ticket.dueAt) / 3600000;
  if (hrsPast >= cfg.graceToOperationManagerHrs) return 3;
  if (hrsPast >= cfg.graceToUnitManagerHrs) return 2;
  if (hrsPast >= cfg.graceToTeamLeaderHrs) return 1;
  return 0;
}

function mkUser(name, role, unit, empNum) {
  const slug = slugify(name);
  return {
    id: "u-" + slug,
    name,
    email: `${slug}@ibms.local`,
    role,
    unit: unit || null,
    password: ROLE_PASSWORD[role] || "demo123",
    status: "active",
    employeeId: `EMP-${String(empNum).padStart(4, "0")}`,
    buildingId: "main",
    skills: [],
  };
}

export function seedUsers() {
  const users = [];
  let emp = 1;
  users.push(mkUser("Alex Morgan", "system_admin", null, emp++));
  users.push(mkUser("Morgan Ellis", "facility_director", null, emp++));
  users.push(mkUser("Sam Whitfield", "department_manager", null, emp++));
  users.push(mkUser("Priya Shah", "requester", null, emp++));
  users.push(mkUser("Tom Alvarez", "requester", null, emp++));

  const LETTERS = ["A", "B", "C", "D", "E", "F"];
  const SUB_UNIT_ASSIGNMENTS = {
    A: "cctv",
    B: "fire_alarm",
    C: "access_control",
    D: "pa_system",
    E: "bms",
    F: "parking_anpr",
  };
  const SKILL_MAP = {
    A: ["CCTV", "NVR", "ANPR", "UVSS"],
    B: ["Fire Alarm System", "Fire Detection Device"],
    C: ["Access Control", "Door Controller", "Card Reader"],
    D: ["PA System", "IP Phone", "Conference System"],
    E: ["BMS", "Power Management", "Network Equipment", "Server", "Storage", "UPS"],
    F: ["Other", "Parking System", "Floodlight"],
  };

  UNIT_ORDER.forEach((unit) => {
    const U = UNIT_META[unit].label;
    const isIbms = unit === "ibms";

    const tl = mkUser(`${U} Team Leader`, "team_leader", unit, emp++);
    if (isIbms) {
      tl.assignedSubUnits = ["cctv", "fire_alarm", "access_control", "bms", "pa_system", "ip_phone", "parking_anpr"];
    }
    users.push(tl);

    const engA = mkUser(`${U} Engineer A`, "engineer", unit, emp++);
    if (isIbms) engA.subUnit = "cctv";
    users.push(engA);

    const engB = mkUser(`${U} Engineer B`, "engineer", unit, emp++);
    if (isIbms) engB.subUnit = "fire_alarm";
    users.push(engB);

    LETTERS.forEach((L) => {
      const u = mkUser(`${U} Technician ${L}`, "technician", unit, emp++);
      u.skills = SKILL_MAP[L];
      if (isIbms) u.subUnit = SUB_UNIT_ASSIGNMENTS[L] || "cctv";
      users.push(u);
    });
    users.push(mkUser(`${U} Vendor Engineer`, "vendor_engineer", unit, emp++));
  });

  const inactive = mkUser("Jordan Blake (Inactive Demo)", "technician", "civil", emp++);
  inactive.status = "inactive";
  users.push(inactive);
  return users;
}

function mkAssignment(unit, tech, buildingId, allFloors, floorFrom, floorTo) {
  return {
    id: uid(),
    unit,
    technicianId: tech.id,
    technicianName: tech.name,
    buildingId,
    allFloors,
    floorFrom: allFloors ? null : floorFrom,
    floorTo: allFloors ? null : floorTo,
    createdAt: Date.now(),
    createdBy: "seed",
    createdByName: "System (seed)",
  };
}

export function seedAssignments(users) {
  const assignments = [];
  const ranges = [[1, 10], [11, 20], [21, 30], [31, 40], [41, 48]];
  UNIT_ORDER.forEach((unit) => {
    const techs = users.filter((u) => u.unit === unit && u.role === "technician");
    ranges.forEach((r, i) => {
      if (techs[i]) assignments.push(mkAssignment(unit, techs[i], "office_tower", false, r[0], r[1]));
    });
    if (techs[5]) assignments.push(mkAssignment(unit, techs[5], "basements", true, null, null));
    if (techs[0]) assignments.push(mkAssignment(unit, techs[0], "commercial", true, null, null));
    if (techs[5]) assignments.push(mkAssignment(unit, techs[5], "conference", true, null, null));
  });
  return assignments;
}

export function seedTeams(users) {
  const teams = [];
  UNIT_ORDER.forEach((unit) => {
    const techs = users.filter((u) => u.unit === unit && u.role === "technician");
    if (techs.length >= 6) {
      teams.push({
        id: uid(),
        unit,
        name: `${UNIT_META[unit].label} Day Shift Team`,
        technicianIds: [techs[0].id, techs[1].id, techs[2].id],
      });
      teams.push({
        id: uid(),
        unit,
        name: `${UNIT_META[unit].label} Night Shift Team`,
        technicianIds: [techs[3].id, techs[4].id, techs[5].id],
      });
    }
  });
  return teams;
}

export function mkSchedule(p) {
  const now = Date.now();
  return {
    id: uid(),
    unit: p.unit,
    title: p.title,
    activityType: p.activityType,
    scopeType: p.scopeType,
    technicianId: p.technicianId || null,
    technicianName: p.technicianName || null,
    teamId: p.teamId || null,
    teamName: p.teamName || null,
    buildingId: p.buildingId,
    floorFrom: p.floorFrom,
    floorTo: p.floorTo,
    assetId: p.assetId || null,
    startAt: p.startAt,
    endAt: p.endAt,
    recurrence: p.recurrence || { type: "none", until: null, intervalDays: null },
    priority: p.priority || "medium",
    resources: p.resources || [],
    exclusive: !!p.exclusive,
    remarks: p.remarks || "",
    status: p.status || "draft",
    version: 1,
    previousVersionId: null,
    createdBy: "seed",
    createdByName: p.createdByName || "System (seed)",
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
        actorName: p.createdByName || "System (seed)",
        action: "created",
        details: `Schedule created as ${p.status || "draft"}`,
      },
    ],
  };
}

export function seedSchedules(users, teams) {
  const now = Date.now(), day = 86400000;
  const schedules = [];
  UNIT_ORDER.forEach((unit) => {
    const tl = users.find((u) => u.unit === unit && u.role === "team_leader");
    const techs = users.filter((u) => u.unit === unit && u.role === "technician");
    const dayTeam = teams.find((t) => t.unit === unit && t.name.includes("Day Shift"));
    const buildingId = unit === "ibms" ? "commercial" : "office_tower";
    const floor = unit === "ibms" ? 1 : 5;

    if (unit === "ibms") {
      schedules.push(mkSchedule({
        unit,
        title: "Fire Room Daily Shift",
        activityType: "fire_room_monitor",
        scopeType: "team",
        teamId: dayTeam ? dayTeam.id : null,
        teamName: dayTeam ? dayTeam.name : null,
        buildingId: "commercial",
        floorFrom: 1,
        floorTo: 1,
        startAt: now - (now % day) + 8 * 3600000,
        endAt: now - (now % day) + 20 * 3600000,
        recurrence: { type: "daily", until: now + 90 * day },
        priority: "critical",
        exclusive: true,
        remarks: "Continuous fire room coverage, day shift.",
        status: "published",
        createdByName: tl ? tl.name : "Team Leader",
      }));
      if (techs[0]) {
        schedules.push(mkSchedule({
          unit,
          title: "PIT Inspection — Office Tower Floors 1-10",
          activityType: "pit_inspection",
          scopeType: "technician",
          technicianId: techs[0].id,
          technicianName: techs[0].name,
          buildingId: "office_tower",
          floorFrom: 1,
          floorTo: 10,
          startAt: now + 2 * day,
          endAt: now + 2 * day + 4 * 3600000,
          recurrence: { type: "monthly", until: now + 180 * day },
          priority: "medium",
          remarks: "Routine PIT inspection.",
          status: "approved",
          createdByName: tl ? tl.name : "Team Leader",
        }));
      }
      if (techs[5]) {
        schedules.push(mkSchedule({
          unit,
          title: "CCTV Inspection — Basements",
          activityType: "cctv_inspection",
          scopeType: "technician",
          technicianId: techs[5].id,
          technicianName: techs[5].name,
          buildingId: "basements",
          floorFrom: 1,
          floorTo: 4,
          startAt: now + 1 * day,
          endAt: now + 1 * day + 3 * 3600000,
          recurrence: { type: "weekly", until: now + 90 * day },
          priority: "medium",
          status: "pending_approval",
          createdByName: tl ? tl.name : "Team Leader",
        }));
      }
    } else {
      if (dayTeam) {
        schedules.push(mkSchedule({
          unit,
          title: "Daily Maintenance Round",
          activityType: "maintenance_round",
          scopeType: "team",
          teamId: dayTeam.id,
          teamName: dayTeam.name,
          buildingId,
          floorFrom: 1,
          floorTo: 10,
          startAt: now - (now % day) + 9 * 3600000,
          endAt: now - (now % day) + 17 * 3600000,
          recurrence: { type: "daily", until: now + 90 * day },
          priority: "medium",
          status: "published",
          createdByName: tl ? tl.name : "Team Leader",
        }));
      }
      if (techs[0]) {
        schedules.push(mkSchedule({
          unit,
          title: "Preventive Inspection",
          activityType: "preventive_inspection",
          scopeType: "technician",
          technicianId: techs[0].id,
          technicianName: techs[0].name,
          buildingId,
          floorFrom: floor,
          floorTo: floor + 2,
          startAt: now + 3 * day,
          endAt: now + 3 * day + 3 * 3600000,
          recurrence: { type: "quarterly", until: now + 365 * day },
          priority: "medium",
          status: "approved",
          createdByName: tl ? tl.name : "Team Leader",
        }));
      }
    }
  });
  return schedules;
}

export function seedTickets(users) {
  const now = Date.now(), day = 86400000;
  const req = [users.find((u) => u.name === "Priya Shah"), users.find((u) => u.name === "Tom Alvarez")];
  const cfg = defaultEscalationConfig();
  const tickets = [];

  UNIT_ORDER.forEach((unit) => {
    const cats = UNIT_META[unit].categories;
    const prefix = UNIT_PREFIX[unit];
    const tl = users.find((u) => u.unit === unit && u.role === "team_leader");
    const eng = users.find((u) => u.unit === unit && u.role === "engineer");
    const vendor = users.find((u) => u.unit === unit && u.role === "vendor_engineer");
    const techs = users.filter((u) => u.unit === unit && u.role === "technician");
    const [techA, techB, techC, techD, , techF] = techs;

    const stages = [
      { status: "open", priority: "medium", ago: 0.2, assignee: null, buildingId: "commercial", floorOrder: 1, chain: [] },
      { status: "in_progress", priority: "high", ago: 1, assignee: techA, buildingId: "office_tower", floorOrder: 5, chain: [{ note: `${tl?.name || "Team Leader"} distributed to ${techA?.name} (Technician)` }] },
      { status: "in_progress", priority: "critical", ago: 2, assignee: eng, buildingId: "office_tower", floorOrder: 25, chain: [{ note: `${tl?.name || "Team Leader"} distributed to ${techC?.name} (Technician)` }, { note: `${techC?.name} escalated from Technician to Engineer: ${eng?.name}` }] },
      { status: "in_progress", priority: "critical", ago: 3.5, assignee: vendor, buildingId: "office_tower", floorOrder: 15, chain: [{ note: `${tl?.name || "Team Leader"} distributed to ${techB?.name} (Technician)` }, { note: `${techB?.name} escalated from Technician to Engineer: ${eng?.name}` }, { note: `${eng?.name} escalated from Engineer to Vendor Engineer: ${vendor?.name}` }] },
      { status: "resolved", priority: "low", ago: 4, assignee: techD, buildingId: "office_tower", floorOrder: 35, chain: [{ note: `${tl?.name || "Team Leader"} distributed to ${techD?.name} (Technician)` }] },
      { status: "closed", priority: "medium", ago: 6, assignee: techF, buildingId: "basements", floorOrder: 2, chain: [{ note: `${tl?.name || "Team Leader"} distributed to ${techF?.name} (Technician)` }] },
    ];

    stages.forEach((s, i) => {
      const category = cats[i % cats.length];
      const createdAt = now - s.ago * day;
      const dueAt = computeDueAt(createdAt, s.priority);
      const requester = i % 2 === 0 ? req[0] : req[1];
      const activity = [{ id: uid(), text: `Ticket created by ${requester ? requester.name : "Requester"}`, createdAt }];
      let t = createdAt;
      s.chain.forEach((step) => {
        t += 20 * 60000;
        activity.push({ id: uid(), text: step.note, createdAt: t });
      });
      const comments = [];
      if (s.status === "resolved" || s.status === "closed") {
        activity.push({ id: uid(), text: `${s.assignee?.name || "Staff"} marked ticket ${s.status === "resolved" ? "Resolved" : "Closed"}`, createdAt: t + 30 * 60000 });
        comments.push({ id: uid(), authorId: s.assignee?.id || "u-staff", authorName: s.assignee?.name || "Staff", text: "Resolved on-site, verified fix with requester.", createdAt: t + 25 * 60000 });
      } else if (s.assignee) {
        comments.push({ id: uid(), authorId: s.assignee.id, authorName: s.assignee.name, text: "Investigating now, will update shortly.", createdAt: t + 10 * 60000 });
      }

      const assigneeRole = s.assignee ? s.assignee.role : null;
      const escalationLevel = assigneeRole && ESCALATION_CHAIN.includes(assigneeRole) ? ESCALATION_CHAIN.indexOf(assigneeRole) : -1;
      const resolvedAt = (s.status === "resolved" || s.status === "closed") ? t + 30 * 60000 : null;

      const ticket = {
        id: uid(),
        unit,
        category,
        number: `${prefix}-${new Date(createdAt).getFullYear()}-${String(i + 1).padStart(4, "0")}`,
        title: `${category} — ${UNIT_META[unit].label}`,
        description: `${category} reported at building ${s.buildingId}, floor ${s.floorOrder}. Needs ${UNIT_META[unit].label} unit attention.`,
        status: s.status,
        priority: s.priority,
        buildingId: s.buildingId,
        floorOrder: s.floorOrder,
        requesterId: requester ? requester.id : "u-priya.shah",
        requesterName: requester ? requester.name : "Priya Shah",
        assigneeId: s.assignee ? s.assignee.id : null,
        assigneeName: s.assignee ? s.assignee.name : null,
        assigneeRole,
        escalationLevel,
        mgmtEscalationLevel: 0,
        createdAt,
        dueAt,
        resolvedAt,
        comments,
        activity,
      };
      const mgmtLevel = computeMgmtLevel(ticket, cfg[unit], now);
      for (let lvl = 1; lvl <= mgmtLevel; lvl++) {
        ticket.activity.push({ id: uid(), text: `Auto-escalated (SLA breach) to ${MGMT_CHAIN[lvl]}`, createdAt: ticket.dueAt + lvl * 3600000 });
      }
      ticket.mgmtEscalationLevel = mgmtLevel;
      tickets.push(ticket);
    });
  });
  return tickets;
}

export function seedUnavailability(users) {
  const tech = users.find((u) => u.role === "technician" && u.name.includes("Electrical Technician B"));
  if (!tech) return [];
  const now = Date.now(), day = 86400000;
  return [{
    id: uid(),
    technicianId: tech.id,
    technicianName: tech.name,
    unit: tech.unit,
    startAt: now + 4 * day,
    endAt: now + 9 * day,
    reason: "Annual leave",
    createdBy: "seed",
    createdByName: "System (seed)",
    createdAt: now,
  }];
}

export function seedHolidays() {
  const y = new Date().getFullYear();
  return [`${y}-01-01`, `${y}-12-25`];
}

export function mkAsset(p) {
  const now = Date.now();
  return {
    id: uid(),
    tag: p.tag,
    name: p.name,
    unit: p.unit,
    subUnit: p.subUnit || subUnitForCategory(p.category),
    category: p.category,
    type: p.type || p.category,
    manufacturer: p.manufacturer || "",
    model: p.model || "",
    serial: p.serial || "",
    ip: p.ip || "",
    mac: p.mac || "",
    firmware: p.firmware || "",
    buildingId: p.buildingId,
    floorOrder: p.floorOrder,
    room: p.room || "",
    vendor: p.vendor || "",
    contract: p.contract || "",
    responsibleTeamId: p.responsibleTeamId || null,
    responsibleTechnicianId: p.responsibleTechnicianId || null,
    criticality: p.criticality || "medium",
    status: "active",
    lifecycleStatus: p.lifecycleStatus || "operational",
    installDate: p.installDate || now - 200 * 86400000,
    warrantyStart: p.installDate || now - 200 * 86400000,
    warrantyEnd: (p.installDate || now) + 3 * 365 * 86400000,
    lastInspectionAt: null,
    nextInspectionAt: null,
    lastMaintenanceAt: null,
    nextMaintenanceAt: null,
    parentAssetId: p.parentAssetId || null,
    notes: p.notes || "",
    history: [
      {
        id: uid(),
        ts: now,
        actorName: "System (seed)",
        action: "created",
        fromStatus: null,
        toStatus: p.lifecycleStatus || "operational",
        details: `Asset registered as ${p.lifecycleStatus || "operational"}`,
      },
    ],
  };
}

export function seedAssets(users) {
  const assets = [];
  UNIT_ORDER.forEach((unit) => {
    const cats = unit === "ibms"
      ? ["CCTV", "NVR", "Access Control", "PA System", "Fire Alarm System", "IP Phone", "ANPR"]
      : ["CCTV", "Fire Alarm System", "BMS", "UPS", "Network Equipment"];
    cats.forEach((cat, i) => {
      const floor = 3 + i * 6;
      assets.push(mkAsset({
        tag: `${UNIT_PREFIX[unit]}-${cat.replace(/\s+/g, "").slice(0, 4).toUpperCase()}-${String(i + 1).padStart(3, "0")}`,
        name: `${cat} — Office Tower Floor ${floor}`,
        unit,
        category: cat,
        subUnit: subUnitForCategory(cat),
        buildingId: "office_tower",
        floorOrder: floor,
        criticality: ["Fire Alarm System", "BMS"].includes(cat) ? "critical" : i === 0 ? "high" : "medium",
      }));
    });
  });
  return assets;
}

export function seedInspectionTemplates() {
  return Object.entries(DEFAULT_CHECKLISTS).map(([category, items]) => {
    const subUnit = subUnitForCategory(category);
    return {
      id: uid(),
      category,
      subUnit,
      name: `${category} Inspection`,
      items: items.map((label) => ({ id: uid(), label, type: "pass_fail", weight: 1 })),
      checklist: items.map((label) => ({ id: uid(), label, type: "pass_fail" })),
      createdBy: "seed",
      createdByName: "System (seed)",
      createdAt: Date.now(),
    };
  });
}

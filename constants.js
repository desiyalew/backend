export const IBMS_SUB_UNITS = [
  "cctv",
  "access_control",
  "fire_alarm",
  "pa_system",
  "ip_phone",
  "bms",
  "parking_anpr",
  "other",
];

export const SUB_UNIT_META = {
  cctv: { id: "cctv", label: "CCTV", color: "#2DD4BF", categories: ["CCTV", "NVR"] },
  access_control: { id: "access_control", label: "Access Control", color: "#58A6FF", categories: ["Access Control", "Door Controller", "Card Reader"] },
  fire_alarm: { id: "fire_alarm", label: "Fire Alarm System", color: "#F85149", categories: ["Fire Alarm System", "Fire Detection Device"] },
  pa_system: { id: "pa_system", label: "Public Address (PA)", color: "#E3B341", categories: ["PA System"] },
  ip_phone: { id: "ip_phone", label: "IP Phone", color: "#3FB950", categories: ["IP Phone", "Conference System"] },
  bms: { id: "bms", label: "Building Management System (BMS)", color: "#BC8CFF", categories: ["BMS", "Power Management", "UPS"] },
  parking_anpr: { id: "parking_anpr", label: "Parking / ANPR / UVSS", color: "#F0883E", categories: ["ANPR", "UVSS", "Parking System"] },
  other: { id: "other", label: "Other IBMS Sub-Units", color: "#8B98A5", categories: ["Network Equipment", "Server", "Storage", "Floodlight", "Other"] },
};

export function subUnitForCategory(category) {
  for (const [key, meta] of Object.entries(SUB_UNIT_META)) {
    if (meta.categories.includes(category)) return key;
  }
  return "other";
}

export const UNIT_ORDER = ["ibms", "electrical", "mechanical", "civil", "sanitary", "security"];

export const UNIT_PREFIX = {
  ibms: "IBMS",
  electrical: "ELE",
  mechanical: "MEC",
  civil: "CIV",
  sanitary: "SAN",
  security: "SEC",
};

export const UNIT_META = {
  ibms: {
    label: "IBMS",
    color: "#2DD4BF",
    categories: ["CCTV issue", "Access control issue", "IP phone issue", "ANPR issue"],
  },
  electrical: {
    label: "Electrical",
    color: "#F0883E",
    categories: ["Lighting failure", "Power outlet failure", "Electrical panel issue"],
  },
  mechanical: {
    label: "Mechanical",
    color: "#58A6FF",
    categories: ["HVAC failure", "Air-conditioning issue", "Ventilation issue"],
  },
  civil: {
    label: "Civil",
    color: "#BC8CFF",
    categories: ["Wall damage", "Ceiling damage", "Door/window issue"],
  },
  sanitary: {
    label: "Sanitary",
    color: "#3FB950",
    categories: ["Water leakage", "Drainage blockage", "Plumbing issue"],
  },
  security: {
    label: "Security",
    color: "#F85149",
    categories: [
      "Security system issue",
      "Security equipment issue",
      "Security-related maintenance request",
    ],
  },
};

export const BUILDINGS_DEFAULT = [
  { id: "commercial", name: "Commercial Building", floorCount: 10, basement: false },
  { id: "conference", name: "Conference Building", floorCount: 5, basement: false },
  { id: "office_tower", name: "Office Tower", floorCount: 48, basement: false },
  { id: "basements", name: "Basements", floorCount: 4, basement: true },
];

export const ROLE_ORDER = [
  "system_admin",
  "facility_director",
  "department_manager",
  "team_leader",
  "engineer",
  "technician",
  "vendor_engineer",
  "requester",
];

export const ROLE_META = {
  system_admin: { label: "System Administrator", color: "#D4AF37" },
  facility_director: { label: "Facility Director", color: "#F0883E" },
  department_manager: { label: "Department Manager", color: "#34D399" },
  team_leader: { label: "Team Leader", color: "#E3B341" },
  engineer: { label: "Engineer", color: "#BC8CFF" },
  technician: { label: "Technician", color: "#58A6FF" },
  vendor_engineer: { label: "Vendor Engineer", color: "#FB7185" },
  requester: { label: "Requester", color: "#8B98A5" },
};

export const ESCALATION_CHAIN = ["technician", "engineer", "vendor_engineer"];
export const CHAIN_LABELS = ["Technician", "Engineer", "Vendor Engineer"];
export const MGMT_CHAIN = ["technician", "team_leader", "department_manager", "facility_director"];

export const STATUS_META = {
  open: { label: "Open", color: "#58A6FF", bg: "rgba(88,166,255,0.12)" },
  in_progress: { label: "In Progress", color: "#D29922", bg: "rgba(210,153,34,0.12)" },
  on_hold: { label: "On Hold", color: "#A371F7", bg: "rgba(163,113,247,0.12)" },
  resolved: { label: "Resolved", color: "#3FB950", bg: "rgba(63,185,80,0.12)" },
  closed: { label: "Closed", color: "#6E7681", bg: "rgba(110,118,129,0.12)" },
};

export const PRIORITY_META = {
  critical: { label: "Critical", color: "#F85149", rank: 0 },
  high: { label: "High", color: "#F0883E", rank: 1 },
  medium: { label: "Medium", color: "#E3B341", rank: 2 },
  low: { label: "Low", color: "#79C0FF", rank: 3 },
};

export const SLA_HOURS = { critical: 4, high: 24, medium: 72, low: 120 };

export const ACTIVITY_META = {
  fire_room_monitor: { label: "Fire Room Monitoring", group: "fire" },
  fire_alarm_monitor: { label: "Fire Alarm System Monitoring", group: "fire" },
  fire_system_check: { label: "Fire System Operational Check", group: "fire" },
  fire_room_shift: { label: "Fire Room Shift", group: "fire" },
  shift_handover: { label: "Shift Handover", group: "fire" },
  pit_inspection: { label: "PIT Inspection", group: "inspection" },
  cctv_inspection: { label: "CCTV Inspection", group: "inspection" },
  pa_inspection: { label: "PA System Inspection", group: "inspection" },
  access_inspection: { label: "Access Control Inspection", group: "inspection" },
  ip_phone_inspection: { label: "IP Phone Inspection", group: "inspection" },
  fire_alarm_inspection: { label: "Fire Alarm System Inspection", group: "inspection" },
  bms_inspection: { label: "BMS Inspection", group: "inspection" },
  maintenance_round: { label: "Maintenance Round", group: "operations" },
  preventive_inspection: { label: "Preventive Inspection", group: "inspection" },
  emergency_coverage: { label: "Emergency Coverage", group: "operations" },
  shift_duty: { label: "Shift Duty", group: "operations" },
  report_daily: { label: "Daily Report", group: "reporting" },
  report_weekly: { label: "Weekly Report", group: "reporting" },
  report_monthly: { label: "Monthly Report", group: "reporting" },
  report_quarterly: { label: "Quarterly Report", group: "reporting" },
  report_annual: { label: "Annual Report", group: "reporting" },
};

export const IBMS_ACTIVITY_TYPES = [
  "fire_room_monitor", "fire_alarm_monitor", "fire_system_check", "fire_room_shift",
  "shift_handover", "pit_inspection", "cctv_inspection", "pa_inspection",
  "access_inspection", "ip_phone_inspection", "fire_alarm_inspection", "bms_inspection",
  "report_daily", "report_weekly", "report_monthly", "report_quarterly", "report_annual"
];

export const GENERAL_ACTIVITY_TYPES = [
  "maintenance_round", "preventive_inspection", "emergency_coverage", "shift_duty",
  "report_daily", "report_weekly", "report_monthly", "report_quarterly", "report_annual"
];

export function activityTypesFor(unit) {
  return unit === "ibms" ? IBMS_ACTIVITY_TYPES : GENERAL_ACTIVITY_TYPES;
}

export const SCHEDULE_STATUS_META = {
  draft: { label: "Draft", color: "#8B98A5" },
  pending_approval: { label: "Pending Approval", color: "#D29922" },
  approved: { label: "Approved", color: "#58A6FF" },
  published: { label: "Published", color: "#2DD4BF" },
  in_progress: { label: "In Progress", color: "#D29922" },
  completed: { label: "Completed", color: "#3FB950" },
  cancelled: { label: "Cancelled", color: "#6E7681" },
  rescheduled: { label: "Rescheduled", color: "#A371F7" },
  missed: { label: "Missed", color: "#F85149" },
  overdue: { label: "Overdue", color: "#F85149" },
  rejected: { label: "Rejected", color: "#F85149" },
};

export const CONFIRMED_SCHEDULE_STATUSES = ["approved", "published", "in_progress"];

export const RECURRENCE_META = {
  none: "One-time",
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly",
  quarterly: "Quarterly",
  annual: "Annual",
  custom: "Custom interval",
};

export const ASSET_CATEGORIES_DEFAULT = [
  "CCTV", "NVR", "ANPR", "UVSS", "Access Control", "Door Controller", "Card Reader",
  "PA System", "Fire Alarm System", "Fire Detection Device", "IP Phone", "Conference System",
  "BMS", "Power Management", "Parking System", "Floodlight", "Network Equipment",
  "Server", "Storage", "UPS", "Other",
];

export const CATEGORY_META = {
  "CCTV": { frequencies: ["daily", "weekly", "monthly"], activityType: "cctv_inspection", durationMin: 30 },
  "Fire Alarm System": { frequencies: ["weekly", "monthly", "quarterly", "annual"], activityType: "fire_alarm_inspection", durationMin: 45 },
  "Fire Detection Device": { frequencies: ["monthly", "annual"], activityType: "fire_alarm_inspection", durationMin: 20 },
  "Access Control": { frequencies: ["weekly", "monthly"], activityType: "access_inspection", durationMin: 30 },
  "Door Controller": { frequencies: ["monthly"], activityType: "access_inspection", durationMin: 20 },
  "Card Reader": { frequencies: ["monthly"], activityType: "access_inspection", durationMin: 15 },
  "PA System": { frequencies: ["weekly", "monthly"], activityType: "pa_inspection", durationMin: 30 },
  "IP Phone": { frequencies: ["monthly"], activityType: "ip_phone_inspection", durationMin: 15 },
  "BMS": { frequencies: ["monthly", "quarterly"], activityType: "bms_inspection", durationMin: 45 },
  "NVR": { frequencies: ["daily", "monthly"], activityType: "cctv_inspection", durationMin: 20 },
  "ANPR": { frequencies: ["weekly", "quarterly"], activityType: "cctv_inspection", durationMin: 20 },
  "UVSS": { frequencies: ["monthly", "annual"], activityType: "preventive_inspection", durationMin: 30 },
  "UPS": { frequencies: ["monthly", "quarterly"], activityType: "preventive_inspection", durationMin: 30 },
  "Network Equipment": { frequencies: ["monthly", "quarterly"], activityType: "bms_inspection", durationMin: 30 },
  default: { frequencies: ["quarterly", "annual"], activityType: "preventive_inspection", durationMin: 30 },
};

export function categoryMeta(cat) {
  return CATEGORY_META[cat] || CATEGORY_META.default;
}

export const LIFECYCLE_STATUSES = [
  "planned", "procured", "installed", "operational",
  "under_maintenance", "temporarily_unavailable", "retired", "disposed"
];

export const LIFECYCLE_LABELS = {
  planned: "Planned",
  procured: "Procured",
  installed: "Installed",
  operational: "Operational",
  under_maintenance: "Under Maintenance",
  temporarily_unavailable: "Temporarily Unavailable",
  retired: "Retired",
  disposed: "Disposed",
};

export const CRITICALITY_META = {
  critical: { label: "Critical", color: "#F85149" },
  high: { label: "High", color: "#F0883E" },
  medium: { label: "Medium", color: "#E3B341" },
  low: { label: "Low", color: "#79C0FF" },
};

export const CHECKLIST_ITEM_TYPES = {
  pass_fail: "Pass / Fail",
  measurement: "Measurement",
  observation: "Observation",
};

export const SCORE_BANDS = [
  { min: 90, label: "Excellent", color: "#3FB950" },
  { min: 80, label: "Good", color: "#79C0FF" },
  { min: 70, label: "Acceptable", color: "#E3B341" },
  { min: 60, label: "Needs Improvement", color: "#F0883E" },
  { min: 0, label: "Critical", color: "#F85149" },
];

export function scoreBandFor(score) {
  return SCORE_BANDS.find((b) => score >= b.min) || SCORE_BANDS[SCORE_BANDS.length - 1];
}

export const INSPECTION_STATUS_META = {
  scheduled: { label: "Scheduled", color: "#8B98A5" },
  assigned: { label: "Assigned", color: "#58A6FF" },
  started: { label: "Started", color: "#D29922" },
  in_progress: { label: "In Progress", color: "#D29922" },
  completed: { label: "Completed", color: "#2DD4BF" },
  reviewed: { label: "Reviewed", color: "#A371F7" },
  approved: { label: "Approved", color: "#3FB950" },
  rejected: { label: "Rejected", color: "#F85149" },
  closed: { label: "Closed", color: "#6E7681" },
};

export const WORKING_HOURS = { startHour: 7, endHour: 19 };

export const DEFAULT_CHECKLISTS = {
  "CCTV": [
    "Camera operational?", "Live view available?", "Image quality acceptable?",
    "Recording working?", "Recording retention acceptable?", "PTZ operational?",
    "IR operational?", "Network connectivity available?", "Time synchronization correct?",
    "Camera physically secure?", "Lens clean?", "Storage available?"
  ],
  "Fire Alarm System": [
    "Panel powered and fault-free?", "Zones reporting correctly?",
    "Detectors responding to test?", "Sounders audible?",
    "Battery backup healthy?", "Call points accessible?"
  ],
  "Access Control": [
    "Reader responds to valid card?", "Door releases on valid access?",
    "Door held-open alarm working?", "Controller online?", "Anti-passback logic correct?"
  ],
  "PA System": [
    "Amplifier powered?", "Zones audible?", "Microphone override working?", "Volume levels correct?"
  ],
  "BMS": [
    "Controller online?", "Sensor readings within range?", "Alarms reporting correctly?", "Graphics/trend logging active?"
  ],
  "IP Phone": [
    "Phone registers to system?", "Dial tone present?", "Emergency line functional?"
  ],
  "ANPR": [
    "Camera reads plates correctly?", "Barrier trigger working?", "Database sync current?"
  ],
  "NVR": [
    "Recording all channels?", "Storage capacity adequate?", "Backup schedule running?"
  ],
};

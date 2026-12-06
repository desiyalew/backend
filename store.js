import {
  BUILDINGS_DEFAULT, ASSET_CATEGORIES_DEFAULT
} from "../config/constants.js";
import {
  seedUsers, seedAssignments, seedTickets, defaultEscalationConfig,
  seedTeams, seedSchedules, seedUnavailability, seedHolidays,
  seedAssets, seedInspectionTemplates, uid
} from "../config/seedData.js";

class Store {
  constructor() {
    this.users = [];
    this.assignments = [];
    this.tickets = [];
    this.escalationConfig = {};
    this.buildings = [];
    this.audit = [];
    this.teams = [];
    this.schedules = [];
    this.unavailability = [];
    this.reports = [];
    this.assets = [];
    this.assetCategories = [];
    this.templates = [];
    this.inspections = [];
    this.holidays = [];

    this.init();
  }

  init() {
    this.users = seedUsers();
    this.assignments = seedAssignments(this.users);
    this.tickets = seedTickets(this.users);
    this.escalationConfig = defaultEscalationConfig();
    this.buildings = [...BUILDINGS_DEFAULT];
    this.audit = [];
    this.teams = seedTeams(this.users);
    this.schedules = seedSchedules(this.users, this.teams);
    this.unavailability = seedUnavailability(this.users);
    this.reports = [];
    this.assets = seedAssets(this.users);
    this.assetCategories = [...ASSET_CATEGORIES_DEFAULT];
    this.templates = seedInspectionTemplates();
    this.inspections = [];
    this.holidays = seedHolidays();
  }

  pushAudit(entry) {
    const rec = {
      id: uid(),
      ts: Date.now(),
      ...entry,
    };
    this.audit = [rec, ...this.audit].slice(0, 500);
    return rec;
  }
}

export const store = new Store();

import { SLA_HOURS, MGMT_CHAIN, ROLE_META } from "../config/constants.js";
import { uid } from "../config/seedData.js";

export function computeDueAt(createdAt, priority) {
  return createdAt + (SLA_HOURS[priority] || 72) * 3600 * 1000;
}

export function computeMgmtLevel(ticket, cfg, now = Date.now()) {
  if (ticket.status === "resolved" || ticket.status === "closed") {
    return ticket.mgmtEscalationLevel || 0;
  }
  if (now <= ticket.dueAt) return 0;
  const unitCfg = cfg[ticket.unit] || {
    graceToTeamLeaderHrs: 0,
    graceToUnitManagerHrs: 24,
    graceToOperationManagerHrs: 72,
  };
  const hrsPast = (now - ticket.dueAt) / 3600000;
  if (hrsPast >= unitCfg.graceToOperationManagerHrs) return 3;
  if (hrsPast >= unitCfg.graceToUnitManagerHrs) return 2;
  if (hrsPast >= unitCfg.graceToTeamLeaderHrs) return 1;
  return 0;
}

export function runSlaEscalationSweep(tickets, escalationConfig, onEscalate) {
  const now = Date.now();
  let changed = false;
  const updatedTickets = (tickets || []).map((t) => {
    const lvl = computeMgmtLevel(t, escalationConfig, now);
    const prior = t.mgmtEscalationLevel || 0;
    if (lvl > prior) {
      changed = true;
      const newActivity = [...(t.activity || [])];
      for (let l = prior + 1; l <= lvl; l++) {
        const role = MGMT_CHAIN[l];
        const roleLabel = ROLE_META[role] ? ROLE_META[role].label : role;
        newActivity.push({
          id: uid(),
          text: `Auto-escalated (SLA breach) to ${roleLabel}`,
          createdAt: now,
        });
      }
      if (onEscalate) {
        const role = MGMT_CHAIN[lvl];
        const roleLabel = ROLE_META[role] ? ROLE_META[role].label : role;
        onEscalate(t, roleLabel);
      }
      return { ...t, mgmtEscalationLevel: lvl, activity: newActivity };
    }
    return t;
  });

  return { changed, tickets: updatedTickets };
}

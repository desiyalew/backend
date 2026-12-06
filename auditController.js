import { store } from "../data/store.js";
import { runAccessAudit } from "../engines/rbacEngine.js";

export const auditController = {
  getTrail(req, res) {
    const { unit } = req.query;
    const user = req.user;
    let audit = store.audit;

    if (user && user.role === "team_leader") {
      audit = audit.filter((a) => a.unit === user.unit);
    } else if (unit) {
      audit = audit.filter((a) => a.unit === unit);
    }

    return res.json({ success: true, audit });
  },

  getAccessTests(req, res) {
    const user = req.user;
    const scopeUnit = user && user.role === "team_leader" ? user.unit : null;
    const results = runAccessAudit(
      store.users,
      store.tickets,
      store.assignments,
      store.templates,
      store.inspections,
      scopeUnit
    );
    return res.json({
      success: true,
      results,
      passed: results.filter((r) => r.pass).length,
      failed: results.filter((r) => !r.pass).length,
    });
  },
};

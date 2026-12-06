import { store } from "../data/store.js";
import { processInspectionFindings } from "../engines/inspectionEngine.js";
import {
  visibleInspectionTemplatesFor,
  canCreateTemplate,
  visibleInspectionsFor,
  canReviewInspection,
} from "../engines/rbacEngine.js";
import { subUnitForCategory } from "../config/constants.js";
import { uid } from "../config/seedData.js";

export const inspectionController = {
  getTemplates(req, res) {
    const user = req.user;
    const templates = user ? visibleInspectionTemplatesFor(user, store.templates) : store.templates;
    return res.json({ success: true, templates });
  },

  createTemplate(req, res) {
    const data = req.body;
    const user = req.user || { id: "u-staff", name: "Staff", role: "system_admin" };
    const subUnit = data.subUnit || subUnitForCategory(data.category);

    if (!canCreateTemplate(user, subUnit)) {
      return res.status(403).json({
        success: false,
        error: `Permission denied: ${user.role} cannot author checklist templates for sub-unit "${subUnit}".`,
      });
    }

    const newTemplate = {
      ...data,
      subUnit,
      id: uid(),
      createdAt: Date.now(),
      createdBy: user.id,
      createdByName: user.name,
    };

    store.templates.unshift(newTemplate);
    store.pushAudit({
      unit: "ibms",
      action: "template_created",
      details: `${user.name} created inspection template "${newTemplate.name}" for sub-unit [${subUnit?.toUpperCase()}] (${newTemplate.category})`,
      actorId: user.id,
      actorName: user.name,
    });

    return res.status(201).json({ success: true, template: newTemplate });
  },

  getAll(req, res) {
    const { unit, subUnit } = req.query;
    const user = req.user;

    let filtered = user ? visibleInspectionsFor(user, store.inspections) : store.inspections;

    if (unit) {
      filtered = filtered.filter((i) => i.unit === unit);
    }
    if (subUnit) {
      filtered = filtered.filter((i) => i.subUnit === subUnit);
    }

    return res.json({ success: true, inspections: filtered });
  },

  getById(req, res) {
    const { id } = req.params;
    const user = req.user;
    const inspection = store.inspections.find((i) => i.id === id);
    if (!inspection) {
      return res.status(404).json({ success: false, error: "Inspection not found." });
    }

    if (user && !visibleInspectionsFor(user, [inspection]).length) {
      return res.status(403).json({
        success: false,
        error: `Access Denied: You do not have permission to view inspection records for sub-unit "${inspection.subUnit || 'general'}".`,
      });
    }

    const template = store.templates.find((t) => t.id === inspection.templateId);
    const asset = store.assets.find((a) => a.id === inspection.assetId);
    return res.json({ success: true, inspection, template, asset });
  },

  submitResults(req, res) {
    const { id } = req.params;
    const { results } = req.body;
    const user = req.user || { id: "u-staff", name: "Staff" };

    const inspection = store.inspections.find((i) => i.id === id);
    if (!inspection) {
      return res.status(404).json({ success: false, error: "Inspection not found." });
    }

    const asset = store.assets.find((a) => a.id === inspection.assetId);
    const template = store.templates.find((t) => t.id === inspection.templateId);
    const now = Date.now();

    const { score, failedCount, newTickets, newFindingIds } = processInspectionFindings({
      inspection,
      asset,
      template,
      results,
      currentUser: user,
      existingTicketsCount: store.tickets.filter((t) => t.unit === inspection.unit).length,
    });

    // Add generated tickets to store
    newTickets.forEach((t) => store.tickets.unshift(t));

    inspection.status = "completed";
    inspection.results = results;
    inspection.score = score;
    inspection.completedAt = now;
    inspection.findingIds = [...(inspection.findingIds || []), ...newFindingIds];
    inspection.history.push({
      id: uid(),
      ts: now,
      actorName: user.name,
      details: `Submitted for IBMS Team Leader review — score ${score !== null ? score + "%" : "N/A"}, ${failedCount} finding(s)`,
    });

    if (asset) {
      asset.lastInspectionAt = now;
    }

    store.pushAudit({
      unit: inspection.unit,
      action: "inspection_completed",
      details: `${user.name} completed inspection for ${asset ? asset.tag : inspection.assetId} — score ${
        score !== null ? score + "%" : "N/A"
      }, ${failedCount} finding(s) created`,
      actorId: user.id,
      actorName: user.name,
    });

    return res.json({
      success: true,
      inspection,
      score,
      createdTicketsCount: newTickets.length,
      createdTickets: newTickets,
    });
  },

  review(req, res) {
    const { id } = req.params;
    const { decision } = req.body; // 'approved' | 'rejected'
    const user = req.user || { id: "u-staff", name: "Staff", role: "system_admin" };

    const inspection = store.inspections.find((i) => i.id === id);
    if (!inspection) {
      return res.status(404).json({ success: false, error: "Inspection not found." });
    }

    if (!canReviewInspection(user, inspection)) {
      return res.status(403).json({
        success: false,
        error: `Permission Denied: Only assigned IBMS Team Leaders or Administrators can review inspections for sub-unit "${inspection.subUnit}".`,
      });
    }

    const now = Date.now();
    inspection.status = decision;
    inspection.reviewedBy = user.id;
    inspection.reviewedByName = user.name;
    inspection.reviewedAt = now;
    inspection.history.push({
      id: uid(),
      ts: now,
      actorName: user.name,
      details: `IBMS Team Leader ${user.name} ${decision} this inspection`,
    });

    store.pushAudit({
      unit: inspection.unit,
      action: "inspection_review",
      details: `IBMS Team Leader ${user.name} marked inspection ${id} as ${decision}`,
      actorId: user.id,
      actorName: user.name,
    });

    return res.json({ success: true, inspection });
  },
};

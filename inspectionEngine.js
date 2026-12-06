import { UNIT_PREFIX } from "../config/constants.js";
import { computeDueAt } from "./slaEngine.js";
import { uid } from "../config/seedData.js";

export function computeInspectionScore(results) {
  const applicable = (results || []).filter((r) => r.value === "pass" || r.value === "fail");
  if (!applicable.length) return null;
  const passed = applicable.filter((r) => r.value === "pass").length;
  return Math.round((100 * passed) / applicable.length);
}

export function processInspectionFindings({
  inspection,
  asset,
  template,
  results,
  currentUser,
  existingTicketsCount,
}) {
  const now = Date.now();
  const score = computeInspectionScore(results);
  const failedItems = (results || []).filter((r) => r.value === "fail");
  const newTickets = [];
  const newFindingIds = [];

  failedItems.forEach((r, idx) => {
    const item = template?.checklist?.find((c) => c.id === r.itemId);
    const count = existingTicketsCount + idx + 1;
    const ticketId = uid();
    const isCritical = asset && asset.criticality === "critical";
    const isHigh = asset && asset.criticality === "high";
    const priority = isCritical ? "critical" : isHigh ? "high" : "medium";

    const ticket = {
      id: ticketId,
      unit: inspection.unit,
      category: `Inspection finding: ${item ? item.label : "Checklist item"}`,
      number: `${UNIT_PREFIX[inspection.unit]}-${new Date(now).getFullYear()}-${String(count).padStart(4, "0")}`,
      title: `Failed inspection item — ${asset ? asset.name : "Asset"}`,
      description: `${item ? item.label : "Checklist item"} failed during ${
        template ? template.name : "inspection"
      }.${r.note ? ` Note: ${r.note}` : ""} Asset: ${asset ? `${asset.tag} — ${asset.name}` : "N/A"}.`,
      status: "open",
      priority,
      buildingId: inspection.buildingId,
      floorOrder: inspection.floorOrder,
      requesterId: currentUser.id,
      requesterName: currentUser.name,
      assigneeId: null,
      assigneeName: null,
      assigneeRole: null,
      escalationLevel: -1,
      mgmtEscalationLevel: 0,
      createdAt: now,
      dueAt: computeDueAt(now, priority),
      resolvedAt: null,
      comments: [],
      activity: [
        {
          id: uid(),
          text: `Auto-created from failed inspection item by ${currentUser.name}`,
          createdAt: now,
        },
      ],
      sourceInspectionId: inspection.id,
    };

    newTickets.push(ticket);
    newFindingIds.push(ticketId);
  });

  return { score, failedCount: failedItems.length, newTickets, newFindingIds };
}

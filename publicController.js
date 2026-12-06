import { store } from "../data/store.js";
import { UNIT_PREFIX, SLA_HOURS } from "../config/constants.js";
import { computeDueAt } from "../engines/slaEngine.js";
import { technicianCovers } from "../engines/rbacEngine.js";
import { uid } from "../config/seedData.js";

// Prefix mapper based on request kind and unit
function generateTrackingNumber(requestKind, unit) {
  const kindPrefix =
    requestKind === "access_request"
      ? "ACC"
      : requestKind === "maintenance"
      ? "MNT"
      : "INC";
  const unitPrefix = UNIT_PREFIX[unit] || "GEN";
  const existingCount = store.tickets.filter((t) => t.unit === unit).length + 1;
  return `${kindPrefix}-${unitPrefix}-${100 + existingCount}`;
}

export const publicController = {
  submitRequest(req, res) {
    const {
      requestKind = "incident", // 'incident' | 'maintenance' | 'access_request'
      requesterName,
      requesterEmail,
      requesterPhone,
      unit = "ibms",
      category,
      title,
      description,
      priority = "medium",
      buildingId = "commercial",
      floorOrder = 1,
      room = "",
      // Access request specific fields
      accessDetails = null, // e.g. { cardNo, accessZones, visitorName, vehiclePlate, validUntil }
    } = req.body;

    if (!requesterName || !requesterName.trim()) {
      return res.status(400).json({ success: false, error: "Your full name is required." });
    }
    if (!title || !title.trim()) {
      return res.status(400).json({ success: false, error: "A brief title or summary is required." });
    }

    const now = Date.now();
    const effectivePriority = requestKind === "incident" && !req.body.priority ? "high" : priority;
    const dueAt = computeDueAt(now, effectivePriority);
    const trackingNumber = generateTrackingNumber(requestKind, unit);

    // Auto-route to covering technician in this building & floor
    const coveringAssignment = store.assignments.find(
      (a) =>
        a.unit === unit &&
        a.buildingId === buildingId &&
        Number(floorOrder) >= a.floorFrom &&
        Number(floorOrder) <= a.floorTo
    );
    const coveringTech = coveringAssignment
      ? store.users.find((u) => u.id === coveringAssignment.technicianId && u.status === "active")
      : null;

    const newTicket = {
      id: uid(),
      number: trackingNumber,
      requestKind, // 'incident' | 'maintenance' | 'access_request'
      requesterId: "public_user",
      requesterName: requesterName.trim(),
      requesterEmail: (requesterEmail || "").trim(),
      requesterPhone: (requesterPhone || "").trim(),
      isPublicSubmission: true,
      unit,
      category: category || (requestKind === "access_request" ? "Access Control" : "General"),
      title: title.trim(),
      description: (description || "").trim(),
      priority: effectivePriority,
      status: "open",
      buildingId,
      floorOrder: Number(floorOrder),
      room: (room || "").trim(),
      accessDetails,
      assigneeId: coveringTech ? coveringTech.id : null,
      assigneeName: coveringTech ? coveringTech.name : null,
      assigneeRole: coveringTech ? coveringTech.role : "technician",
      escalationLevel: 0,
      mgmtEscalationLevel: 0,
      createdAt: now,
      dueAt,
      resolvedAt: null,
      activity: [
        {
          id: uid(),
          createdAt: now,
          text: `Public ${requestKind.replace("_", " ")} submitted via Web Portal by ${requesterName.trim()}`,
        },
        ...(coveringTech
          ? [
              {
                id: uid(),
                createdAt: now,
                text: `Automatically routed to ${coveringTech.name} (covering ${buildingId} Floor ${floorOrder})`,
              },
            ]
          : []),
      ],
      comments: [],
    };

    store.tickets.unshift(newTicket);

    store.pushAudit({
      unit,
      action: "public_request",
      details: `Public ${requestKind.toUpperCase()} [${trackingNumber}] submitted by ${requesterName} for ${buildingId} F${floorOrder}`,
      actorId: "public_portal",
      actorName: requesterName.trim(),
    });

    return res.status(201).json({
      success: true,
      ticket: newTicket,
      trackingNumber,
      estimatedSlaHours: SLA_HOURS[effectivePriority] || 72,
    });
  },

  trackRequest(req, res) {
    const { trackingNumber } = req.params;
    if (!trackingNumber) {
      return res.status(400).json({ success: false, error: "Tracking number is required." });
    }

    const clean = trackingNumber.trim().toUpperCase();
    const ticket = store.tickets.find(
      (t) => t.number.toUpperCase() === clean || t.id.toLowerCase() === clean.toLowerCase()
    );

    if (!ticket) {
      return res.status(404).json({
        success: false,
        error: `No request found with tracking number "${trackingNumber}". Please check the number and try again.`,
      });
    }

    // Public sanitized representation
    const publicView = {
      id: ticket.id,
      number: ticket.number,
      requestKind: ticket.requestKind || "incident",
      title: ticket.title,
      description: ticket.description,
      unit: ticket.unit,
      category: ticket.category,
      priority: ticket.priority,
      status: ticket.status,
      buildingId: ticket.buildingId,
      floorOrder: ticket.floorOrder,
      room: ticket.room,
      accessDetails: ticket.accessDetails,
      assigneeName: ticket.assigneeName ? ticket.assigneeName.split(" ")[0] : null, // First name only for privacy
      assigneeRole: ticket.assigneeRole,
      createdAt: ticket.createdAt,
      dueAt: ticket.dueAt,
      resolvedAt: ticket.resolvedAt,
      requesterName: ticket.requesterName,
      timeline: [
        ...(ticket.activity || []).map((a) => ({
          id: a.id,
          createdAt: a.createdAt,
          text: a.text,
          type: "status_update",
        })),
        ...(ticket.comments || []).map((c) => ({
          id: c.id,
          createdAt: c.createdAt,
          text: c.text,
          authorName: c.authorName,
          type: "comment",
        })),
      ].sort((a, b) => a.createdAt - b.createdAt),
    };

    return res.json({ success: true, request: publicView });
  },

  addComment(req, res) {
    const { trackingNumber } = req.params;
    const { authorName = "Requester", text } = req.body;

    if (!text || !text.trim()) {
      return res.status(400).json({ success: false, error: "Comment text is required." });
    }

    const clean = trackingNumber.trim().toUpperCase();
    const ticket = store.tickets.find(
      (t) => t.number.toUpperCase() === clean || t.id.toLowerCase() === clean.toLowerCase()
    );

    if (!ticket) {
      return res.status(404).json({ success: false, error: "Request not found." });
    }

    const comment = {
      id: uid(),
      createdAt: Date.now(),
      authorId: "public_user",
      authorName: authorName.trim() || ticket.requesterName || "Requester",
      text: text.trim(),
    };

    ticket.comments.push(comment);

    store.pushAudit({
      unit: ticket.unit,
      action: "public_comment",
      details: `${comment.authorName} added follow-up note to public ticket ${ticket.number}`,
      actorId: "public_portal",
      actorName: comment.authorName,
    });

    return res.status(201).json({ success: true, comment });
  },
};

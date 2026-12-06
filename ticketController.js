import { store } from "../data/store.js";
import { UNIT_PREFIX, ESCALATION_CHAIN, ROLE_META } from "../config/constants.js";
import { computeDueAt } from "../engines/slaEngine.js";
import {
  visibleTicketsFor, getHandoffOptions, technicianCovers
} from "../engines/rbacEngine.js";
import { uid } from "../config/seedData.js";

export const ticketController = {
  getAll(req, res) {
    const user = req.user;
    const tickets = user
      ? visibleTicketsFor(user, store.tickets, store.assignments)
      : store.tickets;
    return res.json({ success: true, tickets });
  },

  getById(req, res) {
    const { id } = req.params;
    const ticket = store.tickets.find((t) => t.id === id);
    if (!ticket) {
      return res.status(404).json({ success: false, error: "Ticket not found." });
    }
    return res.json({ success: true, ticket });
  },

  getHandoffTargets(req, res) {
    const { id } = req.params;
    const ticket = store.tickets.find((t) => t.id === id);
    if (!ticket) {
      return res.status(404).json({ success: false, error: "Ticket not found." });
    }
    const options = getHandoffOptions(req.user, ticket, store.users, store.assignments);
    return res.json({ success: true, options });
  },

  create(req, res) {
    const { unit, category, buildingId, floorOrder, title, description, priority = "medium" } = req.body;
    const user = req.user || { id: "u-requester", name: "Requester" };

    if (!unit || !category || !buildingId || !floorOrder || !title || !description) {
      return res.status(400).json({
        success: false,
        error: "Unit, category, building, floor, title, and description are required.",
      });
    }

    const now = Date.now();
    const count = store.tickets.filter((t) => t.unit === unit).length + 1;
    const prefix = UNIT_PREFIX[unit] || "TKT";
    const number = `${prefix}-${new Date(now).getFullYear()}-${String(count).padStart(4, "0")}`;

    let ticket = {
      id: uid(),
      unit,
      category,
      buildingId,
      floorOrder: Number(floorOrder),
      number,
      title: title.trim(),
      description: description.trim(),
      status: "open",
      priority,
      requesterId: user.id,
      requesterName: user.name,
      assigneeId: null,
      assigneeName: null,
      assigneeRole: null,
      escalationLevel: -1,
      mgmtEscalationLevel: 0,
      createdAt: now,
      dueAt: computeDueAt(now, priority),
      resolvedAt: null,
      comments: [],
      activity: [{ id: uid(), text: `Ticket created by ${user.name}`, createdAt: now }],
    };

    const covering = store.users.find(
      (u) =>
        u.unit === unit &&
        u.role === "technician" &&
        u.status === "active" &&
        technicianCovers(store.assignments, u.id, buildingId, Number(floorOrder))
    );

    if (covering) {
      ticket = {
        ...ticket,
        assigneeId: covering.id,
        assigneeName: covering.name,
        assigneeRole: "technician",
        escalationLevel: 0,
        activity: [
          ...ticket.activity,
          {
            id: uid(),
            text: `Auto-routed to ${covering.name} based on configured building/floor responsibility`,
            createdAt: now,
          },
        ],
      };
      store.pushAudit({
        unit,
        action: "reassignment",
        details: `${number} auto-routed to ${covering.name} (Technician) by building/floor rule`,
        actorId: "system",
        actorName: "Automatic routing",
      });
    }

    store.tickets.unshift(ticket);
    return res.status(201).json({ success: true, ticket });
  },

  updateStatus(req, res) {
    const { id } = req.params;
    const { status } = req.body;
    const user = req.user || { id: "u-staff", name: "Staff" };

    const ticket = store.tickets.find((t) => t.id === id);
    if (!ticket) {
      return res.status(404).json({ success: false, error: "Ticket not found." });
    }

    ticket.status = status;
    ticket.resolvedAt =
      status === "resolved" || status === "closed" ? ticket.resolvedAt || Date.now() : null;
    ticket.activity.push({
      id: uid(),
      text: `${user.name} changed status to ${status}`,
      createdAt: Date.now(),
    });

    return res.json({ success: true, ticket });
  },

  updatePriority(req, res) {
    const { id } = req.params;
    const { priority } = req.body;
    const user = req.user || { id: "u-staff", name: "Staff" };

    const ticket = store.tickets.find((t) => t.id === id);
    if (!ticket) {
      return res.status(404).json({ success: false, error: "Ticket not found." });
    }

    ticket.priority = priority;
    ticket.dueAt = computeDueAt(ticket.createdAt, priority);
    ticket.activity.push({
      id: uid(),
      text: `${user.name} changed priority to ${priority}`,
      createdAt: Date.now(),
    });

    return res.json({ success: true, ticket });
  },

  handoff(req, res) {
    const { id } = req.params;
    const { targetUserId, note } = req.body;
    const user = req.user || { id: "u-staff", name: "Staff" };

    const ticket = store.tickets.find((t) => t.id === id);
    if (!ticket) {
      return res.status(404).json({ success: false, error: "Ticket not found." });
    }

    const target = store.users.find((u) => u.id === targetUserId);
    if (!target) {
      return res.status(404).json({ success: false, error: "Target user not found." });
    }

    const targetLevel = ESCALATION_CHAIN.indexOf(target.role);
    const outOfRange =
      target.role === "technician" &&
      !technicianCovers(store.assignments, target.id, ticket.buildingId, ticket.floorOrder);

    const fromLevel = ticket.escalationLevel;
    let verb;
    const targetRoleLabel = ROLE_META[target.role] ? ROLE_META[target.role].label : target.role;

    if (fromLevel < 0) {
      verb = `${user.name} distributed ticket to ${target.name} (${targetRoleLabel})`;
    } else if (targetLevel > fromLevel) {
      const fromRole = ESCALATION_CHAIN[fromLevel];
      const fromRoleLabel = ROLE_META[fromRole] ? ROLE_META[fromRole].label : fromRole;
      verb = `${user.name} escalated from ${fromRoleLabel} to ${targetRoleLabel}: ${target.name}`;
    } else if (targetLevel < fromLevel) {
      verb = `${user.name} reassigned back to ${targetRoleLabel}: ${target.name}`;
    } else {
      verb = `${user.name} reassigned to ${target.name} (${targetRoleLabel})`;
    }

    if (outOfRange) {
      verb += " — outside configured floor range (explicit override)";
    }

    ticket.assigneeId = target.id;
    ticket.assigneeName = target.name;
    ticket.assigneeRole = target.role;
    ticket.escalationLevel = targetLevel;
    if (ticket.status === "open") ticket.status = "in_progress";

    ticket.activity.push({ id: uid(), text: verb, createdAt: Date.now() });

    if (note && note.trim()) {
      ticket.comments.push({
        id: uid(),
        authorId: user.id,
        authorName: user.name,
        text: note.trim(),
        createdAt: Date.now(),
      });
    }

    store.pushAudit({
      unit: ticket.unit,
      action: "reassignment",
      details: `${ticket.number} reassigned to ${target.name} (${targetRoleLabel}) by ${user.name}${
        outOfRange ? " [override: outside floor range]" : ""
      }`,
      actorId: user.id,
      actorName: user.name,
    });

    return res.json({ success: true, ticket });
  },

  addComment(req, res) {
    const { id } = req.params;
    const { text } = req.body;
    const user = req.user || { id: "u-staff", name: "Staff" };

    if (!text || !text.trim()) {
      return res.status(400).json({ success: false, error: "Comment text cannot be empty." });
    }

    const ticket = store.tickets.find((t) => t.id === id);
    if (!ticket) {
      return res.status(404).json({ success: false, error: "Ticket not found." });
    }

    const comment = {
      id: uid(),
      authorId: user.id,
      authorName: user.name,
      text: text.trim(),
      createdAt: Date.now(),
    };

    ticket.comments.push(comment);
    return res.status(201).json({ success: true, comment, ticket });
  },
};

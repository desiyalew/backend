import { store } from "../data/store.js";
import { slugify } from "../config/seedData.js";

export const adminController = {
  toggleUserStatus(req, res) {
    const { userId } = req.params;
    const user = req.user || { id: "u-admin", name: "Administrator" };

    const target = store.users.find((u) => u.id === userId);
    if (!target) {
      return res.status(404).json({ success: false, error: "User not found." });
    }

    target.status = target.status === "active" ? "inactive" : "active";
    store.pushAudit({
      unit: target.unit,
      action: "account_status",
      details: `${target.name} status changed to ${target.status} by ${user.name}`,
      actorId: user.id,
      actorName: user.name,
    });

    return res.json({ success: true, user: target });
  },

  addBuilding(req, res) {
    const { name, floorCount = 10, basement = false } = req.body;
    const user = req.user || { id: "u-admin", name: "Administrator" };

    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, error: "Building name is required." });
    }

    const building = {
      id: slugify(name.trim()),
      name: name.trim(),
      floorCount: Math.max(1, Number(floorCount) || 1),
      basement: !!basement,
    };

    store.buildings.push(building);
    store.pushAudit({
      unit: null,
      action: "building_config",
      details: `${user.name} added building "${building.name}" (${building.floorCount} ${
        building.basement ? "levels" : "floors"
      })`,
      actorId: user.id,
      actorName: user.name,
    });

    return res.status(201).json({ success: true, building });
  },

  getBuildings(req, res) {
    return res.json({ success: true, buildings: store.buildings });
  },

  getStats(req, res) {
    return res.json({
      success: true,
      stats: {
        totalUsers: store.users.length,
        activeUsers: store.users.filter((u) => u.status === "active").length,
        inactiveUsers: store.users.filter((u) => u.status !== "active").length,
        totalTickets: store.tickets.length,
        openTickets: store.tickets.filter((t) => t.status !== "resolved" && t.status !== "closed").length,
        buildingsCount: store.buildings.length,
        assetsCount: store.assets.length,
        schedulesCount: store.schedules.length,
      },
    });
  },
};

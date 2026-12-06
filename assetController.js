import { store } from "../data/store.js";
import { LIFECYCLE_LABELS } from "../config/constants.js";
import { uid } from "../config/seedData.js";

export const assetController = {
  getAll(req, res) {
    const { unit } = req.query;
    const assets = unit
      ? store.assets.filter((a) => a.unit === unit)
      : store.assets;
    return res.json({ success: true, assets });
  },

  getById(req, res) {
    const { id } = req.params;
    const asset = store.assets.find((a) => a.id === id);
    if (!asset) {
      return res.status(404).json({ success: false, error: "Asset not found." });
    }
    return res.json({ success: true, asset });
  },

  create(req, res) {
    const data = req.body;
    const user = req.user || { id: "u-staff", name: "Staff" };
    const now = Date.now();

    const newAsset = {
      ...data,
      id: uid(),
      status: "active",
      lifecycleStatus: data.lifecycleStatus || "operational",
      createdAt: now,
      history: [
        {
          id: uid(),
          ts: now,
          actorName: user.name,
          action: "created",
          fromStatus: null,
          toStatus: data.lifecycleStatus || "operational",
          details: `Asset registered by ${user.name}`,
        },
      ],
    };

    store.assets.unshift(newAsset);
    store.pushAudit({
      unit: newAsset.unit,
      action: "asset_created",
      details: `${user.name} registered asset ${newAsset.tag} — ${newAsset.name}`,
      actorId: user.id,
      actorName: user.name,
    });

    return res.status(201).json({ success: true, asset: newAsset });
  },

  updateLifecycle(req, res) {
    const { id } = req.params;
    const { toStatus } = req.body;
    const user = req.user || { id: "u-staff", name: "Staff" };

    const asset = store.assets.find((a) => a.id === id);
    if (!asset) {
      return res.status(404).json({ success: false, error: "Asset not found." });
    }

    const now = Date.now();
    const fromStatus = asset.lifecycleStatus;
    asset.lifecycleStatus = toStatus;
    asset.history.push({
      id: uid(),
      ts: now,
      actorName: user.name,
      action: "lifecycle_change",
      fromStatus,
      toStatus,
      details: `${user.name} changed lifecycle from ${LIFECYCLE_LABELS[fromStatus] || fromStatus} to ${
        LIFECYCLE_LABELS[toStatus] || toStatus
      }`,
    });

    store.pushAudit({
      unit: asset.unit,
      action: "asset_lifecycle",
      details: `${user.name} moved ${asset.tag} to ${LIFECYCLE_LABELS[toStatus] || toStatus}`,
      actorId: user.id,
      actorName: user.name,
    });

    return res.json({ success: true, asset });
  },

  getCategories(req, res) {
    return res.json({ success: true, categories: store.assetCategories });
  },

  addCategory(req, res) {
    const { category } = req.body;
    if (!category || !category.trim()) {
      return res.status(400).json({ success: false, error: "Category name is required." });
    }
    if (!store.assetCategories.includes(category.trim())) {
      store.assetCategories.push(category.trim());
    }
    return res.json({ success: true, categories: store.assetCategories });
  },
};

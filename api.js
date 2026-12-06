import { Router } from "express";
import authRoutes from "./authRoutes.js";
import publicRoutes from "./publicRoutes.js";
import ticketRoutes from "./ticketRoutes.js";
import scheduleRoutes from "./scheduleRoutes.js";
import assetRoutes from "./assetRoutes.js";
import inspectionRoutes from "./inspectionRoutes.js";
import workforceRoutes from "./workforceRoutes.js";
import reportRoutes from "./reportRoutes.js";
import auditRoutes from "./auditRoutes.js";
import adminRoutes from "./adminRoutes.js";
import configRoutes from "./configRoutes.js";

const router = Router();

router.use("/public", publicRoutes);
router.use("/auth", authRoutes);
router.use("/tickets", ticketRoutes);
router.use("/schedules", scheduleRoutes);
router.use("/assets", assetRoutes);
router.use("/inspections", inspectionRoutes);
router.use("/workforce", workforceRoutes);
router.use("/reports", reportRoutes);
router.use("/audit", auditRoutes);
router.use("/admin", adminRoutes);
router.use("/config", configRoutes);

router.get("/health", (req, res) => {
  res.json({
    status: "healthy",
    service: "IBMS Service & Incident Management API",
    version: "v1.0.0",
    timestamp: new Date().toISOString(),
  });
});

export default router;

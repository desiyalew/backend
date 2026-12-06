import { Router } from "express";
import { configController } from "../controllers/configController.js";

const router = Router();

router.get("/buildings", configController.getBuildings);

router.get("/assignments", configController.getAssignments);
router.post("/assignments", configController.addAssignment);
router.delete("/assignments/:id", configController.deleteAssignment);

router.get("/escalation", configController.getEscalationConfig);
router.put("/escalation", configController.updateEscalationConfig);

router.get("/holidays", configController.getHolidays);
router.post("/heartbeat", configController.heartbeat);

export default router;

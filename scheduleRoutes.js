import { Router } from "express";
import { scheduleController } from "../controllers/scheduleController.js";

const router = Router();

router.get("/", scheduleController.getAll);
router.get("/:id", scheduleController.getById);
router.post("/conflicts", scheduleController.checkConflicts);
router.post("/", scheduleController.createOrRevise);
router.post("/:id/transition", scheduleController.transition);
router.post("/generate-batch", scheduleController.generateBatch);
router.post("/publish-batch", scheduleController.publishBatch);

export default router;

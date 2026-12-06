import { Router } from "express";
import { inspectionController } from "../controllers/inspectionController.js";

const router = Router();

router.get("/templates", inspectionController.getTemplates);
router.post("/templates", inspectionController.createTemplate);
router.get("/", inspectionController.getAll);
router.get("/:id", inspectionController.getById);
router.post("/:id/results", inspectionController.submitResults);
router.post("/:id/review", inspectionController.review);

export default router;

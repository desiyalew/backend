import { Router } from "express";
import { ticketController } from "../controllers/ticketController.js";

const router = Router();

router.get("/", ticketController.getAll);
router.get("/:id", ticketController.getById);
router.get("/:id/handoff-options", ticketController.getHandoffTargets);
router.post("/", ticketController.create);
router.patch("/:id/status", ticketController.updateStatus);
router.patch("/:id/priority", ticketController.updatePriority);
router.post("/:id/handoff", ticketController.handoff);
router.post("/:id/comments", ticketController.addComment);

export default router;

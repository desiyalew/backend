import { Router } from "express";
import { adminController } from "../controllers/adminController.js";

const router = Router();

router.patch("/users/:userId/status", adminController.toggleUserStatus);
router.get("/buildings", adminController.getBuildings);
router.post("/buildings", adminController.addBuilding);
router.get("/stats", adminController.getStats);

export default router;

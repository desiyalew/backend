import { Router } from "express";
import { auditController } from "../controllers/auditController.js";

const router = Router();

router.get("/trail", auditController.getTrail);
router.get("/access-tests", auditController.getAccessTests);

export default router;

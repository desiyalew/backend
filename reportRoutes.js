import { Router } from "express";
import { reportController } from "../controllers/reportController.js";

const router = Router();

router.get("/", reportController.getAll);
router.post("/generate", reportController.generate);

export default router;

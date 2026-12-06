import { Router } from "express";
import { assetController } from "../controllers/assetController.js";

const router = Router();

router.get("/", assetController.getAll);
router.get("/categories", assetController.getCategories);
router.post("/categories", assetController.addCategory);
router.get("/:id", assetController.getById);
router.post("/", assetController.create);
router.patch("/:id/lifecycle", assetController.updateLifecycle);

export default router;

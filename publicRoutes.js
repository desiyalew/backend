import { Router } from "express";
import { publicController } from "../controllers/publicController.js";

const router = Router();

// Public submission without authentication
router.post("/request", publicController.submitRequest);

// Public tracking lookup
router.get("/track/:trackingNumber", publicController.trackRequest);

// Public follow-up comment
router.post("/track/:trackingNumber/comments", publicController.addComment);

export default router;

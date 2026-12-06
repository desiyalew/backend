import { Router } from "express";
import { workforceController } from "../controllers/workforceController.js";

const router = Router();

router.get("/teams", workforceController.getTeams);
router.post("/teams", workforceController.createTeam);
router.post("/teams/:teamId/members", workforceController.addTeamMember);
router.delete("/teams/:teamId/members/:technicianId", workforceController.removeTeamMember);

router.get("/unavailability", workforceController.getUnavailability);
router.post("/unavailability", workforceController.addUnavailability);
router.delete("/unavailability/:id", workforceController.removeUnavailability);

router.get("/holidays", workforceController.getHolidays);
router.get("/available-technicians", workforceController.findAvailableTechnicians);

export default router;

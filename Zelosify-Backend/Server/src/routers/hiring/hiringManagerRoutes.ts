import { Router, type RequestHandler } from "express";
import { authenticateUser } from "../../middlewares/auth/authenticateMiddleware.js";
import { authorizeRole } from "../../middlewares/auth/authorizeMiddleware.js";
import {
  getHiringManagerOpenings,
  getHiringManagerOpeningProfiles,
  shortlistProfile,
  rejectProfile,
  previewProfileFile,
} from "../../controllers/hiring/hiringManagerController.js";

const router = Router();

// Apply authentication and HIRING_MANAGER role guards
router.use(authenticateUser as RequestHandler);
router.use(authorizeRole("HIRING_MANAGER") as RequestHandler);

router.get("/openings", getHiringManagerOpenings as any);
router.get("/openings/:id/profiles", getHiringManagerOpeningProfiles as any);
router.post("/profiles/:id/shortlist", shortlistProfile as any);
router.post("/profiles/:id/reject", rejectProfile as any);
router.get("/profiles/:id/preview", previewProfileFile as any);

export default router;

import { Router, type RequestHandler } from "express";
import { authenticateUser } from "../../middlewares/auth/authenticateMiddleware.js";
import { authorizeRole } from "../../middlewares/auth/authorizeMiddleware.js";
import {
  getVendorOpenings,
  getVendorOpeningDetails,
  presignProfileUpload,
  uploadProfile,
  softDeleteProfile,
  previewProfileFile,
} from "../../controllers/vendor/vendorController.js";

const router = Router();

// Secure all vendor endpoints with IT_VENDOR role check
router.use(authenticateUser as RequestHandler);
router.use(authorizeRole("IT_VENDOR") as RequestHandler);

router.get("/openings", getVendorOpenings as any);
router.get("/openings/:id", getVendorOpeningDetails as any);
router.post("/openings/:id/profiles/presign", presignProfileUpload as any);
router.post("/openings/:id/profiles/upload", uploadProfile as any);
router.delete("/profiles/:id", softDeleteProfile as any);
router.get("/profiles/:id/preview", previewProfileFile as any);

export default router;

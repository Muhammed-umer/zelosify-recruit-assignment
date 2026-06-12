import { Request, Response } from "express";
import prisma from "../../config/prisma/prisma.js";

/**
 * GET /api/v1/hiring-manager/openings
 * Returns openings belonging to the manager's tenant where they are the owner.
 */
export async function getHiringManagerOpenings(req: Request, res: Response) {
  try {
    const tenantId = req.user?.tenant?.tenantId;
    const userId = req.user?.id;

    if (!tenantId) {
      return res.status(400).json({ error: "User is not associated with any tenant" });
    }

    const openings = await prisma.opening.findMany({
      where: {
        tenantId,
        hiringManagerId: userId,
      },
      orderBy: { postedDate: "desc" },
    });

    return res.json({
      status: "success",
      data: openings,
    });
  } catch (error: any) {
    console.error("Error in getHiringManagerOpenings:", error);
    return res.status(500).json({ error: "Failed to fetch openings", message: error.message });
  }
}

/**
 * GET /api/v1/hiring-manager/openings/:id/profiles
 * Returns opening details and all submitted profiles (with full AI recommendation metrics).
 * Strictly checks that opening.hiringManagerId === loggedInUser.id.
 */
export async function getHiringManagerOpeningProfiles(req: Request, res: Response) {
  try {
    const tenantId = req.user?.tenant?.tenantId;
    const userId = req.user?.id;
    const { id: openingId } = req.params;

    if (!tenantId) {
      return res.status(400).json({ error: "User is not associated with any tenant" });
    }

    // Verify opening belongs to the manager and same tenant
    const opening = await prisma.opening.findFirst({
      where: {
        id: openingId,
        tenantId,
        hiringManagerId: userId,
      },
    });

    if (!opening) {
      return res.status(404).json({ error: "Opening not found or you do not have permission to view it" });
    }

    // Fetch all profiles uploaded for this opening (exclude soft-deleted ones)
    const profiles = await prisma.hiringProfile.findMany({
      where: {
        openingId,
        isDeleted: false,
      },
      orderBy: { submittedAt: "desc" },
    });

    return res.json({
      status: "success",
      data: {
        opening,
        profiles,
      },
    });
  } catch (error: any) {
    console.error("Error in getHiringManagerOpeningProfiles:", error);
    return res.status(500).json({ error: "Failed to fetch opening profiles", message: error.message });
  }
}

/**
 * POST /api/v1/hiring-manager/profiles/:id/shortlist
 * Shortlists candidate profile. Checks owner permission.
 */
export async function shortlistProfile(req: Request, res: Response) {
  try {
    const tenantId = req.user?.tenant?.tenantId;
    const userId = req.user?.id;
    const { id } = req.params;
    const profileId = parseInt(id);

    if (isNaN(profileId)) {
      return res.status(400).json({ error: "Invalid profile ID" });
    }

    if (!tenantId) {
      return res.status(400).json({ error: "User is not associated with any tenant" });
    }

    // Find profile and include opening to check manager ownership
    const profile = await prisma.hiringProfile.findFirst({
      where: {
        id: profileId,
        isDeleted: false,
      },
      include: {
        opening: true,
      },
    });

    if (!profile) {
      return res.status(404).json({ error: "Profile not found" });
    }

    if (profile.opening.hiringManagerId !== userId || profile.opening.tenantId !== tenantId) {
      return res.status(403).json({ error: "Access Denied: You do not manage this opening" });
    }

    const updatedProfile = await prisma.hiringProfile.update({
      where: { id: profileId },
      data: {
        status: "SHORTLISTED",
        shortlistedBy: userId,
        shortlistedAt: new Date(),
        rejectedBy: null,
        rejectedAt: null,
      },
    });

    return res.json({
      status: "success",
      message: "Candidate profile shortlisted successfully",
      data: updatedProfile,
    });
  } catch (error: any) {
    console.error("Error in shortlistProfile:", error);
    return res.status(500).json({ error: "Failed to shortlist profile", message: error.message });
  }
}

/**
 * POST /api/v1/hiring-manager/profiles/:id/reject
 * Rejects candidate profile. Checks owner permission.
 */
export async function rejectProfile(req: Request, res: Response) {
  try {
    const tenantId = req.user?.tenant?.tenantId;
    const userId = req.user?.id;
    const { id } = req.params;
    const profileId = parseInt(id);

    if (isNaN(profileId)) {
      return res.status(400).json({ error: "Invalid profile ID" });
    }

    if (!tenantId) {
      return res.status(400).json({ error: "User is not associated with any tenant" });
    }

    // Find profile and include opening to check manager ownership
    const profile = await prisma.hiringProfile.findFirst({
      where: {
        id: profileId,
        isDeleted: false,
      },
      include: {
        opening: true,
      },
    });

    if (!profile) {
      return res.status(404).json({ error: "Profile not found" });
    }

    if (profile.opening.hiringManagerId !== userId || profile.opening.tenantId !== tenantId) {
      return res.status(403).json({ error: "Access Denied: You do not manage this opening" });
    }

    const updatedProfile = await prisma.hiringProfile.update({
      where: { id: profileId },
      data: {
        status: "REJECTED",
        rejectedBy: userId,
        rejectedAt: new Date(),
        shortlistedBy: null,
        shortlistedAt: null,
      },
    });

    return res.json({
      status: "success",
      message: "Candidate profile rejected successfully",
      data: updatedProfile,
    });
  } catch (error: any) {
    console.error("Error in rejectProfile:", error);
    return res.status(500).json({ error: "Failed to reject profile", message: error.message });
  }
}

/**
 * GET /api/v1/hiring-manager/profiles/:id/preview
 * Generates a presigned S3 URL for downloading/previewing a candidate profile for a hiring manager.
 */
export async function previewProfileFile(req: Request, res: Response) {
  try {
    const tenantId = req.user?.tenant?.tenantId;
    const userId = req.user?.id;
    const { id } = req.params;
    const profileId = parseInt(id);

    if (isNaN(profileId)) {
      return res.status(400).json({ error: "Invalid profile ID" });
    }

    if (!tenantId) {
      return res.status(400).json({ error: "User is not associated with any tenant" });
    }

    // Find profile and include opening to check manager ownership
    const profile = await prisma.hiringProfile.findFirst({
      where: {
        id: profileId,
        isDeleted: false,
      },
      include: {
        opening: true,
      },
    });

    if (!profile) {
      return res.status(404).json({ error: "Profile not found" });
    }

    if (profile.opening.hiringManagerId !== userId || profile.opening.tenantId !== tenantId) {
      return res.status(403).json({ error: "Access Denied: You do not manage this opening" });
    }

    const { createStorageService } = await import("../../services/storage/storageFactory.js");
    const storageService = createStorageService();

    const presignedUrl = await storageService.getObjectURL(profile.s3Key);

    return res.json({
      status: "success",
      data: {
        previewUrl: presignedUrl,
      },
    });
  } catch (error: any) {
    console.error("Error in previewProfileFile:", error);
    return res.status(500).json({ error: "Failed to generate preview URL", message: error.message });
  }
}


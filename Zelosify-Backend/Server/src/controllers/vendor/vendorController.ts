import { Request, Response } from "express";
import prisma from "../../config/prisma/prisma.js";
import { FilePresignService } from "../../services/upload/filePresignService.js";
import { decrypt } from "../../utils/encryption/encryption.js";
import { AgentOrchestrator } from "../../services/agent/agentOrchestrator.js";

const filePresignService = new FilePresignService();

/**
 * GET /api/v1/vendor/openings
 * Fetches openings matching the user's tenantId with pagination.
 */
export async function getVendorOpenings(req: Request, res: Response) {
  try {
    const tenantId = req.user?.tenant?.tenantId;
    if (!tenantId) {
      return res.status(400).json({ error: "User is not associated with any tenant" });
    }

    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;
    const skip = (page - 1) * limit;

    const [openings, totalItems] = await Promise.all([
      prisma.opening.findMany({
        where: { tenantId },
        skip,
        take: limit,
        orderBy: { postedDate: "desc" },
      }),
      prisma.opening.count({
        where: { tenantId },
      }),
    ]);

    // Fetch hiring manager names in a single query
    const managerIds = Array.from(new Set(openings.map((o) => o.hiringManagerId)));
    const managers = await prisma.user.findMany({
      where: {
        id: { in: managerIds },
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
      },
    });

    const managerMap = new Map(
      managers.map((m) => [
        m.id,
        `${m.firstName || ""} ${m.lastName || ""}`.trim() || "Hiring Manager",
      ])
    );

    const openingsWithManagers = openings.map((o) => ({
      ...o,
      hiringManagerName: managerMap.get(o.hiringManagerId) || "Hiring Manager",
    }));

    const totalPages = Math.ceil(totalItems / limit);

    return res.json({
      status: "success",
      data: openingsWithManagers,
      pagination: {
        totalItems,
        page,
        limit,
        totalPages,
      },
    });
  } catch (error: any) {
    console.error("Error in getVendorOpenings:", error);
    return res.status(500).json({ error: "Failed to fetch openings", message: error.message });
  }
}

/**
 * GET /api/v1/vendor/openings/:id
 * Fetches opening details under vendor's tenant.
 * Includes own uploaded profiles and hides AI recommendation details.
 */
export async function getVendorOpeningDetails(req: Request, res: Response) {
  try {
    const tenantId = req.user?.tenant?.tenantId;
    const userId = req.user?.id;
    const { id } = req.params;

    if (!tenantId) {
      return res.status(400).json({ error: "User is not associated with any tenant" });
    }

    const opening = await prisma.opening.findFirst({
      where: { id, tenantId },
    });

    if (!opening) {
      return res.status(404).json({ error: "Opening not found" });
    }

    // Get manager name from User table
    let managerName = "Hiring Manager";
    const managerUser = await prisma.user.findUnique({
      where: { id: opening.hiringManagerId },
      select: { firstName: true, lastName: true },
    });
    if (managerUser) {
      managerName = `${managerUser.firstName || ""} ${managerUser.lastName || ""}`.trim() || "Hiring Manager";
    }

    // Get vendor's own uploaded profiles (exclude deleted)
    const profiles = await prisma.hiringProfile.findMany({
      where: {
        openingId: id,
        uploadedBy: userId,
        isDeleted: false,
      },
      orderBy: { submittedAt: "desc" },
    });

    const profilesCount = profiles.length;

    // Security check: Vendors must NOT see AI recommendation fields
    const sanitizedProfiles = profiles.map((p) => ({
      id: p.id,
      openingId: p.openingId,
      s3Key: p.s3Key,
      uploadedBy: p.uploadedBy,
      submittedAt: p.submittedAt,
      status: p.status,
      shortlistedAt: p.shortlistedAt,
      rejectedAt: p.rejectedAt,
    }));

    return res.json({
      status: "success",
      data: {
        ...opening,
        hiringManagerName: managerName,
        profilesCount,
        profiles: sanitizedProfiles,
      },
    });
  } catch (error: any) {
    console.error("Error in getVendorOpeningDetails:", error);
    return res.status(500).json({ error: "Failed to fetch opening details", message: error.message });
  }
}

/**
 * POST /api/v1/vendor/openings/:id/profiles/presign
 * Generates presigned S3 upload URLs and encrypted upload tokens.
 */
export async function presignProfileUpload(req: Request, res: Response) {
  try {
    const tenantId = req.user?.tenant?.tenantId;
    const { id: openingId } = req.params;
    const { filenames } = req.body; // Expects { filenames: string[] }

    if (!tenantId) {
      return res.status(400).json({ error: "User is not associated with any tenant" });
    }

    if (!filenames || !Array.isArray(filenames) || filenames.length === 0) {
      return res.status(400).json({ error: "Filenames array is required" });
    }

    // Verify opening exists under user's tenant
    const opening = await prisma.opening.findFirst({
      where: { id: openingId, tenantId },
    });

    if (!opening) {
      return res.status(404).json({ error: "Opening not found" });
    }

    const config = {
      tenantId,
      uploadEndpoint: `/api/v1/vendor/openings/${openingId}/profiles/upload`,
      s3KeyConfig: {
        pathSegments: [tenantId, openingId],
        includeTimestamp: true,
      },
    };

    const uploadTokens = await filePresignService.generateUploadTokens(filenames, config);

    // Decrypt S3 URLs so frontend can upload directly to S3
    const decryptedUploadTokens = uploadTokens.map((tokenObj) => {
      try {
        const decrypted = decrypt(tokenObj.uploadToken);
        const meta = JSON.parse(decrypted);
        return {
          filename: tokenObj.filename,
          uploadToken: tokenObj.uploadToken,
          uploadUrl: meta.url,
        };
      } catch (err) {
        return {
          filename: tokenObj.filename,
          uploadToken: tokenObj.uploadToken,
          uploadUrl: "",
        };
      }
    });

    return res.json({
      status: "success",
      data: {
        uploadTokens: decryptedUploadTokens,
      },
    });
  } catch (error: any) {
    console.error("Error in presignProfileUpload:", error);
    return res.status(500).json({ error: "Failed to generate presigned upload URLs", message: error.message });
  }
}

/**
 * POST /api/v1/vendor/openings/:id/profiles/upload
 * Registers the uploaded profile in database using Prisma transaction,
 * and triggers AI evaluation asynchronously.
 */
export async function uploadProfile(req: Request, res: Response) {
  try {
    const tenantId = req.user?.tenant?.tenantId;
    const userId = req.user?.id;
    const { id: openingId } = req.params;
    const { uploadToken } = req.body; // Expects { uploadToken: string }

    if (!tenantId) {
      return res.status(400).json({ error: "User is not associated with any tenant" });
    }

    if (!uploadToken) {
      return res.status(400).json({ error: "Upload token is required" });
    }

    // Verify opening exists under user's tenant
    const opening = await prisma.opening.findFirst({
      where: { id: openingId, tenantId },
    });

    if (!opening) {
      return res.status(404).json({ error: "Opening not found" });
    }

    // Decrypt and validate uploadToken
    let uploadMetadata;
    try {
      const decrypted = decrypt(uploadToken);
      uploadMetadata = JSON.parse(decrypted);
      
      if (Date.now() > uploadMetadata.expiresAt) {
        return res.status(400).json({ error: "Upload token has expired" });
      }

      if (uploadMetadata.tenantId !== tenantId) {
        return res.status(403).json({ error: "Tenant mismatch" });
      }
    } catch (err) {
      return res.status(400).json({ error: "Invalid upload token structure" });
    }

    // Insert record inside Prisma transaction
    const newProfile = await prisma.$transaction(async (tx) => {
      // Check if this s3Key already exists to prevent duplicate registrations
      const existing = await tx.hiringProfile.findUnique({
        where: { s3Key: uploadMetadata.key },
      });
      if (existing) {
        return existing;
      }

      return await tx.hiringProfile.create({
        data: {
          openingId,
          s3Key: uploadMetadata.key,
          uploadedBy: userId,
          status: "SUBMITTED",
        },
      });
    });

    // Run the AI recommendation agent matching process in the background
    setImmediate(async () => {
      try {
        await AgentOrchestrator.run(openingId, newProfile.id);
      } catch (error) {
        console.error(`[AsyncAgent] Failed matching for profile ${newProfile.id}:`, error);
      }
    });

    return res.status(201).json({
      status: "success",
      message: "Profile submitted successfully. AI evaluation triggered.",
      data: {
        id: newProfile.id,
        filename: uploadMetadata.filename,
        s3Key: newProfile.s3Key,
        status: newProfile.status,
      },
    });
  } catch (error: any) {
    console.error("Error in uploadProfile:", error);
    return res.status(500).json({ error: "Failed to submit profile", message: error.message });
  }
}

/**
 * DELETE /api/v1/vendor/profiles/:id
 * Soft deletes an uploaded profile.
 */
export async function softDeleteProfile(req: Request, res: Response) {
  try {
    const userId = req.user?.id;
    const { id } = req.params;
    const profileId = parseInt(id);

    if (isNaN(profileId)) {
      return res.status(400).json({ error: "Invalid profile ID" });
    }

    // Verify profile belongs to user
    const profile = await prisma.hiringProfile.findUnique({
      where: { id: profileId },
    });

    if (!profile) {
      return res.status(404).json({ error: "Profile not found" });
    }

    if (profile.uploadedBy !== userId) {
      return res.status(403).json({ error: "Access Denied: You cannot delete other vendors' uploads" });
    }

    await prisma.hiringProfile.update({
      where: { id: profileId },
      data: { isDeleted: true },
    });

    return res.json({
      status: "success",
      message: "Profile soft deleted successfully",
    });
  } catch (error: any) {
    console.error("Error in softDeleteProfile:", error);
    return res.status(500).json({ error: "Failed to delete profile", message: error.message });
  }
}

/**
 * GET /api/v1/vendor/profiles/:id/preview
 * Generates a presigned S3 URL for downloading/previewing a candidate profile.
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

    // Verify profile exists, is not deleted, belongs to this vendor and tenant
    const profile = await prisma.hiringProfile.findFirst({
      where: {
        id: profileId,
        isDeleted: false,
        uploadedBy: userId, // Vendor can only view their own uploads
        opening: {
          tenantId, // Tenant isolation
        },
      },
      include: {
        opening: true,
      },
    });

    if (!profile) {
      return res.status(404).json({ error: "Profile not found or access denied" });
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


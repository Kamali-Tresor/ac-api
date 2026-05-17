import { Response, NextFunction } from "express";
import prisma from "../config/prisma.js";
import { uploadToCloudinary, deleteFromCloudinary } from "../config/coudinary.js";
import { AuthRequest } from "../middlewares/auth.middleware.js";
import { getOptimizedUrl } from "../utils/cloudinary.js";

const MAX_PHOTOS = 5;

// POST /users/:id/avatar
export async function uploadAvatar(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = req.params["id"] as string;

    if (req.userId !== id) {
      return res
        .status(403)
        .json({ error: "You can only update your own avatar" });
    }

    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded" });
    }

    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) return res.status(404).json({ error: "User not found" });

    if (user.avatarPublicId) {
      try {
        await deleteFromCloudinary(user.avatarPublicId);
      } catch (cleanupError) {
        console.error(
          "[Cloudinary] Failed to delete old avatar:",
          cleanupError,
        );
      }
    }

    const { url, publicId } = await uploadToCloudinary(
      req.file.buffer,
      "airbnb/avatars",
    );

    const updated = await prisma.user.update({
      where: { id },
      data: { avatar: url, avatarPublicId: publicId },
    });

    const { password: _, ...userWithoutPassword } = updated;
    res.json(userWithoutPassword);
  } catch (error) {
    next(error);
  }
}

// DELETE /users/:id/avatar
export async function deleteAvatar(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = req.params["id"] as string;

    if (req.userId !== id) {
      return res
        .status(403)
        .json({ error: "You can only remove your own avatar" });
    }

    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) return res.status(404).json({ error: "User not found" });

    if (!user.avatar) {
      return res.status(400).json({ error: "No avatar to remove" });
    }

    try {
      await deleteFromCloudinary(user.avatarPublicId!);
    } catch (cleanupError) {
      console.error("[Cloudinary] Failed to delete avatar:", cleanupError);
    }

    await prisma.user.update({
      where: { id },
      data: { avatar: null, avatarPublicId: null },
    });

    res.json({ message: "Avatar removed successfully" });
  } catch (error) {
    next(error);
  }
}

// POST /listings/:id/photos
export async function uploadListingPhotos(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = req.params["id"] as string;

    const listing = await prisma.listing.findUnique({ where: { id } });
    if (!listing) return res.status(404).json({ error: "Listing not found" });

    if (listing.userId !== req.userId) {
      return res
        .status(403)
        .json({ error: "You can only add photos to your own listings" });
    }

    const existingCount = await prisma.listingPhoto.count({
      where: { listingId: id },
    });

    if (existingCount >= MAX_PHOTOS) {
      return res
        .status(400)
        .json({ error: "Maximum of 5 photos allowed per listing" });
    }

    const files = req.files as Express.Multer.File[];
    if (!files || files.length === 0) {
      return res.status(400).json({ error: "No files uploaded" });
    }

    // Only process up to remaining available slots
    const remainingSlots = MAX_PHOTOS - existingCount;
    const filesToProcess = files.slice(0, remainingSlots);

    const uploadedPhotos = await Promise.all(
      filesToProcess.map(async (file) => {
        const { url, publicId } = await uploadToCloudinary(
          file.buffer,
          "airbnb/listings",
        );

        return prisma.listingPhoto.create({
          data: { url, publicId, listingId: id },
        });
      }),
    );

    const listingWithPhotos = await prisma.listing.findUnique({
      where: { id },
      include: {
        Listingphotos: true,
        user: { select: { name: true, avatar: true } },
      },
    });

    // Apply optimized URLs to all returned photos (800×600 for listing cards)
    const response = {
      ...listingWithPhotos,
      Listingphotos: listingWithPhotos!.Listingphotos.map((photo: { url: string; id: string; publicId: string; listingId: string }) => ({
        ...photo,
        url: getOptimizedUrl(photo.url, 800, 600),
      })),
    };

    res.status(201).json(response);
  } catch (error) {
    next(error);
  }
}

// DELETE /listings/:id/photos/:photoId
export async function deleteListingPhoto(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = req.params["id"] as string;
    const photoId = req.params["photoId"] as string;

    const listing = await prisma.listing.findUnique({ where: { id } });
    if (!listing) return res.status(404).json({ error: "Listing not found" });

    if (listing.userId !== req.userId) {
      return res
        .status(403)
        .json({ error: "You can only delete photos from your own listings" });
    }

    const photo = await prisma.listingPhoto.findUnique({
      where: { id: photoId },
    });
    if (!photo) return res.status(404).json({ error: "Photo not found" });

    // Prevent hosts from deleting photos belonging to other listings
    if (photo.listingId !== id) {
      return res
        .status(403)
        .json({ error: "Photo does not belong to this listing" });
    }

    await deleteFromCloudinary(photo.publicId);
    await prisma.listingPhoto.delete({ where: { id: photoId } });

    res.json({ message: "Photo deleted successfully" });
  } catch (error) {
    next(error);
  }
}

import { Request, Response, NextFunction } from "express";
import prisma from "../config/prisma.js";
import {
  createListingSchema,
  updateListingSchema,
} from "../validators/listings.validator.js";
import { AuthRequest } from "../middlewares/auth.middleware.js";
import { getCache, setCache, cache } from "../config/cache.js";
import { logAudit } from "../utils/audit.js";
import { uploadToCloudinary } from "../config/coudinary.js";

const LISTINGS_TTL = 60;

// GET /listings
export async function getAllListings(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const { location, type, maxPrice, minPrice, guests, page, limit } =
      req.query;

    const pageNum = parseInt(page as string) || 1;
    const limitNum = parseInt(limit as string) || 10;
    const skip = (pageNum - 1) * limitNum;

    const cacheKey = `listings:all:${JSON.stringify(req.query)}`;
    const cached = getCache(cacheKey);
    if (cached) return res.json(cached);

    const where = {
      status: "APPROVED",
      ...(location && {
        location: {
          contains: location as string,
          mode: "insensitive" as const,
        },
      }),
      ...(type && { type: type as string }),
      ...((minPrice || maxPrice) && {
        pricePerNight: {
          ...(minPrice && { gte: parseFloat(minPrice as string) }),
          ...(maxPrice && { lte: parseFloat(maxPrice as string) }),
        },
      }),
      ...(guests && { guests: { gte: parseInt(guests as string) } }),
    };

    const [listings, total] = await Promise.all([
      prisma.listing.findMany({
        where,
        skip,
        take: limitNum,
        include: {
          user: { select: { name: true, avatar: true, superhost: true } },
          Listingphotos: { select: { url: true }, take: 1 },
          _count: { select: { bookings: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.listing.count({ where }),
    ]);

    const response = {
      data: listings,
      meta: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum),
      },
    };

    setCache(cacheKey, response, LISTINGS_TTL);
    res.json(response);
  } catch (error) {
    next(error);
  }
}

// GET /listings/search
export async function searchListings(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const { location, type, minPrice, maxPrice, guests, page, limit } =
      req.query;

    const pageNum = parseInt(page as string) || 1;
    const limitNum = parseInt(limit as string) || 10;
    const skip = (pageNum - 1) * limitNum;

    const where = {
      status: "APPROVED",
      ...(location && {
        location: {
          contains: location as string,
          mode: "insensitive" as const,
        },
      }),
      ...(type && { type: type as string }),
      ...((minPrice || maxPrice) && {
        pricePerNight: {
          ...(minPrice && { gte: parseFloat(minPrice as string) }),
          ...(maxPrice && { lte: parseFloat(maxPrice as string) }),
        },
      }),
      ...(guests && { guests: { gte: parseInt(guests as string) } }),
    };

    const [listings, total] = await Promise.all([
      prisma.listing.findMany({
        where,
        skip,
        take: limitNum,
        include: {
          user: { select: { name: true, email: true, avatar: true } },
          Listingphotos: { select: { url: true }, take: 1 },
          _count: { select: { bookings: true, reviews: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.listing.count({ where }),
    ]);

    res.json({
      data: listings,
      meta: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    next(error);
  }
}

// GET /listings/:id
export async function getListingById(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = req.params["id"] as string;

    const listing = await prisma.listing.findUnique({
      where: { id },
      include: {
        user: { select: { id: true, name: true, email: true, username: true, phone: true, role: true, avatar: true, avatarPublicId: true, bio: true, superhost: true, createdAt: true, updatedAt: true } },
        Listingphotos: { select: { url: true } },
        bookings: {
          include: {
            user: { select: { name: true, avatar: true } },
          },
        },
        reviews: {
          include: {
            user: { select: { name: true, avatar: true } },
          },
          orderBy: { createdAt: "desc" },
          take: 10,
        },
        _count: { select: { reviews: true } },
      },
    });

    if (!listing) return res.status(404).json({ error: "Listing not found" });

    res.json(listing);
  } catch (error) {
    next(error);
  }
}

// POST /listings — saves to PendingListing and notifies host + admins
export async function createListing(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const result = createListingSchema.safeParse(req.body);
    if (!result.success)
      return res.status(400).json({ error: result.error.issues.map((i) => i.message).join(", ") });

    const { price, available, availableFrom, superhost, ...rest } = result.data;

    const pending = await prisma.pendingListing.create({
      data: {
        ...rest,
        pricePerNight: price,
        guests: 1,
        amenities: [],
        status: "PENDING",
        userId: req.userId!,
      },
    });

    const files = req.files as Express.Multer.File[] | undefined;
    if (files && files.length > 0) {
      await Promise.all(
        files.map(async (file) => {
          const { url, publicId } = await uploadToCloudinary(file.buffer, "airbnb/listings");
          return prisma.pendingListingPhoto.create({
            data: { url, publicId, pendingListingId: pending.id },
          });
        }),
      );
    }

    // Notify the host
    await prisma.notification.create({
      data: {
        userId: req.userId!,
        type: "LISTING_SUBMITTED",
        title: "Listing submitted for review",
        body: `Your listing "${pending.title}" has been submitted and is awaiting admin approval.`,
        link: `/host/listings`,
      },
    });

    // Notify all admins
    const admins = await prisma.user.findMany({
      where: { role: "ADMIN" },
      select: { id: true },
    });
    if (admins.length > 0) {
      await prisma.notification.createMany({
        data: admins.map((admin) => ({
          userId: admin.id,
          type: "LISTING_PENDING_REVIEW",
          title: "New listing pending approval",
          body: `A host has submitted listing "${pending.title}" for your review.`,
          link: `/admin/pending-listings`,
        })),
      });
    }

    const pendingWithPhotos = await prisma.pendingListing.findUnique({
      where: { id: pending.id },
      include: { photos: true },
    });

    res.status(201).json(pendingWithPhotos);
  } catch (error) {
    next(error);
  }
}

// PUT /listings/:id
export async function updateListing(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = req.params["id"] as string;

    const result = updateListingSchema.safeParse(req.body);
    if (!result.success)
      return res.status(400).json({ error: result.error.issues.map((i) => i.message).join(", ") });

    const existing = await prisma.listing.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: "Listing not found" });

    if (existing.userId !== req.userId && req.role !== "ADMIN") {
      return res
        .status(403)
        .json({ error: "You can only edit your own listings" });
    }

    const { price, available, availableFrom, superhost, ...rest } = result.data;

    const updated = await prisma.listing.update({
      where: { id },
      data: {
        ...rest,
        ...(price !== undefined && { pricePerNight: price }),
      },
    });

    cache.deleteByPrefix("listings:all:");
    cache.delete("listings:stats");

    res.json(updated);
  } catch (error) {
    next(error);
  }
}

// GET /listings/mine — returns published listings + pending/rejected submissions for the host
export async function getHostListings(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const [listings, pendingListings] = await Promise.all([
      prisma.listing.findMany({
        where: { userId: req.userId },
        include: {
          user:          { select: { superhost: true } },
          Listingphotos: { take: 1 },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.pendingListing.findMany({
        where: { userId: req.userId },
        include: { photos: { take: 1 } },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    const typeToCategory: Record<string, string> = {
      APARTMENT: "city",
      HOUSE:     "countryside",
      VILLA:     "beach",
      CABIN:     "mountain",
    };

    const mapped = [
      ...listings.map((l) => ({
        id:                  l.id,
        title:               l.title,
        description:         l.description,
        location:            l.location,
        price:               l.pricePerNight,
        rating:              l.rating ?? 0,
        superhost:           l.user.superhost,
        status:              "APPROVED",
        available:           true,
        availableFrom:       l.createdAt.toISOString(),
        img:                 l.Listingphotos[0]?.url ?? "",
        category:            typeToCategory[l.type] ?? l.type.toLowerCase(),
        houseRules:          l.houseRules,
        instantBook:         l.instantBook,
        checkInMethod:       l.checkInMethod,
        checkInInstructions: l.checkInInstructions,
        blockedDates:        l.blockedDates.map((d) => d.toISOString()),
        minStay:             l.minStay,
        maxStay:             l.maxStay,
      })),
      ...pendingListings.map((l) => ({
        id:                  l.id,
        title:               l.title,
        description:         l.description,
        location:            l.location,
        price:               l.pricePerNight,
        rating:              0,
        superhost:           false,
        status:              l.status,
        available:           false,
        availableFrom:       l.createdAt.toISOString(),
        img:                 l.photos[0]?.url ?? "",
        category:            typeToCategory[l.type] ?? l.type.toLowerCase(),
        houseRules:          l.houseRules,
        instantBook:         l.instantBook,
        checkInMethod:       l.checkInMethod,
        checkInInstructions: l.checkInInstructions,
        blockedDates:        l.blockedDates.map((d) => d.toISOString()),
        minStay:             l.minStay,
        maxStay:             l.maxStay,
        rejectionReason:     l.rejectionReason,
      })),
    ];

    res.json(mapped);
  } catch (error) {
    next(error);
  }
}

// GET /listings/pending/:id — returns full details of one pending listing for admin review
export async function getPendingListingById(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const { id } = req.params as { id: string };
    const pending = await prisma.pendingListing.findUnique({
      where: { id },
      include: {
        user:   { select: { name: true, email: true } },
        photos: true,
      },
    });
    if (!pending) return res.status(404).json({ error: "Pending listing not found" });
    res.json(pending);
  } catch (error) {
    next(error);
  }
}

// GET /listings/pending — returns pending listings awaiting admin approval
export async function getPendingListings(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const listings = await prisma.pendingListing.findMany({
      where: { status: "PENDING" },
      orderBy: { createdAt: "desc" },
      include: {
        user:   { select: { name: true, email: true } },
        photos: { take: 1 },
      },
    });

    const typeToCategory: Record<string, string> = {
      APARTMENT: "city",
      HOUSE:     "countryside",
      VILLA:     "beach",
      CABIN:     "mountain",
    };

    res.json(
      listings.map((l) => ({
        id:          l.id,
        title:       l.title,
        location:    l.location,
        price:       l.pricePerNight,
        category:    typeToCategory[l.type] ?? l.type.toLowerCase(),
        img:         l.photos[0]?.url ?? "",
        submittedAt: l.createdAt.toISOString(),
        hostName:    l.user.name,
        hostEmail:   l.user.email,
      })),
    );
  } catch (error) {
    next(error);
  }
}

// PATCH /listings/pending/:id/approve — moves PendingListing → Listing, notifies host
export async function approvePendingListing(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const { id } = req.params as { id: string };

    const pending = await prisma.pendingListing.findUnique({
      where: { id },
      include: { photos: true },
    });
    if (!pending) return res.status(404).json({ error: "Pending listing not found" });
    if (pending.status !== "PENDING") return res.status(400).json({ error: "Listing is not in pending status" });

    const listing = await prisma.$transaction(async (tx) => {
      const newListing = await tx.listing.create({
        data: {
          title:               pending.title,
          description:         pending.description,
          location:            pending.location,
          pricePerNight:       pending.pricePerNight,
          guests:              pending.guests,
          type:                pending.type,
          status:              "APPROVED",
          amenities:           pending.amenities,
          houseRules:          pending.houseRules,
          instantBook:         pending.instantBook,
          checkInMethod:       pending.checkInMethod,
          checkInInstructions: pending.checkInInstructions,
          blockedDates:        pending.blockedDates,
          minStay:             pending.minStay,
          maxStay:             pending.maxStay,
          userId:              pending.userId,
        },
      });

      if (pending.photos.length > 0) {
        await tx.listingPhoto.createMany({
          data: pending.photos.map((p) => ({
            url:       p.url,
            publicId:  p.publicId,
            listingId: newListing.id,
          })),
        });
      }

      await tx.pendingListing.delete({ where: { id } });

      return newListing;
    });

    cache.deleteByPrefix("listings:all:");
    cache.delete("listings:stats");

    await prisma.notification.create({
      data: {
        userId: pending.userId,
        type:   "LISTING_APPROVED",
        title:  "Listing approved!",
        body:   `Your listing "${pending.title}" has been approved and is now live.`,
        link:   `/listings/${listing.id}`,
      },
    });

    await logAudit(req.userId!, "LISTING_APPROVED", listing.id, "listing", {
      title: pending.title,
    });

    res.json({ message: "Listing approved and published", id: listing.id });
  } catch (error) {
    next(error);
  }
}

// PATCH /listings/pending/:id/reject — marks PendingListing as REJECTED, notifies host
export async function rejectPendingListing(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const { id } = req.params as { id: string };
    const { reason } = req.body as { reason?: string };

    const pending = await prisma.pendingListing.findUnique({ where: { id } });
    if (!pending) return res.status(404).json({ error: "Pending listing not found" });
    if (pending.status !== "PENDING") return res.status(400).json({ error: "Listing is not in pending status" });

    await prisma.pendingListing.update({
      where: { id },
      data: { status: "REJECTED", rejectionReason: reason ?? null },
    });

    await prisma.notification.create({
      data: {
        userId: pending.userId,
        type:   "LISTING_REJECTED",
        title:  "Listing not approved",
        body:   reason
          ? `Your listing "${pending.title}" was not approved. Reason: ${reason}`
          : `Your listing "${pending.title}" was not approved by the admin.`,
        link: `/host/listings`,
      },
    });

    await logAudit(req.userId!, "LISTING_REJECTED", id, "pending_listing", {
      title: pending.title,
    });

    res.json({ message: "Listing rejected", id });
  } catch (error) {
    next(error);
  }
}

// DELETE /listings/pending/:id — host withdraws their own pending/rejected submission
export async function deletePendingListing(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = req.params["id"] as string;

    const existing = await prisma.pendingListing.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: "Pending listing not found" });

    if (existing.userId !== req.userId) {
      return res.status(403).json({ error: "You can only withdraw your own submissions" });
    }

    await prisma.pendingListing.delete({ where: { id } });

    res.json({ message: "Submission withdrawn successfully" });
  } catch (error) {
    next(error);
  }
}

// DELETE /listings/:id
export async function deleteListing(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = req.params["id"] as string;

    const existing = await prisma.listing.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: "Listing not found" });

    if (existing.userId !== req.userId && req.role !== "ADMIN") {
      return res
        .status(403)
        .json({ error: "You can only delete your own listings" });
    }

    await prisma.listing.delete({ where: { id } });

    cache.deleteByPrefix("listings:all:");
    cache.delete("listings:stats");

    if (req.role === "ADMIN" || req.role === "MODERATOR") {
      await logAudit(req.userId!, "LISTING_REMOVED", id, "listing", {
        title:    existing.title,
        location: existing.location,
      });
    }

    res.json({ message: "Listing deleted successfully" });
  } catch (error) {
    next(error);
  }
}

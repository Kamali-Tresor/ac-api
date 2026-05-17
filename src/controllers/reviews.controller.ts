import { Request, Response, NextFunction } from "express";
import prisma from "../config/prisma.js";
import { AuthRequest } from "../middlewares/auth.middleware.js";
import { getCache, setCache, cache } from "../config/cache.js";
import { aiReviewSummaryCacheKey } from "./ai.controller.js";
import { z } from "zod";
import { createNotification } from "../helpers/notify.js";
import { sendEmail } from "../config/email.js";
import { newReviewEmail } from "../templates/emails.js";

const REVIEWS_TTL = 30;

const subRating = z.number().min(1).max(5).optional();

const createReviewSchema = z.object({
  rating: z.number().int().min(1, "Rating must be at least 1").max(5, "Rating must be at most 5"),
  comment: z.string().min(1, "Comment is required"),
  ratingCleanliness:   subRating,
  ratingAccuracy:      subRating,
  ratingCommunication: subRating,
  ratingLocation:      subRating,
  ratingCheckIn:       subRating,
  ratingValue:         subRating,
});

// GET /listings/:id/reviews
export async function getReviews(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const listingId = req.params["id"] as string;
    const pageNum = parseInt(req.query["page"] as string) || 1;
    const limitNum = parseInt(req.query["limit"] as string) || 10;
    const skip = (pageNum - 1) * limitNum;

    const cacheKey = `reviews:listing:${listingId}:page:${pageNum}:limit:${limitNum}`;
    const cached = getCache(cacheKey);
    if (cached) return res.json(cached);

    const listing = await prisma.listing.findUnique({
      where: { id: listingId },
    });
    if (!listing) return res.status(404).json({ error: "Listing not found" });

    const [reviews, total] = await Promise.all([
      prisma.review.findMany({
        where: { listingId },
        skip,
        take: limitNum,
        include: {
          user: { select: { name: true, avatar: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.review.count({ where: { listingId } }),
    ]);

    const response = {
      data: reviews,
      meta: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum),
      },
    };

    setCache(cacheKey, response, REVIEWS_TTL);
    res.json(response);
  } catch (error) {
    next(error);
  }
}

// POST /listings/:id/reviews
export async function createReview(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const listingId = req.params["id"] as string;

    const result = createReviewSchema.safeParse(req.body);
    if (!result.success)
      return res.status(400).json({ errors: result.error.message });

    const listing = await prisma.listing.findUnique({
      where: { id: listingId },
    });
    if (!listing) return res.status(404).json({ error: "Listing not found" });

    if (listing.userId === req.userId) {
      return res
        .status(403)
        .json({ error: "You cannot review your own listing" });
    }

    const completedBooking = await prisma.booking.findFirst({
      where: { listingId, userId: req.userId, status: "confirmed" },
    });
    if (!completedBooking) {
      return res
        .status(403)
        .json({ error: "You can only review listings you have stayed at" });
    }

    const existingReview = await prisma.review.findFirst({
      where: { listingId, userId: req.userId },
    });
    if (existingReview) {
      return res
        .status(409)
        .json({ error: "You have already reviewed this listing" });
    }

    const review = await prisma.review.create({
      data: {
        rating:              result.data.rating,
        comment:             result.data.comment,
        ratingCleanliness:   result.data.ratingCleanliness,
        ratingAccuracy:      result.data.ratingAccuracy,
        ratingCommunication: result.data.ratingCommunication,
        ratingLocation:      result.data.ratingLocation,
        ratingCheckIn:       result.data.ratingCheckIn,
        ratingValue:         result.data.ratingValue,
        listingId,
        userId: req.userId!,
      },
      include: { user: { select: { name: true, avatar: true } } },
    });

    // Recalculate listing average rating
    const avgResult = await prisma.review.aggregate({
      where: { listingId },
      _avg: { rating: true },
    });

    await prisma.listing.update({
      where: { id: listingId },
      data: { rating: avgResult._avg.rating ?? 0 },
    });

    // Bust all cached pages for this listing's reviews
    cache.deleteByPrefix(`reviews:listing:${listingId}:`);
    // Bust AI review summary so the next request regenerates it
    cache.delete(aiReviewSummaryCacheKey(listingId));

    // Notify the listing host
    createNotification({
      userId: listing.userId,
      type: "NEW_REVIEW",
      title: "New review received",
      body: `Someone left a review on your listing "${listing.title}".`,
      link: "/host/reviews",
    });

    try {
      const host = await prisma.user.findUnique({ where: { id: listing.userId } });
      const prefs = await prisma.notificationPreference.findUnique({
        where: { userId: listing.userId },
      });
      if (host && prefs?.emailReviewReceived !== false) {
        await sendEmail(
          host.email,
          `New review on "${listing.title}"`,
          newReviewEmail(host.name, listing.title, listingId),
        );
      }
    } catch (emailError) {
      console.error("[Email Error] Failed to send new review email:", emailError);
    }

    res.status(201).json(review);
  } catch (error) {
    next(error);
  }
}

// DELETE /reviews/:id
export async function deleteReview(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = req.params["id"] as string;

    const review = await prisma.review.findUnique({ where: { id } });
    if (!review) return res.status(404).json({ error: "Review not found" });

    if (review.userId !== req.userId && req.role !== "ADMIN") {
      return res
        .status(403)
        .json({ error: "You can only delete your own reviews" });
    }

    await prisma.review.delete({ where: { id } });

    // Recalculate listing rating after deletion
    const avgResult = await prisma.review.aggregate({
      where: { listingId: review.listingId },
      _avg: { rating: true },
    });

    await prisma.listing.update({
      where: { id: review.listingId },
      data: { rating: avgResult._avg.rating ?? null },
    });

    cache.deleteByPrefix(`reviews:listing:${review.listingId}:`);

    res.json({ message: "Review deleted successfully" });
  } catch (error) {
    next(error);
  }
}

// PATCH /reviews/:id/reply — host replies to a guest review on their listing
export async function replyToReview(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = req.params["id"] as string;
    const hostId = req.userId!;
    const { reply } = req.body;

    if (typeof reply !== "string" || !reply.trim()) {
      return res.status(400).json({ error: "reply must be a non-empty string" });
    }

    const review = await prisma.review.findUnique({
      where: { id },
      include: { listing: { select: { userId: true } } },
    });
    if (!review) return res.status(404).json({ error: "Review not found" });
    if (review.listing.userId !== hostId) {
      return res.status(403).json({ error: "You can only reply to reviews on your own listings" });
    }

    const updated = await prisma.review.update({
      where: { id },
      data: { hostReply: reply.trim(), hostRepliedAt: new Date() },
    });

    cache.deleteByPrefix(`reviews:listing:${review.listingId}:`);

    res.json({ hostReply: updated.hostReply, hostRepliedAt: updated.hostRepliedAt });
  } catch (error) {
    next(error);
  }
}

// GET /reviews/host — reviews on the authenticated host's listings
export async function getHostReviews(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const hostId = req.userId!;

    const reviews = await prisma.review.findMany({
      where: { listing: { userId: hostId } },
      include: {
        user:    { select: { name: true, avatar: true } },
        listing: { select: { id: true, title: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    const mapped = reviews.map((r) => ({
      id:           r.id,
      listingId:    r.listingId,
      listingTitle: r.listing.title,
      guestName:    r.user.name,
      guestImg:     r.user.avatar ?? "",
      rating:       r.rating,
      ratingCleanliness:   r.ratingCleanliness,
      ratingAccuracy:      r.ratingAccuracy,
      ratingCommunication: r.ratingCommunication,
      ratingLocation:      r.ratingLocation,
      ratingCheckIn:       r.ratingCheckIn,
      ratingValue:         r.ratingValue,
      text:         r.comment,
      hostReply:    r.hostReply ?? null,
      hostRepliedAt: r.hostRepliedAt?.toISOString() ?? null,
      createdAt:    r.createdAt.toISOString(),
    }));

    res.json(mapped);
  } catch (error) {
    next(error);
  }
}

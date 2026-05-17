import { Response, NextFunction } from "express";
import { z } from "zod";
import prisma from "../config/prisma.js";
import { AuthRequest } from "../middlewares/auth.middleware.js";

const createGuestReviewSchema = z.object({
  overallRating: z.number().int().min(1).max(5),
  cleanliness:   z.number().int().min(1).max(5),
  communication: z.number().int().min(1).max(5),
  respect:       z.number().int().min(1).max(5),
  houseRules:    z.number().int().min(1).max(5),
  recommend:     z.boolean(),
  comment:       z.string().optional(),
});

// POST /bookings/:id/guest-review
export async function createGuestReview(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const bookingId = req.params["id"] as string;
    const hostId    = req.userId!;

    const result = createGuestReviewSchema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({ errors: result.error.message });
    }

    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: { listing: { select: { userId: true } } },
    });
    if (!booking) return res.status(404).json({ error: "Booking not found" });

    if (booking.listing.userId !== hostId) {
      return res.status(403).json({ error: "Only the listing host can review this guest" });
    }

    if (booking.status !== "confirmed") {
      return res.status(400).json({ error: "Can only review guests for confirmed bookings" });
    }

    const existing = await prisma.guestReview.findUnique({ where: { bookingId } });
    if (existing) {
      return res.status(409).json({ error: "You have already reviewed this guest for this booking" });
    }

    const review = await prisma.guestReview.create({
      data: {
        bookingId,
        hostId,
        guestId:       booking.userId,
        overallRating: result.data.overallRating,
        cleanliness:   result.data.cleanliness,
        communication: result.data.communication,
        respect:       result.data.respect,
        houseRules:    result.data.houseRules,
        recommend:     result.data.recommend,
        comment:       result.data.comment,
      },
    });

    res.status(201).json(review);
  } catch (error) {
    next(error);
  }
}

// GET /users/:id/guest-reviews
export async function getGuestReviews(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const guestId = req.params["id"] as string;

    const reviews = await prisma.guestReview.findMany({
      where: { guestId },
      include: {
        host:    { select: { name: true, avatar: true } },
        booking: { include: { listing: { select: { title: true } } } },
      },
      orderBy: { createdAt: "desc" },
    });

    const mapped = reviews.map((r) => ({
      id:            r.id,
      hostName:      r.host.name,
      hostImg:       r.host.avatar ?? "",
      listingTitle:  r.booking.listing.title,
      overallRating: r.overallRating,
      cleanliness:   r.cleanliness,
      communication: r.communication,
      respect:       r.respect,
      houseRules:    r.houseRules,
      recommend:     r.recommend,
      comment:       r.comment,
      createdAt:     r.createdAt.toISOString(),
    }));

    res.json(mapped);
  } catch (error) {
    next(error);
  }
}

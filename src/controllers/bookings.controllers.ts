import { Request, Response, NextFunction } from "express";
import prisma from "../config/prisma.js";
import { createBookingSchema } from "../validators/bookings.validator.js";
import { AuthRequest } from "../middlewares/auth.middleware.js";
import {
  bookingConfirmationEmail,
  bookingCancellationEmail,
  newBookingRequestEmail,
} from "../templates/emails.js";
import { sendEmail } from "../config/email.js";
import { createNotification } from "../helpers/notify.js";

// GET /bookings
export async function getAllBookings(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const pageNum = parseInt(req.query["page"] as string) || 1;
    const limitNum = parseInt(req.query["limit"] as string) || 10;
    const skip = (pageNum - 1) * limitNum;

    const [bookings, total] = await Promise.all([
      prisma.booking.findMany({
        skip,
        take: limitNum,
        include: {
          user: { select: { name: true, avatar: true } },
          listing: { select: { title: true, location: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.booking.count(),
    ]);

    res.json({
      data: bookings,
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

// GET /bookings/:id
export async function getBookingById(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = req.params["id"] as string;

    const booking = await prisma.booking.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            username: true,
            phone: true,
            role: true,
            avatar: true,
            createdAt: true,
          },
        },
        listing: {
          include: { user: { select: { name: true } } },
        },
      },
    });

    if (!booking) return res.status(404).json({ error: "Booking not found" });

    res.json(booking);
  } catch (error) {
    next(error);
  }
}

// POST /bookings
export async function createBooking(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const result = createBookingSchema.safeParse(req.body);
    if (!result.success)
      return res.status(400).json({ errors: result.error.message });

    const { listingId, checkIn, checkOut } = result.data;
    const userId = req.userId!;

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) return res.status(404).json({ error: "User not found" });

    const listing = await prisma.listing.findUnique({
      where: { id: listingId },
      select: {
        id: true, title: true, location: true, pricePerNight: true,
        blockedDates: true, minStay: true, maxStay: true, instantBook: true,
        userId: true,
        user: { select: { email: true, name: true } },
      },
    });
    if (!listing) return res.status(404).json({ error: "Listing not found" });

    const checkInDate = new Date(checkIn);
    const checkOutDate = new Date(checkOut);

    const nights =
      (checkOutDate.getTime() - checkInDate.getTime()) / (1000 * 60 * 60 * 24);

    // Enforce min/max stay
    if (nights < listing.minStay) {
      return res.status(400).json({
        error: `Minimum stay is ${listing.minStay} night${listing.minStay > 1 ? "s" : ""}`,
      });
    }
    if (listing.maxStay && nights > listing.maxStay) {
      return res.status(400).json({
        error: `Maximum stay is ${listing.maxStay} night${listing.maxStay > 1 ? "s" : ""}`,
      });
    }

    // Check blocked dates: any date in [checkIn, checkOut) must not be blocked
    const blocked = listing.blockedDates.some((bd) => {
      const d = new Date(bd);
      d.setUTCHours(0, 0, 0, 0);
      const ci = new Date(checkInDate);
      ci.setUTCHours(0, 0, 0, 0);
      const co = new Date(checkOutDate);
      co.setUTCHours(0, 0, 0, 0);
      return d >= ci && d < co;
    });
    if (blocked) {
      return res
        .status(409)
        .json({ error: "One or more of the selected dates are not available" });
    }

    const conflict = await prisma.booking.findFirst({
      where: {
        listingId,
        status: "confirmed",
        AND: [
          { checkIn: { lt: checkOutDate } },
          { checkOut: { gt: checkInDate } },
        ],
      },
    });
    if (conflict) {
      return res
        .status(409)
        .json({ error: "Listing is already booked for these dates" });
    }
    const totalPrice = nights * listing.pricePerNight;

    const newBooking = await prisma.booking.create({
      data: {
        checkIn: checkInDate,
        checkOut: checkOutDate,
        user: { connect: { id: userId } },
        listing: { connect: { id: listingId } },
        total: totalPrice,
        guests: result.data.guests ?? 1,
        status: "pending",
      },
    });

    createNotification({
      userId,
      type: "BOOKING_REQUESTED",
      title: "Booking request sent",
      body: `Your request to stay at "${listing.title}" has been sent and is awaiting host approval.`,
      link: "/bookings",
    });
    createNotification({
      userId: listing.userId,
      type: "BOOKING_REQUEST",
      title: "New booking request",
      body: `${user.name} requested to stay at "${listing.title}".`,
      link: "/host",
    });
    try {
      await sendEmail(
        listing.user.email,
        "New booking request for your listing",
        newBookingRequestEmail(
          listing.user.name,
          user.name,
          listing.title,
          checkInDate.toDateString(),
          checkOutDate.toDateString(),
          totalPrice,
        ),
      );
    } catch (emailError) {
      console.error(
        "[Email Error] Failed to send host booking request email:",
        emailError,
      );
    }

    res.status(201).json(newBooking);
  } catch (error) {
    next(error);
  }
}

// PATCH /bookings/:id/approve — host approves a pending booking
export async function approveBooking(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const { id } = req.params as { id: string };
    const hostId = req.userId!;

    const booking = await prisma.booking.findUnique({
      where: { id },
      include: {
        user: { select: { id: true, name: true, email: true } },
        listing: { select: { title: true, location: true, userId: true } },
      },
    });
    if (!booking) return res.status(404).json({ error: "Booking not found" });
    if (booking.listing.userId !== hostId)
      return res.status(403).json({ error: "You can only approve bookings for your listings" });
    if (booking.status !== "pending")
      return res.status(400).json({ error: "Only pending bookings can be approved" });

    const updated = await prisma.booking.update({
      where: { id },
      data: { status: "confirmed" },
    });

    createNotification({
      userId: booking.userId,
      type: "BOOKING_CONFIRMED",
      title: "Booking approved!",
      body: `Your stay at "${booking.listing.title}" has been approved by the host.`,
      link: "/bookings",
    });

    try {
      const prefs = await prisma.notificationPreference.findUnique({ where: { userId: booking.userId } });
      if (prefs?.emailBookingConfirmed !== false) {
        await sendEmail(
          booking.user.email,
          "Your booking is confirmed!",
          bookingConfirmationEmail(
            booking.user.name,
            booking.listing.title,
            booking.listing.location,
            booking.checkIn.toDateString(),
            booking.checkOut.toDateString(),
            booking.total,
          ),
        );
      }
    } catch (emailError) {
      console.error("[Email Error] Failed to send booking confirmation email:", emailError);
    }

    res.json(updated);
  } catch (error) {
    next(error);
  }
}

// PATCH /bookings/:id/reject — host rejects a pending booking
export async function rejectBooking(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const { id } = req.params as { id: string };
    const hostId = req.userId!;

    const booking = await prisma.booking.findUnique({
      where: { id },
      include: {
        listing: { select: { title: true, userId: true } },
      },
    });
    if (!booking) return res.status(404).json({ error: "Booking not found" });
    if (booking.listing.userId !== hostId)
      return res.status(403).json({ error: "You can only reject bookings for your listings" });
    if (booking.status !== "pending")
      return res.status(400).json({ error: "Only pending bookings can be rejected" });

    await prisma.booking.delete({ where: { id } });

    createNotification({
      userId: booking.userId,
      type: "BOOKING_REJECTED",
      title: "Booking request declined",
      body: `Your request to stay at "${booking.listing.title}" was declined by the host.`,
      link: "/bookings",
    });

    res.json({ message: "Booking rejected" });
  } catch (error) {
    next(error);
  }
}

// DELETE /bookings/:id — cancel
export async function deleteBooking(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = req.params["id"] as string;

    const booking = await prisma.booking.findUnique({
      where: { id },
      include: { user: true, listing: true },
    });
    if (!booking) return res.status(404).json({ error: "Booking not found" });

    if (booking.userId !== req.userId) {
      return res
        .status(403)
        .json({ error: "You can only cancel your own bookings" });
    }

    if (booking.status === "cancelled") {
      return res.status(400).json({ error: "Booking is already cancelled" });
    }

    const cancelled = await prisma.booking.update({
      where: { id },
      data: { status: "cancelled" },
    });

    createNotification({
      userId: booking.userId,
      type: "BOOKING_CANCELLED",
      title: "Booking cancelled",
      body: `Your booking at "${booking.listing.title}" has been cancelled.`,
      link: "/bookings",
    });
    // Notify host that the guest cancelled
    createNotification({
      userId: booking.listing.userId,
      type: "BOOKING_CANCELLED",
      title: "Booking cancelled by guest",
      body: `A guest cancelled their booking at "${booking.listing.title}".`,
      link: "/host",
    });
    try {
      const prefs = await prisma.notificationPreference.findUnique({ where: { userId: booking.userId } });
      if (prefs?.emailBookingCancelled !== false) {
        await sendEmail(
          booking.user.email,
          "Your booking has been cancelled",
          bookingCancellationEmail(
            booking.user.name,
            booking.listing.title,
            booking.checkIn.toDateString(),
            booking.checkOut.toDateString(),
          ),
        );
      }
    } catch (emailError) {
      console.error(
        "[Email Error] Failed to send cancellation email:",
        emailError,
      );
    }

    res.json(cancelled);
  } catch (error) {
    next(error);
  }
}

// GET /bookings/me — current user's bookings
export async function getMyBookings(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const userId = req.userId!;
    const [bookings, user] = await Promise.all([
      prisma.booking.findMany({
        where: { userId },
        include: {
          listing: { include: { Listingphotos: { take: 1 } } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.user.findUnique({ where: { id: userId }, select: { name: true, email: true, phone: true } }),
    ]);

    const listingIds = bookings.map((b) => b.listingId);
    const myReviews  = await prisma.review.findMany({
      where: { userId, listingId: { in: listingIds } },
      select: { listingId: true },
    });
    const reviewedListings = new Set(myReviews.map((r) => r.listingId));

    const mapped = bookings.map((b) => ({
      id:           b.id,
      listingId:    b.listingId,
      listingTitle: b.listing.title,
      listingImg:   b.listing.Listingphotos[0]?.url ?? "",
      listingPrice: b.listing.pricePerNight,
      location:     b.listing.location,
      checkIn:      b.checkIn.toISOString(),
      checkOut:     b.checkOut.toISOString(),
      guests:       b.guests,
      guestName:    user?.name ?? "",
      guestEmail:   user?.email ?? "",
      guestPhone:   user?.phone ?? "",
      totalPrice:   b.total,
      status:              b.status.toLowerCase(),
      hasReview:           reviewedListings.has(b.listingId),
      checkInMethod:       b.listing.checkInMethod ?? null,
      checkInInstructions: b.status === 'confirmed' ? (b.listing.checkInInstructions ?? null) : null,
      flightNumber:        b.flightNumber ?? null,
      arrivalTime:         b.arrivalTime?.toISOString() ?? null,
      tripNotes:           b.tripNotes ?? null,
      createdAt:           b.createdAt.toISOString(),
    }));

    res.json(mapped);
  } catch (error) {
    next(error);
  }
}

// GET /bookings/host/performance — occupancy & response rate for authenticated host
export async function getHostPerformance(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const hostId = req.userId!;
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const listings = await prisma.listing.findMany({
      where: { userId: hostId },
      select: { id: true },
    });
    const listingIds = listings.map((l) => l.id);

    if (listingIds.length === 0) {
      return res.json({
        occupancyRate: 0,
        responseRate: 100,
        totalBookings: 0,
        pendingBookings: 0,
        confirmedBookings: 0,
        avgRating: 0,
        tier: 'regular',
        criteria: {
          bookings:     { current: 0,   required: 10,  met: false },
          rating:       { current: 0,   required: 4.8, met: false },
          responseRate: { current: 100, required: 90,  met: true  },
        },
      });
    }

    const [windowBookings, allBookings, confirmedCount, avgRatingResult] = await Promise.all([
      prisma.booking.findMany({
        where: {
          listingId: { in: listingIds },
          status: "confirmed",
          checkOut: { gt: thirtyDaysAgo },
          checkIn:  { lt: now },
        },
        select: { checkIn: true, checkOut: true },
      }),
      prisma.booking.findMany({
        where: { listingId: { in: listingIds } },
        select: { status: true },
      }),
      prisma.booking.count({
        where: { listingId: { in: listingIds }, status: "confirmed" },
      }),
      prisma.listing.aggregate({
        where: { userId: hostId, rating: { not: null } },
        _avg: { rating: true },
      }),
    ]);

    // Occupancy: total booked-days in window / (listings * 30)
    const windowStart = thirtyDaysAgo.getTime();
    const windowEnd   = now.getTime();
    let totalBookedMs = 0;
    for (const b of windowBookings) {
      const start = Math.max(b.checkIn.getTime(), windowStart);
      const end   = Math.min(b.checkOut.getTime(), windowEnd);
      if (end > start) totalBookedMs += end - start;
    }
    const maxMs = listingIds.length * 30 * 24 * 60 * 60 * 1000;
    const occupancyRate = Math.min(100, Math.round((totalBookedMs / maxMs) * 1000) / 10);

    // Response rate: (non-pending) / total
    const total   = allBookings.length;
    const pending = allBookings.filter((b) => b.status === "pending").length;
    const responseRate = total > 0 ? Math.round(((total - pending) / total) * 1000) / 10 : 100;

    // Tier computation
    const avgRating = avgRatingResult._avg.rating ?? 0;
    const isSuperhost =
      confirmedCount >= 10 && avgRating >= 4.8 && responseRate >= 90;
    const isRisingStar =
      !isSuperhost && confirmedCount >= 5 && avgRating >= 4.5;
    const tier: "superhost" | "rising_star" | "regular" = isSuperhost
      ? "superhost"
      : isRisingStar
      ? "rising_star"
      : "regular";

    // Persist superhost flag on User so listing queries can return it
    await prisma.user.update({
      where: { id: hostId },
      data: { superhost: isSuperhost },
    });

    res.json({
      occupancyRate,
      responseRate,
      totalBookings: total,
      pendingBookings: pending,
      confirmedBookings: confirmedCount,
      avgRating: Math.round(avgRating * 100) / 100,
      tier,
      criteria: {
        bookings:     { current: confirmedCount, required: 10, met: confirmedCount >= 10 },
        rating:       { current: Math.round(avgRating * 100) / 100, required: 4.8, met: avgRating >= 4.8 },
        responseRate: { current: responseRate, required: 90, met: responseRate >= 90 },
      },
    });
  } catch (error) {
    next(error);
  }
}

// GET /bookings/host — bookings for the authenticated host's listings
export async function getHostBookings(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const hostId = req.userId!;

    const bookings = await prisma.booking.findMany({
      where: { listing: { userId: hostId } },
      include: {
        user:        { select: { id: true, name: true, email: true, phone: true, avatar: true } },
        listing:     { include: { Listingphotos: { take: 1 } } },
        guestReview:  { select: { id: true } },
      damageClaim:  { select: { id: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    const mapped = bookings.map((b) => ({
      id:             b.id,
      listingId:      b.listingId,
      listingTitle:   b.listing.title,
      listingImg:     b.listing.Listingphotos[0]?.url ?? "",
      listingPrice:   b.listing.pricePerNight,
      location:       b.listing.location,
      checkIn:        b.checkIn.toISOString(),
      checkOut:       b.checkOut.toISOString(),
      guests:         b.guests,
      guestId:        b.user.id,
      guestName:      b.user.name,
      guestEmail:     b.user.email,
      guestPhone:     b.user.phone ?? "",
      guestAvatar:    b.user.avatar ?? null,
      totalPrice:     b.total,
      status:         b.status.toLowerCase(),
      hasGuestReview:  !!b.guestReview,
      hasDamageClaim:  !!b.damageClaim,
      flightNumber:    b.flightNumber ?? null,
      arrivalTime:     b.arrivalTime?.toISOString() ?? null,
      tripNotes:       b.tripNotes ?? null,
      createdAt:       b.createdAt.toISOString(),
    }));

    res.json(mapped);
  } catch (error) {
    next(error);
  }
}

// PATCH /bookings/:id/trip-details
export async function updateTripDetails(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = req.params["id"] as string;
    const userId = req.userId!;

    const booking = await prisma.booking.findUnique({ where: { id } });
    if (!booking) return res.status(404).json({ error: "Booking not found" });
    if (booking.userId !== userId) return res.status(403).json({ error: "Forbidden" });
    if (booking.status !== "confirmed") return res.status(400).json({ error: "Trip details can only be added to confirmed bookings" });
    if (new Date() >= booking.checkOut) return res.status(400).json({ error: "Booking has already ended" });

    const { flightNumber, arrivalTime, tripNotes } = req.body;

    const updated = await prisma.booking.update({
      where: { id },
      data: {
        flightNumber: flightNumber ?? null,
        arrivalTime:  arrivalTime ? new Date(arrivalTime) : null,
        tripNotes:    tripNotes ?? null,
      },
    });

    res.json({ flightNumber: updated.flightNumber, arrivalTime: updated.arrivalTime, tripNotes: updated.tripNotes });
  } catch (error) {
    next(error);
  }
}

// PATCH /bookings/:id/status
export async function updateBookingStatus(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = req.params["id"] as string;
    const { status } = req.body;

    const validStatuses = ["pending", "confirmed", "cancelled", "rejected"];
    if (!status || !validStatuses.includes(status)) {
      return res.status(400).json({
        error: `status must be one of: ${validStatuses.join(", ")}`,
      });
    }

    const existing = await prisma.booking.findUnique({
      where: { id },
      include: {
        user: { select: { email: true, name: true, id: true } },
        listing: { select: { title: true, location: true } },
      },
    });
    if (!existing) return res.status(404).json({ error: "Booking not found" });

    const updated = await prisma.booking.update({
      where: { id },
      data: { status },
    });

    if (status === "confirmed" || status === "cancelled") {
      if (status === "confirmed") {
        createNotification({
          userId: existing.userId,
          type: "BOOKING_APPROVED",
          title: "Booking approved!",
          body: `Your booking at "${existing.listing.title}" has been approved.`,
          link: "/bookings",
        });
      } else {
        createNotification({
          userId: existing.userId,
          type: "BOOKING_CANCELLED",
          title: "Booking cancelled",
          body: `Your booking at "${existing.listing.title}" has been cancelled.`,
          link: "/bookings",
        });
      }
      try {
        const prefs = await prisma.notificationPreference.findUnique({ where: { userId: existing.userId } });
        if (status === "confirmed" && prefs?.emailBookingConfirmed !== false) {
          await sendEmail(
            existing.user.email,
            "Your booking is confirmed!",
            bookingConfirmationEmail(
              existing.user.name,
              existing.listing.title,
              existing.listing.location,
              existing.checkIn.toDateString(),
              existing.checkOut.toDateString(),
              existing.total,
            ),
          );
        } else if (status === "cancelled" && prefs?.emailBookingCancelled !== false) {
          await sendEmail(
            existing.user.email,
            "Your booking has been cancelled",
            bookingCancellationEmail(
              existing.user.name,
              existing.listing.title,
              existing.checkIn.toDateString(),
              existing.checkOut.toDateString(),
            ),
          );
        }
      } catch (emailError) {
        console.error("[Email Error] Failed to send booking status email:", emailError);
      }
    }

    res.json(updated);
  } catch (error) {
    next(error);
  }
}

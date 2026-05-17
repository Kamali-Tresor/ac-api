import { Response, NextFunction } from "express";
import prisma from "../config/prisma.js";
import { AuthRequest } from "../middlewares/auth.middleware.js";

export async function submitDamageClaim(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const hostId = req.userId!;
    const { bookingId, amount, description } = req.body;

    if (!bookingId || !description?.trim()) {
      return res.status(400).json({ error: "bookingId and description are required" });
    }
    const parsedAmount = parseFloat(amount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      return res.status(400).json({ error: "amount must be a positive number" });
    }

    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: { listing: { select: { userId: true } } },
    });
    if (!booking) return res.status(404).json({ error: "Booking not found" });
    if (booking.listing.userId !== hostId) {
      return res.status(403).json({ error: "You can only file claims for your own listings" });
    }
    if (booking.status !== "confirmed") {
      return res.status(400).json({ error: "Claims can only be filed for confirmed bookings" });
    }
    if (new Date() <= booking.checkOut) {
      return res.status(400).json({ error: "Claims can only be filed after checkout" });
    }

    const existing = await prisma.damageClaim.findUnique({ where: { bookingId } });
    if (existing) {
      return res.status(409).json({ error: "A damage claim already exists for this booking" });
    }

    const claim = await prisma.damageClaim.create({
      data: {
        bookingId,
        hostId,
        guestId: booking.userId,
        amount: parsedAmount,
        description: description.trim(),
      },
    });
    res.status(201).json(claim);
  } catch (error) {
    next(error);
  }
}

export async function getAdminDamageClaims(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const pageNum    = parseInt(req.query["page"]     as string) || 1;
    const pageSizeNum = parseInt(req.query["pageSize"] as string) || 20;
    const status      = req.query["status"] as string | undefined;
    const skip        = (pageNum - 1) * pageSizeNum;

    const where = status ? { status } : {};

    const [raw, total] = await Promise.all([
      prisma.damageClaim.findMany({
        where,
        skip,
        take: pageSizeNum,
        include: {
          host:    { select: { id: true, name: true, email: true } },
          guest:   { select: { id: true, name: true, email: true } },
          booking: { select: { checkIn: true, checkOut: true, listing: { select: { title: true } } } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.damageClaim.count({ where }),
    ]);

    const claims = raw.map((c) => ({
      id:           c.id,
      bookingId:    c.bookingId,
      amount:       c.amount,
      description:  c.description,
      status:       c.status,
      hostId:       c.hostId,
      hostName:     c.host.name,
      hostEmail:    c.host.email,
      guestId:      c.guestId,
      guestName:    c.guest.name,
      guestEmail:   c.guest.email,
      listingTitle: c.booking.listing.title,
      checkIn:      c.booking.checkIn.toISOString(),
      checkOut:     c.booking.checkOut.toISOString(),
      createdAt:    c.createdAt.toISOString(),
    }));

    res.json({ claims, total, page: pageNum, pageSize: pageSizeNum });
  } catch (error) {
    next(error);
  }
}

export async function approveDamageClaim(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const { id } = req.params as { id: string };
    const existing = await prisma.damageClaim.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: "Damage claim not found" });
    await prisma.damageClaim.update({ where: { id }, data: { status: "approved" } });
    res.json({ message: "Damage claim approved" });
  } catch (error) {
    next(error);
  }
}

export async function rejectDamageClaim(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const { id } = req.params as { id: string };
    const existing = await prisma.damageClaim.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: "Damage claim not found" });
    await prisma.damageClaim.update({ where: { id }, data: { status: "rejected" } });
    res.json({ message: "Damage claim rejected" });
  } catch (error) {
    next(error);
  }
}

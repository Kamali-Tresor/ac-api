import { Response, NextFunction } from "express";
import { z } from "zod";
import prisma from "../config/prisma.js";
import { AuthRequest } from "../middlewares/auth.middleware.js";
import { cache } from "../config/cache.js";

const availabilitySchema = z.object({
  blockedDates: z.array(z.string().datetime()).default([]),
  minStay: z.number().int().min(1).default(1),
  maxStay: z.number().int().min(1).nullable().optional(),
});

// PUT /listings/:id/availability
export async function updateAvailability(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const { id } = req.params as { id: string };

    const listing = await prisma.listing.findUnique({ where: { id } });
    if (!listing) return res.status(404).json({ error: "Listing not found" });

    if (listing.userId !== req.userId && req.role !== "ADMIN") {
      return res.status(403).json({ error: "Not authorised" });
    }

    const result = availabilitySchema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({ errors: result.error.message });
    }

    const { blockedDates, minStay, maxStay } = result.data;

    const updated = await prisma.listing.update({
      where: { id },
      data: {
        blockedDates: blockedDates.map((d) => new Date(d)),
        minStay,
        maxStay: maxStay ?? null,
      },
      select: { id: true, blockedDates: true, minStay: true, maxStay: true },
    });

    cache.deleteByPrefix("listings:all:");

    res.json(updated);
  } catch (error) {
    next(error);
  }
}

// GET /listings/:id/availability
export async function getAvailability(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const { id } = req.params as { id: string };

    const listing = await prisma.listing.findUnique({
      where: { id },
      select: { blockedDates: true, minStay: true, maxStay: true },
    });
    if (!listing) return res.status(404).json({ error: "Listing not found" });

    res.json({
      blockedDates: listing.blockedDates.map((d) => d.toISOString()),
      minStay: listing.minStay,
      maxStay: listing.maxStay,
    });
  } catch (error) {
    next(error);
  }
}

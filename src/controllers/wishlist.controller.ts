import { Response, NextFunction } from "express";
import prisma from "../config/prisma.js";
import { AuthRequest } from "../middlewares/auth.middleware.js";

// POST /wishlist
export async function addToWishlist(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const userId = req.userId!;
    const { listingId } = req.body;
    if (!listingId) return res.status(400).json({ error: "listingId required" });

    const item = await prisma.wishlist.create({
      data: { userId, listingId },
    });
    res.status(201).json({ message: "Added to wishlist", item });
  } catch (error: any) {
    if (error.code === "P2002") {
      return res.status(400).json({ error: "Already in wishlist" });
    }
    next(error);
  }
}

// GET /wishlist
export async function getWishlist(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const userId = req.userId!;
    const items = await prisma.wishlist.findMany({
      where: { userId },
      include: {
        listing: {
          include: { Listingphotos: { take: 1 } },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const mapped = items.map((w) => ({
      id: w.id,
      listingId: w.listingId,
      listing: {
        id: w.listing.id,
        title: w.listing.title,
        location: w.listing.location,
        pricePerNight: w.listing.pricePerNight,
        rating: w.listing.rating ?? 0,
        img: w.listing.Listingphotos[0]?.url ?? "",
      },
    }));

    res.json(mapped);
  } catch (error) {
    next(error);
  }
}

// GET /wishlist/ids — just listing IDs the user has saved
export async function getWishlistIds(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const userId = req.userId!;
    const items = await prisma.wishlist.findMany({
      where: { userId },
      select: { listingId: true },
    });
    res.json(items.map((w) => w.listingId));
  } catch (error) {
    next(error);
  }
}

// DELETE /wishlist/:listingId
export async function removeFromWishlist(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const userId = req.userId!;
    const listingId = req.params["listingId"] as string;
    await prisma.wishlist.deleteMany({ where: { userId, listingId } });
    res.json({ message: "Removed from wishlist" });
  } catch (error) {
    next(error);
  }
}

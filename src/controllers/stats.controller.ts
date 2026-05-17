import { Request, Response, NextFunction } from "express";
import prisma from "../config/prisma.js";
import { getCache, setCache } from "../config/cache.js";

const STATS_TTL = 300; // 5 minutes

// GET /listings/stats
export async function getListingStats(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const cacheKey = "listings:stats";
    const cached = getCache(cacheKey);
    if (cached) return res.json(cached);

    const [totalListings, avgPriceResult, byLocation, byType] =
      await Promise.all([
        prisma.listing.count(),

        prisma.listing.aggregate({
          _avg: { pricePerNight: true },
        }),

        prisma.listing.groupBy({
          by: ["location"],
          _count: { location: true },
          orderBy: { _count: { location: "desc" } },
          take: 10,
        }),

        prisma.listing.groupBy({
          by: ["type"],
          _count: { type: true },
        }),
      ]);

    const stats = {
      totalListings,
      averagePrice: avgPriceResult._avg.pricePerNight ?? 0,
      byLocation,
      byType,
    };

    setCache(cacheKey, stats, STATS_TTL);
    res.json(stats);
  } catch (error) {
    next(error);
  }
}

// GET /users/stats
export async function getUserStats(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const cacheKey = "users:stats";
    const cached = getCache(cacheKey);
    if (cached) return res.json(cached);

    const [totalUsers, byRole] = await Promise.all([
      prisma.user.count(),
      prisma.user.groupBy({
        by: ["role"],
        _count: { role: true },
      }),
    ]);

    const stats = { totalUsers, byRole };

    setCache(cacheKey, stats, STATS_TTL);
    res.json(stats);
  } catch (error) {
    next(error);
  }
}

import { Request, Response, NextFunction } from "express";
import prisma from "../config/prisma.js";
import { logAudit } from "../utils/audit.js";
import { AuthRequest } from "../middlewares/auth.middleware.js";

const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

// GET /admin/stats
export async function getAdminStats(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const startOfYear = new Date(now.getFullYear(), 0, 1);

    const [
      totalUsers,
      totalListings,
      totalBookings,
      revenueAgg,
      lastMonthRevenueAgg,
      thisMonthRevenueAgg,
      bookingsThisYear,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.listing.count(),
      prisma.booking.count(),
      prisma.booking.aggregate({ _sum: { total: true } }),
      prisma.booking.aggregate({
        _sum: { total: true },
        where: { createdAt: { gte: startOfLastMonth, lt: startOfMonth } },
      }),
      prisma.booking.aggregate({
        _sum: { total: true },
        where: { createdAt: { gte: startOfMonth } },
      }),
      prisma.booking.findMany({
        where: { createdAt: { gte: startOfYear } },
        select: { createdAt: true },
      }),
    ]);

    const totalRevenue = revenueAgg._sum.total ?? 0;
    const lastMonthRevenue = lastMonthRevenueAgg._sum.total ?? 0;
    const thisMonthRevenue = thisMonthRevenueAgg._sum.total ?? 0;

    let deltaRevenue: number | undefined;
    if (lastMonthRevenue > 0) {
      deltaRevenue = Math.round(((thisMonthRevenue - lastMonthRevenue) / lastMonthRevenue) * 100 * 10) / 10;
    }

    const monthlyCounts = Array(12).fill(0);
    for (const b of bookingsThisYear) {
      monthlyCounts[new Date(b.createdAt).getMonth()]++;
    }
    const monthlyBookings = MONTHS.map((month, i) => ({ month, bookings: monthlyCounts[i] }));

    res.json({ totalUsers, totalListings, totalBookings, totalRevenue, deltaRevenue, monthlyBookings });
  } catch (error) {
    next(error);
  }
}

// GET /admin/bookings
export async function getAdminBookings(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const { status, from, to, page = "1", pageSize = "10" } = req.query as Record<string, string>;
    const pageNum  = parseInt(page) || 1;
    const pageSizeNum = parseInt(pageSize) || 10;
    const skip = (pageNum - 1) * pageSizeNum;

    const where: Record<string, unknown> = {};
    if (status && status !== "all") where["status"] = status;
    if (from || to) {
      where["createdAt"] = {
        ...(from ? { gte: new Date(from) } : {}),
        ...(to   ? { lte: new Date(to)   } : {}),
      };
    }

    const [rawBookings, total] = await Promise.all([
      prisma.booking.findMany({
        where,
        skip,
        take: pageSizeNum,
        include: {
          user:    { select: { id: true, name: true, email: true } },
          listing: { select: { title: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.booking.count({ where }),
    ]);

    const bookings = rawBookings.map((b) => ({
      id:           b.id,
      userId:       b.userId,
      guestName:    b.user.name,
      guestEmail:   b.user.email,
      listingTitle: b.listing.title,
      checkIn:      b.checkIn.toISOString(),
      checkOut:     b.checkOut.toISOString(),
      totalPrice:   b.total,
      status:       b.status.toLowerCase(),
      createdAt:    b.createdAt.toISOString(),
    }));

    res.json({ bookings, total, page: pageNum, pageSize: pageSizeNum });
  } catch (error) {
    next(error);
  }
}

// POST /admin/bookings/:id/cancel
export async function cancelBooking(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const { id } = req.params as { id: string };
    const booking = await prisma.booking.findUnique({
      where: { id },
      include: { listing: { select: { title: true } }, user: { select: { name: true } } },
    });
    if (!booking) return res.status(404).json({ error: "Booking not found" });
    if (booking.status === "cancelled" || booking.status === "rejected") {
      return res.status(400).json({ error: "Booking is already cancelled or rejected" });
    }
    await prisma.booking.update({ where: { id }, data: { status: "cancelled" } });
    await logAudit(req.userId!, "BOOKING_CANCELLED", id, "booking", {
      guestName: booking.user.name,
      listingTitle: booking.listing.title,
    });
    res.json({ message: "Booking cancelled" });
  } catch (error) {
    next(error);
  }
}

// GET /admin/reviews
export async function getAdminReviews(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const { page = "1", pageSize = "10" } = req.query as Record<string, string>;
    const pageNum     = parseInt(page)     || 1;
    const pageSizeNum = parseInt(pageSize) || 10;
    const skip = (pageNum - 1) * pageSizeNum;

    const [rawReviews, total] = await Promise.all([
      prisma.review.findMany({
        skip,
        take: pageSizeNum,
        include: {
          user:    { select: { id: true, name: true, email: true } },
          listing: { select: { id: true, title: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.review.count(),
    ]);

    const reviews = rawReviews.map((r) => ({
      id:           r.id,
      rating:       r.rating,
      comment:      r.comment,
      guestName:    r.user.name,
      guestEmail:   r.user.email,
      listingTitle: r.listing.title,
      listingId:    r.listing.id,
      createdAt:    r.createdAt.toISOString(),
    }));

    res.json({ reviews, total, page: pageNum, pageSize: pageSizeNum });
  } catch (error) {
    next(error);
  }
}

// DELETE /admin/reviews/:id
export async function deleteReview(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const { id } = req.params as { id: string };
    const review = await prisma.review.findUnique({
      where: { id },
      include: {
        user:    { select: { name: true } },
        listing: { select: { title: true } },
      },
    });
    if (!review) return res.status(404).json({ error: "Review not found" });
    await prisma.review.delete({ where: { id } });
    await logAudit(req.userId!, "REVIEW_DELETED", id, "review", {
      guestName:    review.user.name,
      listingTitle: review.listing.title,
      rating:       review.rating,
    });
    res.json({ message: "Review deleted" });
  } catch (error) {
    next(error);
  }
}

// POST /admin/users/:id/ban
export async function banUser(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const { id } = req.params as { id: string };
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) return res.status(404).json({ error: "User not found" });

    await prisma.user.update({ where: { id }, data: { role: "banned" } });
    await logAudit(req.userId!, "USER_BANNED", id, "user", { userName: user.name, email: user.email });
    res.json({ message: "User banned successfully" });
  } catch (error) {
    next(error);
  }
}

// PATCH /admin/users/:id/role
export async function changeUserRole(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const { id } = req.params as { id: string };
    const { role } = req.body as { role: string };

    const validRoles = ["GUEST", "HOST", "MODERATOR", "ADMIN"];
    if (!validRoles.includes(role?.toUpperCase())) {
      return res.status(400).json({ error: `Invalid role. Must be one of: ${validRoles.join(", ")}` });
    }

    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) return res.status(404).json({ error: "User not found" });

    const prevRole = user.role;
    await prisma.user.update({ where: { id }, data: { role: role.toUpperCase() } });
    await logAudit(req.userId!, "USER_ROLE_CHANGED", id, "user", {
      userName: user.name,
      from: prevRole,
      to: role.toUpperCase(),
    });
    res.json({ message: "Role updated", role: role.toUpperCase() });
  } catch (error) {
    next(error);
  }
}

// GET /admin/users
export async function getAdminUsers(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const { page = "1", pageSize = "20", search } = req.query as Record<string, string>;
    const pageNum     = parseInt(page)     || 1;
    const pageSizeNum = parseInt(pageSize) || 20;
    const skip = (pageNum - 1) * pageSizeNum;

    const where = search
      ? {
          OR: [
            { name:  { contains: search, mode: "insensitive" as const } },
            { email: { contains: search, mode: "insensitive" as const } },
          ],
        }
      : {};

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        skip,
        take: pageSizeNum,
        select: { id: true, name: true, email: true, role: true, superhost: true, createdAt: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.user.count({ where }),
    ]);

    res.json({ users, total, page: pageNum, pageSize: pageSizeNum });
  } catch (error) {
    next(error);
  }
}

// GET /admin/listings
export async function getAdminListings(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const { page = "1", pageSize = "20", search } = req.query as Record<string, string>;
    const pageNum     = parseInt(page)     || 1;
    const pageSizeNum = parseInt(pageSize) || 20;
    const skip = (pageNum - 1) * pageSizeNum;

    const where = search
      ? {
          OR: [
            { title:    { contains: search, mode: "insensitive" as const } },
            { location: { contains: search, mode: "insensitive" as const } },
          ],
        }
      : {};

    const [rawListings, total] = await Promise.all([
      prisma.listing.findMany({
        where,
        skip,
        take: pageSizeNum,
        include: {
          user:          { select: { name: true, email: true } },
          Listingphotos: { take: 1 },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.listing.count({ where }),
    ]);

    const listings = rawListings.map((l) => ({
      id:          l.id,
      title:       l.title,
      location:    l.location,
      price:       l.pricePerNight,
      category:    l.type.toLowerCase(),
      img:         l.Listingphotos[0]?.url ?? '',
      hostName:    l.user.name,
      hostEmail:   l.user.email,
      submittedAt: l.createdAt.toISOString(),
    }));

    res.json({ listings, total, page: pageNum, pageSize: pageSizeNum });
  } catch (error) {
    next(error);
  }
}

// GET /admin/audit-logs
export async function getAuditLogs(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const { page = "1", pageSize = "20", action } = req.query as Record<string, string>;
    const pageNum     = parseInt(page)     || 1;
    const pageSizeNum = parseInt(pageSize) || 20;
    const skip = (pageNum - 1) * pageSizeNum;

    const where = action ? { action } : {};

    const [logs, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        skip,
        take: pageSizeNum,
        include: { actor: { select: { id: true, name: true, email: true } } },
        orderBy: { createdAt: "desc" },
      }),
      prisma.auditLog.count({ where }),
    ]);

    const entries = logs.map((l) => ({
      id:         l.id,
      action:     l.action,
      targetId:   l.targetId,
      targetType: l.targetType,
      actorId:    l.actorId,
      actorName:  l.actor.name,
      actorEmail: l.actor.email,
      metadata:   l.metadata ? JSON.parse(l.metadata) : null,
      createdAt:  l.createdAt.toISOString(),
    }));

    res.json({ entries, total, page: pageNum, pageSize: pageSizeNum });
  } catch (error) {
    next(error);
  }
}

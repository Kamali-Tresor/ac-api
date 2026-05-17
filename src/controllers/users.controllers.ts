import { Request, Response, NextFunction } from "express";
import bcrypt from "bcrypt";
import prisma from "../config/prisma.js";
import {
  createUserSchema,
  updateUserSchema,
} from "../validators/users.validator.js";
import {
  createProfileSchema,
  updateProfileSchema,
} from "../validators/profile.validator.js";

// GET /users
export async function getAllUsers(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const pageNum = parseInt(req.query["page"] as string) || 1;
    const limitNum = parseInt(req.query["limit"] as string) || 10;
    const skip = (pageNum - 1) * limitNum;

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        skip,
        take: limitNum,
        include: { _count: { select: { listings: true } } },
        orderBy: { createdAt: "desc" },
      }),
      prisma.user.count(),
    ]);

    res.json({
      data: users,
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

// GET /users/:id
export async function getUserById(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = req.params["id"] as string;

    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) return res.status(404).json({ error: "User not found" });

    if (user.role === "HOST") {
      const userWithListings = await prisma.user.findUnique({
        where: { id },
        include: {
          listings: { include: { _count: { select: { bookings: true } } } },
        },
      });
      return res.json(userWithListings);
    }

    const userWithBookings = await prisma.user.findUnique({
      where: { id },
      include: {
        bookings: {
          include: {
            listing: { select: { title: true, location: true } },
          },
        },
      },
    });

    res.json(userWithBookings);
  } catch (error) {
    next(error);
  }
}

// GET /users/:id/listings
export async function getListingsByHost(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const userId = req.params["id"] as string;

    const host = await prisma.user.findUnique({ where: { id: userId } });
    if (!host) return res.status(404).json({ error: "Host not found" });

    const listings = await prisma.listing.findMany({ where: { userId } });
    res.json(listings);
  } catch (error) {
    next(error);
  }
}

// GET /users/:id/bookings
export async function getBookingsByGuest(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const userId = req.params["id"] as string;
    const pageNum = parseInt(req.query["page"] as string) || 1;
    const limitNum = parseInt(req.query["limit"] as string) || 10;
    const skip = (pageNum - 1) * limitNum;

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) return res.status(404).json({ error: "User not found" });

    const [bookings, total] = await Promise.all([
      prisma.booking.findMany({
        where: { userId },
        skip,
        take: limitNum,
        include: { listing: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.booking.count({ where: { userId } }),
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

// POST /users
export async function createUser(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const result = createUserSchema.safeParse(req.body);
    if (!result.success)
      return res.status(400).json({ errors: result.error.message });

    const existingUser = await prisma.user.findUnique({
      where: { email: result.data.email },
    });
    if (existingUser)
      return res.status(409).json({ error: "Email already in use" });

    const { password, ...rest } = result.data;
    const hashedPassword = await bcrypt.hash(password, 10);

    const newUser = await prisma.user.create({
      data: { ...rest, password: hashedPassword },
    });

    const { password: _, ...userWithoutPassword } = newUser;
    res.status(201).json(userWithoutPassword);
  } catch (error) {
    next(error);
  }
}

// PUT /users/:id
export async function updateUser(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = req.params["id"] as string;

    const result = updateUserSchema.safeParse(req.body);
    if (!result.success)
      return res.status(400).json({ errors: result.error.message });

    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: "User not found" });

    const { password: _, ...userData } = result.data;

    const updated = await prisma.user.update({ where: { id }, data: userData });
    const { password: _pw, ...userWithoutPassword } = updated;
    res.json({ ...userWithoutPassword, role: userWithoutPassword.role.toLowerCase() });
  } catch (error) {
    next(error);
  }
}

// DELETE /users/:id
export async function deleteUser(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = req.params["id"] as string;

    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: "User not found" });

    // Block: guest has a pending or confirmed booking
    const activeGuestBooking = await prisma.booking.findFirst({
      where: { userId: id, status: { in: ["pending", "confirmed"] } },
    });
    if (activeGuestBooking) {
      return res.status(409).json({
        error: "Cannot delete user: they have an active or pending booking.",
      });
    }

    // Block: host has a pending or confirmed booking on one of their listings
    const activeHostBooking = await prisma.booking.findFirst({
      where: { listing: { userId: id }, status: { in: ["pending", "confirmed"] } },
    });
    if (activeHostBooking) {
      return res.status(409).json({
        error: "Cannot delete user: one of their listings has an active or pending booking.",
      });
    }

    await prisma.$transaction(async (tx) => {
      // Collect IDs for listings owned by the user
      const ownedListings = await tx.listing.findMany({
        where: { userId: id },
        select: { id: true },
      });
      const listingIds = ownedListings.map((l) => l.id);

      // Collect all booking IDs: user as guest + bookings on their listings
      const [guestBookings, listingBookings] = await Promise.all([
        tx.booking.findMany({ where: { userId: id }, select: { id: true } }),
        listingIds.length > 0
          ? tx.booking.findMany({
              where: { listingId: { in: listingIds } },
              select: { id: true },
            })
          : [],
      ]);
      const allBookingIds = [
        ...new Set([
          ...guestBookings.map((b) => b.id),
          ...listingBookings.map((b) => b.id),
        ]),
      ];

      // 1. Damage claims tied to affected bookings or user roles
      if (allBookingIds.length > 0) {
        await tx.damageClaim.deleteMany({
          where: { bookingId: { in: allBookingIds } },
        });
      }
      await tx.damageClaim.deleteMany({
        where: { OR: [{ hostId: id }, { guestId: id }] },
      });

      // 2. Guest reviews tied to affected bookings or user roles
      if (allBookingIds.length > 0) {
        await tx.guestReview.deleteMany({
          where: { bookingId: { in: allBookingIds } },
        });
      }
      await tx.guestReview.deleteMany({
        where: { OR: [{ hostId: id }, { guestId: id }] },
      });

      // 3. Reviews: written by user + reviews on their listings
      await tx.review.deleteMany({
        where: {
          OR: [
            { userId: id },
            ...(listingIds.length > 0
              ? [{ listingId: { in: listingIds } }]
              : []),
          ],
        },
      });

      // 4. Bookings: as guest + on their listings
      if (allBookingIds.length > 0) {
        await tx.booking.deleteMany({ where: { id: { in: allBookingIds } } });
      }

      // 5. Messages sent by the user (no cascade on Message.senderId)
      await tx.message.deleteMany({ where: { senderId: id } });

      // 6. Conversations where user is guest/host or listing is theirs
      //    (remaining messages inside cascade via schema onDelete: Cascade)
      await tx.conversation.deleteMany({
        where: {
          OR: [
            { guestId: id },
            { hostId: id },
            ...(listingIds.length > 0
              ? [{ listingId: { in: listingIds } }]
              : []),
          ],
        },
      });

      // 7. Listings (ListingPhotos + Wishlists cascade via schema)
      if (listingIds.length > 0) {
        await tx.listing.deleteMany({ where: { id: { in: listingIds } } });
      }

      // 8. Delete the user — Profile, NotificationPreference, AuditLog,
      //    Report, and Wishlist cascade automatically via schema onDelete: Cascade
      await tx.user.delete({ where: { id } });
    });

    res.json({ message: "User deleted successfully" });
  } catch (error) {
    next(error);
  }
}

// GET /users/:id/profile
export async function getProfile(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = req.params["id"] as string;

    const profile = await prisma.profile.findUnique({ where: { userId: id } });
    if (!profile) return res.status(404).json({ error: "Profile not found" });

    res.json(profile);
  } catch (error) {
    next(error);
  }
}

// POST /users/:id/profile
export async function createProfile(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = req.params["id"] as string;

    const result = createProfileSchema.safeParse(req.body);
    if (!result.success)
      return res.status(400).json({ errors: result.error.message });

    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) return res.status(404).json({ error: "User not found" });

    const existingProfile = await prisma.profile.findUnique({
      where: { userId: id },
    });
    if (existingProfile)
      return res.status(409).json({ error: "Profile already exists" });

    const profile = await prisma.profile.create({
      data: { ...result.data, userId: id },
    });

    res.status(201).json(profile);
  } catch (error) {
    next(error);
  }
}

// PUT /users/:id/profile
export async function updateProfile(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = req.params["id"] as string;

    const result = updateProfileSchema.safeParse(req.body);
    if (!result.success)
      return res.status(400).json({ errors: result.error.message });

    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) return res.status(404).json({ error: "User not found" });

    const existingProfile = await prisma.profile.findUnique({
      where: { userId: id },
    });
    if (!existingProfile)
      return res.status(404).json({ error: "Profile not found" });

    const updated = await prisma.profile.update({
      where: { userId: id },
      data: result.data,
    });

    res.json(updated);
  } catch (error) {
    next(error);
  }
}

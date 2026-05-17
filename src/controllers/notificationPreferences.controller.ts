import { Response, NextFunction } from "express";
import { z } from "zod";
import prisma from "../config/prisma.js";
import { AuthRequest } from "../middlewares/auth.middleware.js";

const prefsSchema = z.object({
  emailBookingConfirmed: z.boolean().optional(),
  emailBookingCancelled: z.boolean().optional(),
  emailBookingApproved:  z.boolean().optional(),
  emailNewMessage:       z.boolean().optional(),
  emailReviewReceived:   z.boolean().optional(),
});

// GET /users/me/notification-preferences
export async function getNotificationPreferences(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const userId = req.userId!;
    const prefs = await prisma.notificationPreference.upsert({
      where:  { userId },
      create: { userId },
      update: {},
    });
    res.json(prefs);
  } catch (error) {
    next(error);
  }
}

// PUT /users/me/notification-preferences
export async function updateNotificationPreferences(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const userId = req.userId!;
    const result = prefsSchema.safeParse(req.body);
    if (!result.success)
      return res.status(400).json({ errors: result.error.message });

    const prefs = await prisma.notificationPreference.upsert({
      where:  { userId },
      create: { userId, ...result.data },
      update: result.data,
    });
    res.json(prefs);
  } catch (error) {
    next(error);
  }
}

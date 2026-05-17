import { Response, NextFunction } from "express";
import prisma from "../config/prisma.js";
import { AuthRequest } from "../middlewares/auth.middleware.js";

const LIMIT = 30;

// GET /notifications
export async function getNotifications(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const userId = req.userId!;
    const [data, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: LIMIT,
      }),
      prisma.notification.count({ where: { userId, read: false } }),
    ]);
    res.json({ data, unreadCount });
  } catch (error) {
    next(error);
  }
}

// PATCH /notifications/read-all
export async function markAllRead(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const userId = req.userId!;
    await prisma.notification.updateMany({
      where: { userId, read: false },
      data: { read: true },
    });
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
}

// PATCH /notifications/:id/read
export async function markRead(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const userId = req.userId!;
    const { id } = req.params as { id: string };
    await prisma.notification.updateMany({
      where: { id, userId },
      data: { read: true },
    });
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
}

// DELETE /notifications/:id
export async function deleteNotification(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const userId = req.userId!;
    const { id } = req.params as { id: string };
    await prisma.notification.deleteMany({ where: { id, userId } });
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
}

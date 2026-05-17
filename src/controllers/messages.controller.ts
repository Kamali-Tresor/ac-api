import { Response, NextFunction } from "express";
import prisma from "../config/prisma.js";
import { AuthRequest } from "../middlewares/auth.middleware.js";
import { createNotification } from "../helpers/notify.js";
import { sendEmail } from "../config/email.js";
import { newMessageEmail } from "../templates/emails.js";

const PARTICIPANT_SELECT = {
  id: true,
  name: true,
  avatar: true,
} as const;

// GET /messages/conversations
export async function getConversations(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const userId = req.userId!;

    const conversations = await prisma.conversation.findMany({
      where: { OR: [{ guestId: userId }, { hostId: userId }] },
      include: {
        guest: { select: PARTICIPANT_SELECT },
        host: { select: PARTICIPANT_SELECT },
        listing: { select: { id: true, title: true } },
        messages: {
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
      orderBy: { updatedAt: "desc" },
    });

    res.json(conversations);
  } catch (error) {
    next(error);
  }
}

// POST /messages/conversations — start or retrieve existing conversation
export async function startConversation(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const userId = req.userId!;
    const { listingId } = req.body as { listingId?: string };

    if (!listingId) {
      return res.status(400).json({ error: "listingId is required" });
    }

    const listing = await prisma.listing.findUnique({ where: { id: listingId } });
    if (!listing) return res.status(404).json({ error: "Listing not found" });

    const hostId = listing.userId;
    const guestId = userId;

    if (guestId === hostId) {
      return res.status(400).json({ error: "You cannot message yourself" });
    }

    // Find existing conversation between these two users (any listing)
    let conversation = await prisma.conversation.findFirst({
      where: { guestId, hostId },
      orderBy: { updatedAt: 'desc' },
    });

    if (!conversation) {
      conversation = await prisma.conversation.create({
        data: { guestId, hostId, listingId },
      });
    }

    res.json(conversation);
  } catch (error) {
    next(error);
  }
}

// GET /messages/conversations/:id
export async function getConversation(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const userId = req.userId!;
    const { id } = req.params as { id: string };

    const conversation = await prisma.conversation.findUnique({
      where: { id },
      include: {
        guest: { select: PARTICIPANT_SELECT },
        host: { select: PARTICIPANT_SELECT },
        listing: { select: { id: true, title: true } },
        messages: {
          orderBy: { createdAt: "asc" },
          include: { sender: { select: PARTICIPANT_SELECT } },
        },
      },
    });

    if (!conversation) {
      return res.status(404).json({ error: "Conversation not found" });
    }

    if (conversation.guestId !== userId && conversation.hostId !== userId) {
      return res.status(403).json({ error: "Access denied" });
    }

    res.json(conversation);
  } catch (error) {
    next(error);
  }
}

// POST /messages/conversations/:id/messages
export async function sendMessage(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const userId = req.userId!;
    const { id } = req.params as { id: string };
    const { body } = req.body as { body?: string };

    if (!body?.trim()) {
      return res.status(400).json({ error: "Message body is required" });
    }

    const conversation = await prisma.conversation.findUnique({ where: { id } });
    if (!conversation) {
      return res.status(404).json({ error: "Conversation not found" });
    }

    if (conversation.guestId !== userId && conversation.hostId !== userId) {
      return res.status(403).json({ error: "Access denied" });
    }

    const [message] = await prisma.$transaction([
      prisma.message.create({
        data: { conversationId: id, senderId: userId, body: body.trim() },
        include: { sender: { select: PARTICIPANT_SELECT } },
      }),
      prisma.conversation.update({
        where: { id },
        data: { updatedAt: new Date() },
      }),
    ]);

    // Notify the other participant
    const recipientId =
      conversation.guestId === userId ? conversation.hostId : conversation.guestId;

    createNotification({
      userId: recipientId,
      type: "NEW_MESSAGE",
      title: "New message",
      body: `You have a new message from ${message.sender.name}.`,
      link: `/messages/${id}`,
    });

    try {
      const recipient = await prisma.user.findUnique({ where: { id: recipientId } });
      const prefs = await prisma.notificationPreference.findUnique({
        where: { userId: recipientId },
      });
      if (recipient && prefs?.emailNewMessage !== false) {
        await sendEmail(
          recipient.email,
          `New message from ${message.sender.name}`,
          newMessageEmail(recipient.name, message.sender.name, id),
        );
      }
    } catch (emailError) {
      console.error("[Email Error] Failed to send new message email:", emailError);
    }

    res.status(201).json(message);
  } catch (error) {
    next(error);
  }
}

// PATCH /messages/conversations/:id/read
export async function markAsRead(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const userId = req.userId!;
    const { id } = req.params as { id: string };

    const conversation = await prisma.conversation.findUnique({ where: { id } });
    if (!conversation) {
      return res.status(404).json({ error: "Conversation not found" });
    }

    if (conversation.guestId !== userId && conversation.hostId !== userId) {
      return res.status(403).json({ error: "Access denied" });
    }

    await Promise.all([
      prisma.message.updateMany({
        where: { conversationId: id, senderId: { not: userId }, readAt: null },
        data: { readAt: new Date() },
      }),
      prisma.notification.updateMany({
        where: { userId, type: "NEW_MESSAGE", link: `/messages/${id}`, read: false },
        data: { read: true },
      }),
    ]);

    res.json({ success: true });
  } catch (error) {
    next(error);
  }
}

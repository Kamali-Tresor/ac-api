import prisma from "../config/prisma.js";

export type NotifType =
  | "BOOKING_CONFIRMED"
  | "BOOKING_APPROVED"
  | "BOOKING_REQUEST"
  | "BOOKING_REQUESTED"
  | "BOOKING_REJECTED"
  | "BOOKING_CANCELLED"
  | "NEW_MESSAGE"
  | "NEW_REVIEW";

export async function createNotification(params: {
  userId: string;
  type: NotifType;
  title: string;
  body: string;
  link?: string;
}): Promise<void> {
  try {
    await prisma.notification.create({ data: params });
  } catch (err) {
    console.error("[Notify] Failed to create notification:", err);
  }
}

import prisma from "../config/prisma.js";

export type AuditAction =
  | "LISTING_REMOVED"
  | "LISTING_APPROVED"
  | "LISTING_REJECTED"
  | "BOOKING_CANCELLED"
  | "REVIEW_DELETED"
  | "USER_BANNED"
  | "USER_ROLE_CHANGED";

export async function logAudit(
  actorId: string,
  action: AuditAction,
  targetId: string,
  targetType: string,
  metadata?: Record<string, unknown>,
): Promise<void> {
  await prisma.auditLog.create({
    data: {
      action,
      targetId,
      targetType,
      actorId,
      metadata: metadata ? JSON.stringify(metadata) : null,
    },
  });
}

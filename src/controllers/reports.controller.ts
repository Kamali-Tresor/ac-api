import { Response, NextFunction } from "express";
import prisma from "../config/prisma.js";
import { AuthRequest } from "../middlewares/auth.middleware.js";

const VALID_TYPES = ["listing", "user", "review"];
const VALID_REASONS = [
  "INAPPROPRIATE_CONTENT",
  "SPAM",
  "FRAUD",
  "HARASSMENT",
  "VIOLENCE",
  "OTHER",
];

// POST /api/reports
export async function submitReport(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const { targetId, targetType, reason, details } = req.body as {
      targetId: string;
      targetType: string;
      reason: string;
      details?: string;
    };

    if (!targetId || !targetType || !reason) {
      return res.status(400).json({ error: "targetId, targetType, and reason are required" });
    }
    if (!VALID_TYPES.includes(targetType)) {
      return res.status(400).json({ error: `targetType must be one of: ${VALID_TYPES.join(", ")}` });
    }
    if (!VALID_REASONS.includes(reason)) {
      return res.status(400).json({ error: `reason must be one of: ${VALID_REASONS.join(", ")}` });
    }

    const existing = await prisma.report.findFirst({
      where: { reporterId: req.userId!, targetId, status: "pending" },
    });
    if (existing) {
      return res.status(409).json({ error: "You already have a pending report for this item" });
    }

    const report = await prisma.report.create({
      data: { reporterId: req.userId!, targetId, targetType, reason, details },
    });

    res.status(201).json(report);
  } catch (error) {
    next(error);
  }
}

// GET /api/admin/reports
export async function getAdminReports(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const { page = "1", pageSize = "20", status } = req.query as Record<string, string>;
    const pageNum     = parseInt(page)     || 1;
    const pageSizeNum = parseInt(pageSize) || 20;
    const skip = (pageNum - 1) * pageSizeNum;

    const where = status ? { status } : {};

    const [raw, total] = await Promise.all([
      prisma.report.findMany({
        where,
        skip,
        take: pageSizeNum,
        include: { reporter: { select: { id: true, name: true, email: true } } },
        orderBy: { createdAt: "desc" },
      }),
      prisma.report.count({ where }),
    ]);

    const reports = raw.map((r) => ({
      id:           r.id,
      targetId:     r.targetId,
      targetType:   r.targetType,
      reason:       r.reason,
      details:      r.details,
      status:       r.status,
      reporterId:   r.reporterId,
      reporterName: r.reporter.name,
      reporterEmail:r.reporter.email,
      createdAt:    r.createdAt.toISOString(),
    }));

    res.json({ reports, total, page: pageNum, pageSize: pageSizeNum });
  } catch (error) {
    next(error);
  }
}

// PATCH /api/admin/reports/:id/resolve
export async function resolveReport(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const { id } = req.params as { id: string };
    const report = await prisma.report.findUnique({ where: { id } });
    if (!report) return res.status(404).json({ error: "Report not found" });
    await prisma.report.update({ where: { id }, data: { status: "resolved" } });
    res.json({ message: "Report resolved" });
  } catch (error) {
    next(error);
  }
}

// PATCH /api/admin/reports/:id/dismiss
export async function dismissReport(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const { id } = req.params as { id: string };
    const report = await prisma.report.findUnique({ where: { id } });
    if (!report) return res.status(404).json({ error: "Report not found" });
    await prisma.report.update({ where: { id }, data: { status: "dismissed" } });
    res.json({ message: "Report dismissed" });
  } catch (error) {
    next(error);
  }
}

import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET as string;

export interface AuthRequest extends Request {
  userId?: string;
  role?: string;
}

// 401 = not authenticated (who are you?)
// 403 = authenticated but not permitted (I know who you are, but you can't do this)

export function authenticate(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  const authHeader = req.headers["authorization"];

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res
      .status(401)
      .json({ error: "Missing or invalid authorization header" });
  }

  const token = authHeader.split(" ")[1];

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as {
      userId: string;
      role: string;
    };
    req.userId = decoded.userId;
    req.role = decoded.role?.toUpperCase(); // normalize: "guest" → "GUEST"
    next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
}

// HOST or ADMIN can create/manage listings
export function requireHost(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  if (req.role === "HOST" || req.role === "ADMIN") return next();
  return res.status(403).json({ error: "Host access required" });
}

// GUEST or ADMIN can create bookings
export function requireGuest(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  if (req.role === "GUEST" || req.role === "ADMIN") return next();
  return res.status(403).json({ error: "Guest access required" });
}

// ADMIN only
export function requireAdmin(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  if (req.role === "ADMIN") return next();
  return res.status(403).json({ error: "Admin access required" });
}

// ADMIN or MODERATOR
export function requireModerator(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  if (req.role === "ADMIN" || req.role === "MODERATOR") return next();
  return res.status(403).json({ error: "Moderator access required" });
}

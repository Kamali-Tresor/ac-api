import { rateLimit } from "express-rate-limit";
import { Request, Response, NextFunction } from "express";

export const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  message: { error: "Too many requests, please try again after 15 minutes" },
  standardHeaders: "draft-8",
  legacyHeaders: false,
});

export const strictLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  message: {
    error: "Too many requests, please slow down and try again after 15 minutes",
  },
  standardHeaders: "draft-8",
  legacyHeaders: false,
});

// Applies strictLimiter only to POST requests — no wildcard route needed
export function applyStrictToPost(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  if (req.method === "POST") return strictLimiter(req, res, next);
  next();
}

// Auth-specific limiters
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: {
    error: "Too many login attempts, please try again after 15 minutes",
  },
  standardHeaders: "draft-8",
  legacyHeaders: false,
});

export const forgotPasswordLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  message: {
    error: "Too many password reset requests, please try again after an hour",
  },
  standardHeaders: "draft-8",
  legacyHeaders: false,
});

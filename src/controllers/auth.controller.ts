import { Request, Response, NextFunction } from "express";
import bcrypt from "bcrypt";
import jwt, { SignOptions } from "jsonwebtoken";
import crypto from "crypto";
import prisma from "../config/prisma.js";
import { registerSchema, loginSchema } from "../validators/auth.validator.js";
import { AuthRequest } from "../middlewares/auth.middleware.js";
import { welcomeEmail, passwordResetEmail } from "../templates/emails.js";
import { sendEmail } from "../config/email.js";

const JWT_SECRET = process.env.JWT_SECRET as string;
const JWT_EXPIRES_IN = (process.env.JWT_EXPIRES_IN ??
  "7d") as SignOptions["expiresIn"];

// POST /auth/register
export async function register(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const result = registerSchema.safeParse(req.body);
    if (!result.success)
      return res.status(400).json({ errors: result.error.message });

    const { name, email, username, password, role, phone } = result.data;

    const existingUser = await prisma.user.findFirst({
      where: { OR: [{ email }, { username }] },
    });
    if (existingUser) {
      return res.status(409).json({ error: "Email or username already taken" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
      data: {
        name,
        email,
        username,
        password: hashedPassword,
        role: role ?? "GUEST",
        phone,
      },
    });

    // Email failure must never block registration
    try {
      await sendEmail(
        user.email,
        "Welcome to Airbnb!",
        welcomeEmail(user.name, user.role),
      );
    } catch (emailError) {
      console.error("[Email Error] Failed to send welcome email:", emailError);
    }

    // Return token + user (same shape as login) so the frontend can
    // authenticate immediately without a second round-trip
    const token = jwt.sign({ userId: user.id, role: user.role }, JWT_SECRET, {
      expiresIn: JWT_EXPIRES_IN,
    });

    const { password: _, ...userWithoutPassword } = user;
    res.status(201).json({
      token,
      user: { ...userWithoutPassword, role: userWithoutPassword.role.toLowerCase() },
    });
  } catch (error) {
    next(error);
  }
}

// POST /auth/login
export async function login(req: Request, res: Response, next: NextFunction) {
  try {
    const result = loginSchema.safeParse(req.body);
    if (!result.success)
      return res.status(400).json({ errors: result.error.message });

    const { email, password } = result.data;

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) return res.status(401).json({ error: "Invalid credentials" });

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid)
      return res.status(401).json({ error: "Invalid credentials" });

    const token = jwt.sign({ userId: user.id, role: user.role }, JWT_SECRET, {
      expiresIn: JWT_EXPIRES_IN,
    });

    const { password: _, ...userWithoutPassword } = user;
    res.json({ token, user: { ...userWithoutPassword, role: userWithoutPassword.role.toLowerCase() } });
  } catch (error) {
    next(error);
  }
}

// GET /auth/me
export async function getMe(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.userId } });
    if (!user) return res.status(404).json({ error: "User not found" });

    let userWithDetails;

    if (user.role === "HOST") {
      userWithDetails = await prisma.user.findUnique({
        where: { id: req.userId },
        include: {
          listings: { include: { _count: { select: { bookings: true } } } },
        },
      });
    } else {
      userWithDetails = await prisma.user.findUnique({
        where: { id: req.userId },
        include: {
          bookings: { include: { listing: true } },
        },
      });
    }

    const { password: _, ...userWithoutPassword } = userWithDetails!;
    res.json({
      ...userWithoutPassword,
      role: userWithoutPassword.role.toLowerCase(),
    });
  } catch (error) {
    next(error);
  }
}

// POST /auth/change-password
export async function changePassword(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res
        .status(400)
        .json({ error: "currentPassword and newPassword are required" });
    }

    if (newPassword.length < 8) {
      return res
        .status(400)
        .json({ error: "New password must be at least 8 characters" });
    }

    const user = await prisma.user.findUnique({ where: { id: req.userId } });
    if (!user) return res.status(404).json({ error: "User not found" });

    const isPasswordValid = await bcrypt.compare(
      currentPassword,
      user.password,
    );
    if (!isPasswordValid)
      return res.status(401).json({ error: "Current password is incorrect" });

    const hashedPassword = await bcrypt.hash(newPassword, 10);

    await prisma.user.update({
      where: { id: req.userId },
      data: { password: hashedPassword },
    });

    res.json({ message: "Password updated successfully" });
  } catch (error) {
    next(error);
  }
}

// POST /auth/forgot-password
export async function forgotPassword(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const { email } = req.body;

    const genericResponse = {
      message: "If that email is registered, a reset link has been sent",
    };

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) return res.status(200).json(genericResponse);

    const rawToken = crypto.randomBytes(32).toString("hex");
    const hashedToken = crypto
      .createHash("sha256")
      .update(rawToken)
      .digest("hex");
    const resetTokenExpiry = new Date(Date.now() + 60 * 60 * 1000);

    await prisma.user.update({
      where: { id: user.id },
      data: { resetToken: hashedToken, resetTokenExpiry },
    });

    const resetLink = `${process.env["FRONTEND_URL"] || "http://localhost:5173"}/auth/reset-password/${rawToken}`;

    // Email failure must never block the 200 response
    try {
      await sendEmail(
        user.email,
        "Reset your Airbnb password",
        passwordResetEmail(user.name, resetLink),
      );
    } catch (emailError) {
      console.error(
        "[Email Error] Failed to send password reset email:",
        emailError,
      );
    }

    res.status(200).json(genericResponse);
  } catch (error) {
    next(error);
  }
}

// POST /auth/become-host
export async function becomeHost(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) {
  try {
    const userId = req.userId!;
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) return res.status(404).json({ error: "User not found" });
    if (user.role !== "GUEST") {
      return res.status(400).json({ error: "User is already a host or admin" });
    }

    // Block if the guest has bookings still awaiting host approval
    const pendingBooking = await prisma.booking.findFirst({
      where: { userId, status: "pending" },
    });
    if (pendingBooking) {
      return res.status(400).json({
        error:
          "You have booking requests pending host approval. Please wait for them to be resolved before switching to host.",
      });
    }

    // Remove reviews the user wrote as a guest and recalculate affected listing ratings
    const guestReviews = await prisma.review.findMany({
      where: { userId },
      select: { listingId: true },
    });
    const affectedListingIds = [...new Set(guestReviews.map((r) => r.listingId))];

    await prisma.review.deleteMany({ where: { userId } });

    if (affectedListingIds.length > 0) {
      await Promise.all(
        affectedListingIds.map(async (listingId) => {
          const agg = await prisma.review.aggregate({
            where: { listingId },
            _avg: { rating: true },
          });
          await prisma.listing.update({
            where: { id: listingId },
            data: { rating: agg._avg.rating },
          });
        }),
      );
    }

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: { role: "HOST" },
    });

    const token = jwt.sign({ userId: updatedUser.id, role: updatedUser.role }, JWT_SECRET, {
      expiresIn: JWT_EXPIRES_IN,
    });

    const { password: _, ...userWithoutPassword } = updatedUser;
    res.json({
      token,
      user: { ...userWithoutPassword, role: userWithoutPassword.role.toLowerCase() },
    });
  } catch (error) {
    next(error);
  }
}

// POST /auth/reset-password/:token
export async function resetPassword(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const rawToken = req.params["token"] as string;
    const { newPassword } = req.body;

    if (!newPassword || newPassword.length < 8) {
      return res
        .status(400)
        .json({ error: "Password must be at least 8 characters" });
    }

    const hashedToken = crypto
      .createHash("sha256")
      .update(rawToken)
      .digest("hex");

    const user = await prisma.user.findFirst({
      where: {
        resetToken: hashedToken,
        resetTokenExpiry: { gt: new Date() },
      },
    });

    if (!user)
      return res.status(400).json({ error: "Invalid or expired reset token" });

    const hashedPassword = await bcrypt.hash(newPassword, 10);

    await prisma.user.update({
      where: { id: user.id },
      data: {
        password: hashedPassword,
        resetToken: null,
        resetTokenExpiry: null,
      },
    });

    res.status(200).json({ message: "Password reset successfully" });
  } catch (error) {
    next(error);
  }
}

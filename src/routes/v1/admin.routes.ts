import { Router } from "express";
import {
  getAdminStats,
  getAdminBookings,
  cancelBooking,
  getAdminReviews,
  deleteReview,
  banUser,
  changeUserRole,
  getAdminUsers,
  getAdminListings,
  getAuditLogs,
} from "../../controllers/admin.controller.js";
import {
  getAdminReports,
  resolveReport,
  dismissReport,
} from "../../controllers/reports.controller.js";
import {
  getAdminDamageClaims,
  approveDamageClaim,
  rejectDamageClaim,
} from "../../controllers/damage-claims.controller.js";
import { authenticate, requireAdmin, requireModerator } from "../../middlewares/auth.middleware.js";

const router = Router();

router.get("/stats",               authenticate, requireAdmin,     getAdminStats);
router.get("/bookings",            authenticate, requireAdmin,     getAdminBookings);
router.post("/bookings/:id/cancel",authenticate, requireAdmin,     cancelBooking);
router.get("/reviews",             authenticate, requireModerator, getAdminReviews);
router.delete("/reviews/:id",      authenticate, requireModerator, deleteReview);
router.get("/users",               authenticate, requireAdmin,     getAdminUsers);
router.get("/listings",            authenticate, requireAdmin,     getAdminListings);
router.post("/users/:id/ban",      authenticate, requireAdmin,     banUser);
router.patch("/users/:id/role",    authenticate, requireAdmin,     changeUserRole);
router.get("/audit-logs",          authenticate, requireAdmin,     getAuditLogs);
router.get("/reports",             authenticate, requireModerator, getAdminReports);
router.patch("/reports/:id/resolve", authenticate, requireModerator, resolveReport);
router.patch("/reports/:id/dismiss", authenticate, requireModerator, dismissReport);
router.get("/damage-claims",                  authenticate, requireModerator, getAdminDamageClaims);
router.patch("/damage-claims/:id/approve",    authenticate, requireModerator, approveDamageClaim);
router.patch("/damage-claims/:id/reject",     authenticate, requireModerator, rejectDamageClaim);

export default router;

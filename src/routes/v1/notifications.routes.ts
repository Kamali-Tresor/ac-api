import { Router } from "express";
import {
  getNotifications,
  markAllRead,
  markRead,
  deleteNotification,
} from "../../controllers/notifications.controller.js";
import { authenticate } from "../../middlewares/auth.middleware.js";

const router = Router();

router.get("/",           authenticate, getNotifications);
router.patch("/read-all", authenticate, markAllRead);      // must be before /:id
router.patch("/:id/read", authenticate, markRead);
router.delete("/:id",     authenticate, deleteNotification);

export default router;

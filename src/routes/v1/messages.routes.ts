import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware.js";
import {
  getConversations,
  startConversation,
  getConversation,
  sendMessage,
  markAsRead,
} from "../../controllers/messages.controller.js";

const router = Router();

router.get("/conversations", authenticate, getConversations);
router.post("/conversations", authenticate, startConversation);
router.get("/conversations/:id", authenticate, getConversation);
router.post("/conversations/:id/messages", authenticate, sendMessage);
router.patch("/conversations/:id/read", authenticate, markAsRead);

export default router;

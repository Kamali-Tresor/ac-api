import { Router } from "express";
import {
  getReviews,
  createReview,
  deleteReview,
  getHostReviews,
  replyToReview,
} from "../../controllers/reviews.controller.js";
import { getGuestReviews } from "../../controllers/guestReviews.controller.js";
import { authenticate, requireHost } from "../../middlewares/auth.middleware.js";

// Listing reviews — mounted at /listings/:id/reviews
export const listingReviewsRouter = Router({ mergeParams: true });
listingReviewsRouter.get("/", getReviews);
listingReviewsRouter.post("/", authenticate, createReview);

// Standalone review actions — mounted at /reviews
export const reviewsRouter = Router();
reviewsRouter.get("/host",        authenticate, requireHost, getHostReviews);
reviewsRouter.patch("/:id/reply", authenticate, requireHost, replyToReview);
reviewsRouter.delete("/:id",      authenticate, deleteReview);

// Guest reviews — mounted at /users/:id/guest-reviews
export const guestReviewsRouter = Router({ mergeParams: true });
guestReviewsRouter.get("/", authenticate, getGuestReviews);

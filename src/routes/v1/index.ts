import { Router } from "express";
import authRouter from "./auth.routes.js";
import usersRouter from "./users.routes.js";
import listingsRouter from "./listings.routes.js";
import bookingsRouter from "./bookings.routes.js";
import { reviewsRouter, listingReviewsRouter, guestReviewsRouter } from "./reviews.routes.js";
import uploadRouter from "./upload.routes.js";
import adminRouter from "./admin.routes.js";
import messagesRouter from "./messages.routes.js";
import reportsRouter from "./reports.routes.js";
import damageClaimsRouter from "./damage-claims.routes.js";
import wishlistRouter from "./wishlist.routes.js";
import aiRouter from "./ai.routes.js";
import notificationsRouter from "./notifications.routes.js";

const v1Router = Router();

v1Router.use("/auth", authRouter);
v1Router.use("/users", usersRouter);
v1Router.use("/users", uploadRouter);
v1Router.use("/listings", listingsRouter);
v1Router.use("/bookings", bookingsRouter);
v1Router.use("/reviews", reviewsRouter);
v1Router.use("/listings/:id/reviews", listingReviewsRouter);
v1Router.use("/users/:id/guest-reviews", guestReviewsRouter);
v1Router.use("/admin", adminRouter);
v1Router.use("/messages", messagesRouter);
v1Router.use("/reports", reportsRouter);
v1Router.use("/damage-claims", damageClaimsRouter);
v1Router.use("/wishlist", wishlistRouter);
v1Router.use("/ai", aiRouter);
v1Router.use("/notifications", notificationsRouter);

export default v1Router;

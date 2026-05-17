import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware.js";
import {
  addToWishlist,
  getWishlist,
  getWishlistIds,
  removeFromWishlist,
} from "../../controllers/wishlist.controller.js";

const router = Router();

router.post("/",              authenticate, addToWishlist);
router.get("/",               authenticate, getWishlist);
router.get("/ids",            authenticate, getWishlistIds);
router.delete("/:listingId",  authenticate, removeFromWishlist);

export default router;

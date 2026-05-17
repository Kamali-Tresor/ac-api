import { Router } from "express";
import {
  uploadAvatar,
  deleteAvatar,
  uploadListingPhotos,
  deleteListingPhoto,
} from "../../controllers/upload.controller.js";
import { authenticate } from "../../middlewares/auth.middleware.js";
import upload from "../../config/multer.js";

const router = Router({ mergeParams: true });

// Avatar
router.post("/:id/avatar", authenticate, upload.single("avatar"), uploadAvatar);
router.delete("/:id/avatar", authenticate, deleteAvatar);

// Listing photos
// Listing photos
router.post(
  "/listings/:id/photos",
  authenticate,
  upload.array("photos", 5),
  uploadListingPhotos,
);
router.delete(
  "/listings/:id/photos/:photoId",
  authenticate,
  deleteListingPhoto,
);

export default router;

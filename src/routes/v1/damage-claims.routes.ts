import { Router } from "express";
import { submitDamageClaim } from "../../controllers/damage-claims.controller.js";
import { authenticate } from "../../middlewares/auth.middleware.js";

const router = Router();

router.post("/", authenticate, submitDamageClaim);

export default router;

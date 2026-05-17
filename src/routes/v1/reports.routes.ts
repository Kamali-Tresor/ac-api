import { Router } from "express";
import { submitReport } from "../../controllers/reports.controller.js";
import { authenticate } from "../../middlewares/auth.middleware.js";

const router = Router();

router.post("/", authenticate, submitReport);

export default router;

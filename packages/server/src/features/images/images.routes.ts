import { Router } from "express";
import { rateLimit } from "../../core/middleware/rateLimit.js";
import { ImagesController } from "./images.controller.js";

const router = Router();

// sharp + remote download are expensive: cap per IP
router.get("/", rateLimit(300, 60 * 1000), ImagesController.proxyImage);

export default router;

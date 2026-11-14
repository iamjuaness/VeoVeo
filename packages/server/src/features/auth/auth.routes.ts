import { Router } from "express";
import { register, login, refresh, logout } from "./auth.controller.js";
import { rateLimit } from "../../core/middleware/rateLimit.js";
import { authMiddleware } from "../../core/middleware/authMiddleware.js";
import { validate } from "../../core/middleware/validate.js";
import { registerSchema, loginSchema } from "../users/user.schemas.js";

const router = Router();
const authLimiter = rateLimit(20, 15 * 60 * 1000);

router.post("/register", authLimiter, validate(registerSchema), register);
router.post("/login", authLimiter, validate(loginSchema), login);
router.post("/refresh", authLimiter, refresh);
router.post("/logout", authMiddleware, logout);

export default router;

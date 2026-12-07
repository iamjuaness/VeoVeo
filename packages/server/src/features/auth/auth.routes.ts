import { Router } from "express";
import { register, login, refresh, logout, changePassword } from "./auth.controller.js";
import { authMiddleware } from "../../core/middleware/authMiddleware.js";
import { rateLimit } from "../../core/middleware/rateLimit.js";
import { validate } from "../../core/middleware/validate.js";
import { registerSchema, loginSchema, changePasswordSchema } from "../users/user.schemas.js";

const router = Router();
const authLimiter = rateLimit(20, 15 * 60 * 1000);

router.post("/register", authLimiter, validate(registerSchema), register);
router.post("/login", authLimiter, validate(loginSchema), login);
router.post("/refresh", authLimiter, refresh);
router.post("/logout", authLimiter, logout);
router.post("/change-password", authLimiter, authMiddleware, validate(changePasswordSchema), changePassword);

export default router;

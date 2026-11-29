import express from "express";
import rateLimit from "express-rate-limit";

import { register, login } from "../controllers/authController.js";

const router = express.Router();

// Slow down password guessing
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many login attempts. Please try again in 15 minutes." }
});

// Slow down fake account creation
const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many registrations from this connection. Please try again later." }
});

router.post("/register", registerLimiter, register);
router.post("/login", loginLimiter, login);

export default router;

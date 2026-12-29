import express from "express";
import rateLimit from "express-rate-limit";

import { register, login, requestPhoneOtp, verifyPhoneOtp, phoneOtpStatus, forgotPassword, setOwnerRecoveryPhone } from "../controllers/authController.js";
import bcrypt from "bcryptjs";
import User from "../models/User.js";
import customerAuth from "../middleware/customerAuth.js";
import jwt from "jsonwebtoken";
import ownerAuth from "../middleware/ownerAuth.js";

const router = express.Router();

router.get("/me", customerAuth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("name email phone address fatherName accountType createdAt").lean();
    if (!user) return res.status(404).json({ message: "Customer account not found" });
    res.json(user);
  } catch {
    res.status(500).json({ message: "Unable to load your profile" });
  }
});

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
const passwordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many password changes. Please try again later." }
});

router.post("/register", registerLimiter, register);
router.get("/phone-otp/status", phoneOtpStatus);
router.post("/phone-otp", registerLimiter, requestPhoneOtp);
router.post("/phone-otp/verify", registerLimiter, verifyPhoneOtp);
router.post("/login", loginLimiter, login);
router.post("/forgot-password", passwordLimiter, forgotPassword);
router.get("/owner/recovery-phone", ownerAuth, async (req, res) => {
  const user = await User.findById(req.user.id).select("phone").lean();
  const phone = String(user?.phone || "");
  res.json({ configured: Boolean(phone), maskedPhone: phone ? `••••${phone.slice(-4)}` : "" });
});
router.post("/owner/recovery-phone", passwordLimiter, ownerAuth, setOwnerRecoveryPhone);
router.post("/change-password", passwordLimiter, customerAuth, async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (typeof newPassword !== "string" || newPassword.length < 8) return res.status(400).json({ message: "New password must be at least 8 characters" });
  const user = await User.findById(req.user.id);
  if (!user || !user.password || !await bcrypt.compare(String(currentPassword || ""), user.password)) return res.status(400).json({ message: "Current password is incorrect" });
  user.password = await bcrypt.hash(newPassword, 10);
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  await user.save();
  const token = jwt.sign({ id: user._id, role: user.role, ver: user.tokenVersion }, process.env.JWT_SECRET, { expiresIn: "1d" });
  res.json({ message: "Password changed", token });
});
router.post("/owner/change-password", passwordLimiter, ownerAuth, async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (typeof newPassword !== "string" || newPassword.length < 12) return res.status(400).json({ message: "New password must be at least 12 characters" });
  const user = await User.findById(req.user.id);
  if (!user?.password || !await bcrypt.compare(String(currentPassword || ""), user.password)) return res.status(400).json({ message: "Current password is incorrect" });
  user.password = await bcrypt.hash(newPassword, 12);
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  await user.save();
  const token = jwt.sign({ id: user._id, role: user.role, ver: user.tokenVersion }, process.env.JWT_SECRET, { expiresIn: "1d" });
  res.json({ message: "Password changed", token });
});
router.post("/logout", async (req, res) => {
  try {
    const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    await User.updateOne({ _id: decoded.id }, { $inc: { tokenVersion: 1 } });
    res.json({ message: "Logged out" });
  } catch { res.status(401).json({ message: "Session is already invalid" }); }
});

export default router;

import User from "../models/User.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import PhoneOtp from "../models/PhoneOtp.js";
import { randomInt } from "crypto";
import { canonicalPhone } from "../utils/phone.js";

const sendPhoneOtp = async (phone) => {
  const { TWILIO_API_KEY_SID, TWILIO_API_KEY_SECRET, TWILIO_VERIFY_SERVICE_SID } = process.env;
  if (!TWILIO_API_KEY_SID || !TWILIO_API_KEY_SECRET || !TWILIO_VERIFY_SERVICE_SID) throw new Error("Phone verification is not configured");
  const endpoint = `https://verify.twilio.com/v2/Services/${TWILIO_VERIFY_SERVICE_SID}/Verifications`;
  const body = new URLSearchParams({ To: phone, Channel: "sms" });
  const response = await fetch(endpoint, { method: "POST", headers: { Authorization: `Basic ${Buffer.from(`${TWILIO_API_KEY_SID}:${TWILIO_API_KEY_SECRET}`).toString("base64")}`, "Content-Type": "application/x-www-form-urlencoded" }, body });
  if (!response.ok) throw new Error("Unable to send verification code");
};

export const phoneOtpStatus = (_req, res) => {
  const available = Boolean(process.env.TWILIO_API_KEY_SID && process.env.TWILIO_API_KEY_SECRET && process.env.TWILIO_VERIFY_SERVICE_SID);
  res.json({ available });
};

export const requestPhoneOtp = async (req, res) => {
  const phone = canonicalPhone(req.body.phone);
  if (!phone) return res.status(400).json({ message: "Enter a valid phone number" });
  try {
    await sendPhoneOtp(phone);
    await PhoneOtp.deleteMany({ phone });
    await PhoneOtp.create({ phone });
    res.json({ message: "Verification code sent" });
  } catch (error) {
    console.error("PHONE OTP SEND ERROR:", error.message);
    res.status(503).json({ message: "Phone verification is temporarily unavailable" });
  }
};

export const verifyPhoneOtp = async (req, res) => {
  const phone = canonicalPhone(req.body.phone);
  const code = String(req.body.code || "").trim();
  if (!phone || !/^\d{4,10}$/.test(code)) return res.status(400).json({ message: "Enter the phone number and code" });
  try {
    const { TWILIO_API_KEY_SID, TWILIO_API_KEY_SECRET, TWILIO_VERIFY_SERVICE_SID } = process.env;
    if (!TWILIO_API_KEY_SID || !TWILIO_API_KEY_SECRET || !TWILIO_VERIFY_SERVICE_SID) return res.status(503).json({ message: "Phone verification is temporarily unavailable" });
    const endpoint = `https://verify.twilio.com/v2/Services/${TWILIO_VERIFY_SERVICE_SID}/VerificationCheck`;
    const body = new URLSearchParams({ To: phone, Code: code });
    const response = await fetch(endpoint, { method: "POST", headers: { Authorization: `Basic ${Buffer.from(`${TWILIO_API_KEY_SID}:${TWILIO_API_KEY_SECRET}`).toString("base64")}`, "Content-Type": "application/x-www-form-urlencoded" }, body });
    const result = await response.json();
    if (!response.ok || result.status !== "approved") return res.status(400).json({ message: "The verification code is invalid or expired" });
    const challenge = randomInt(0, 2 ** 48).toString(36) + randomInt(0, 2 ** 48).toString(36);
    await PhoneOtp.deleteMany({ phone });
    await PhoneOtp.create({ phone, verified: true, challenge });
    res.json({ message: "Phone verified", verificationToken: challenge });
  } catch { res.status(503).json({ message: "Unable to verify phone right now" }); }
};

const checkPhoneOtp = async (phone, code) => {
  const { TWILIO_API_KEY_SID, TWILIO_API_KEY_SECRET, TWILIO_VERIFY_SERVICE_SID } = process.env;
  if (!TWILIO_API_KEY_SID || !TWILIO_API_KEY_SECRET || !TWILIO_VERIFY_SERVICE_SID) throw new Error("Phone verification is not configured");
  const endpoint = `https://verify.twilio.com/v2/Services/${TWILIO_VERIFY_SERVICE_SID}/VerificationCheck`;
  const body = new URLSearchParams({ To: phone, Code: code });
  const response = await fetch(endpoint, { method: "POST", headers: { Authorization: `Basic ${Buffer.from(`${TWILIO_API_KEY_SID}:${TWILIO_API_KEY_SECRET}`).toString("base64")}`, "Content-Type": "application/x-www-form-urlencoded" }, body });
  const result = await response.json();
  return response.ok && result.status === "approved";
};

export const forgotPassword = async (req, res) => {
  const phone = canonicalPhone(req.body.phone);
  const code = String(req.body.code || "").trim();
  const newPassword = String(req.body.newPassword || "");
  if (!phone || !/^\d{4,10}$/.test(code)) return res.status(400).json({ message: "Enter a valid registered phone number and SMS code" });
  if (newPassword.length < 8) return res.status(400).json({ message: "New password must be at least 8 characters" });
  try {
    if (!await checkPhoneOtp(phone, code)) return res.status(400).json({ message: "The verification code is invalid or expired" });
    const user = await User.findOne({ phoneNormalized: phone });
    if (!user) return res.status(400).json({ message: "No account is linked to this phone number" });
    if (user.role === "owner" && newPassword.length < 12) return res.status(400).json({ message: "Admin password must be at least 12 characters" });
    user.password = await bcrypt.hash(newPassword, user.role === "owner" ? 12 : 10);
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();
    return res.json({ message: "Password reset. You can now log in." });
  } catch (error) {
    console.error("PASSWORD RESET ERROR:", error.message);
    return res.status(503).json({ message: "Unable to reset password right now" });
  }
};

export const setOwnerRecoveryPhone = async (req, res) => {
  const phone = canonicalPhone(req.body.phone);
  const verificationToken = String(req.body.verificationToken || "");
  if (!phone || !verificationToken) return res.status(400).json({ message: "Verify a valid phone number first" });
  try {
    const proof = await PhoneOtp.findOne({ phone, verified: true, challenge: verificationToken });
    if (!proof) return res.status(400).json({ message: "Phone verification expired. Request a new code." });
    const alreadyUsed = await User.findOne({ phoneNormalized: phone, _id: { $ne: req.user.id } }).select("_id");
    if (alreadyUsed) return res.status(409).json({ message: "This phone number is already linked to another account" });
    const owner = await User.findById(req.user.id);
    if (!owner || owner.role !== "owner") return res.status(404).json({ message: "Owner account not found" });
    owner.phone = phone;
    owner.phoneNormalized = phone;
    await owner.save();
    await PhoneOtp.deleteOne({ _id: proof._id });
    return res.json({ message: "Verified recovery phone saved", phone: owner.phone });
  } catch (error) {
    console.error("OWNER RECOVERY PHONE ERROR:", error.message);
    return res.status(500).json({ message: "Unable to save recovery phone" });
  }
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// CUSTOMER REGISTRATION
export const register = async (req, res) => {
  try {
    const name = String(req.body.name || "").trim();
    const email = String(req.body.email || "").toLowerCase().trim();
    const password = String(req.body.password || "");
    const phone = String(req.body.phone || "").trim();
    const fatherName = String(req.body.fatherName || "").trim();
    const phoneNormalized = canonicalPhone(phone);
    const verificationToken = String(req.body.verificationToken || "");

    if (!name || !email || !password) {
      return res.status(400).json({ message: "All fields are required" });
    }

    if (!EMAIL_PATTERN.test(email)) {
      return res.status(400).json({ message: "Please enter a valid email address" });
    }

    if (password.length < 8) {
      return res.status(400).json({
        message: "Password must be at least 8 characters"
      });
    }

    if (!phoneNormalized) {
      return res.status(400).json({ message: "Please enter a valid phone number" });
    }

    const proof = verificationToken
      ? await PhoneOtp.findOne({ phone: phoneNormalized, verified: true, challenge: verificationToken })
      : null;
    if (verificationToken && !proof) return res.status(400).json({ message: "Phone verification expired or does not match. Request a new code." });
    let user = await User.findOne({ role: "customer", phoneNormalized });
    if (user?.accountType === "registered") return res.status(409).json({ message: "An account already uses this phone number. Please log in." });
    if (user?.email && user.email !== email) return res.status(409).json({ message: "This phone number is linked to a different email. Use that email or contact the dealership." });
    const emailOwner = await User.findOne({ email });
    if (emailOwner && (!user || String(emailOwner._id) !== String(user._id))) return res.status(409).json({ message: "This email is already registered. Please log in or use a different email." });
    const hashedPassword = await bcrypt.hash(password, 10);
    if (user) { user.name = name; user.fatherName = fatherName; user.email = email; user.password = hashedPassword; user.phone = phone; user.phoneNormalized = phoneNormalized; user.accountType = "registered"; }
    else user = new User({ name, fatherName, email, password: hashedPassword, role: "customer", phone, phoneNormalized });
    await user.save();
    if (proof) await PhoneOtp.deleteOne({ _id: proof._id });

    res.status(201).json({
      message: "Customer registered successfully",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    console.error("REGISTER ERROR:", error);
    if (error?.code === 11000) return res.status(409).json({ message: "An account already uses this email or mobile number. Log in or use different details." });
    res.status(500).json({ message: "Unable to register right now" });
  }
};

// USER LOGIN
export const login = async (req, res) => {
  try {
    const identifier = String(req.body.identifier || req.body.email || "").trim();
    const email = identifier.toLowerCase();
    const password = String(req.body.password || "");

    if (!identifier || !password) {
      return res.status(400).json({
        message: "Email or mobile number and password are required"
      });
    }

    const normalizedPhone = canonicalPhone(identifier);
    const user = await User.findOne(normalizedPhone
      ? { $or: [{ email }, { phoneNormalized: normalizedPhone }] }
      : { email });

    // Walk-in customers have no password and cannot log in
    if (!user || !user.password) {
      return res.status(401).json({ message: "Invalid email/mobile number or password" });
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(401).json({ message: "Invalid email/mobile number or password" });
    }

    const token = jwt.sign(
      { id: user._id, role: user.role, ver: user.tokenVersion || 0 },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    res.json({
      message: "Login successful",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    console.error("LOGIN ERROR:", error);
    res.status(500).json({ message: "Unable to login right now" });
  }
};

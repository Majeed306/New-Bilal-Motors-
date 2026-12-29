import express from "express";
import rateLimit from "express-rate-limit";
import mongoose from "mongoose";
import ownerAuth from "../middleware/ownerAuth.js";
import Review from "../models/Review.js";
import optionalCustomer from "../middleware/optionalCustomer.js";

const router = express.Router();
const submitLimiter = rateLimit({
  windowMs: 30 * 60 * 1000,
  limit: 3,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Please wait before submitting another review." }
});

router.get("/public", async (_req, res) => {
  try {
    const reviews = await Review.find({ status: "approved" })
      .select("name rating comment createdAt")
      .sort({ rating: -1, createdAt: -1 })
      .limit(3)
      .lean();
    res.json(reviews);
  } catch {
    res.status(500).json({ message: "Unable to load client reviews" });
  }
});

router.get("/mine", optionalCustomer, async (req, res) => {
  if (!req.reviewCustomer) return res.json({ authenticated: false, name: "", canSubmit: true, review: null });
  try {
    const review = await Review.findOne({ customer: req.reviewCustomer._id }).select("status createdAt").lean();
    res.json({ authenticated: true, name: req.reviewCustomer.name || "", canSubmit: !review, review });
  } catch { res.status(500).json({ message: "Unable to check your review status" }); }
});

router.post("/", submitLimiter, optionalCustomer, async (req, res) => {
  const name = req.reviewCustomer?.name || "";
  const comment = String(req.body.comment || "").trim();
  const rating = Number(req.body.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return res.status(400).json({ message: "Choose a rating from 1 to 5 stars." });
  }
  if (comment.length < 10 || comment.length > 1200) {
    return res.status(400).json({ message: "Review must be between 10 and 1,200 characters." });
  }
  try {
    if (req.reviewCustomer && await Review.exists({ customer: req.reviewCustomer._id })) return res.status(409).json({ message: "You have already submitted your review. Only one review is allowed per account." });
    const reviewData = { name, rating, comment };
    if (req.reviewCustomer) reviewData.customer = req.reviewCustomer._id;
    const review = await Review.create(reviewData);
    res.status(201).json({ message: "Review submitted successfully. It will appear after the dealership approves it.", id: review._id, review: { status: review.status } });
  } catch (error) {
    if (error?.code === 11000) return res.status(409).json({ message: "You have already submitted a review with this account." });
    res.status(500).json({ message: "Unable to submit your review right now." });
  }
});

router.get("/", ownerAuth, async (_req, res) => {
  try {
    const reviews = await Review.find().sort({ status: 1, createdAt: -1 }).lean();
    res.json(reviews);
  } catch {
    res.status(500).json({ message: "Unable to load review submissions" });
  }
});

router.patch("/:id", ownerAuth, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid review id" });
  const status = String(req.body.status || "");
  if (!["approved", "rejected", "pending"].includes(status)) {
    return res.status(400).json({ message: "Invalid review status" });
  }
  try {
    const review = await Review.findByIdAndUpdate(req.params.id, {
      $set: { status, reviewedAt: status === "pending" ? null : new Date() }
    }, { new: true, runValidators: true }).lean();
    if (!review) return res.status(404).json({ message: "Review not found" });
    res.json(review);
  } catch {
    res.status(500).json({ message: "Unable to update review status" });
  }
});

export default router;

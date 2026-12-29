import mongoose from "mongoose";

const reviewSchema = new mongoose.Schema({
  customer: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: undefined },
  name: { type: String, default: "", trim: true, maxlength: 80 },
  rating: { type: Number, required: true, min: 1, max: 5 },
  comment: { type: String, required: true, trim: true, maxlength: 1200 },
  status: { type: String, enum: ["pending", "approved", "rejected"], default: "pending" },
  reviewedAt: { type: Date, default: null }
}, { timestamps: true });

reviewSchema.index({ status: 1, rating: -1, createdAt: -1 });
reviewSchema.index({ customer: 1 }, { unique: true, sparse: true });

export default mongoose.model("Review", reviewSchema);

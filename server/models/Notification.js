import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema({
  type: { type: String, enum: ["payment", "overdue", "car", "sale", "purchase-request", "enquiry"], required: true },
  title: { type: String, required: true, trim: true },
  message: { type: String, required: true, trim: true },
  link: { type: String, required: true },
  dedupKey: { type: String, required: true, unique: true },
  readAt: { type: Date, default: null }
}, { timestamps: true });

export default mongoose.model("Notification", notificationSchema);

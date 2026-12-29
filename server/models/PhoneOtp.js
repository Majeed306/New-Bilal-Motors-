import mongoose from "mongoose";

const phoneOtpSchema = new mongoose.Schema({
  phone: { type: String, required: true, index: true },
  verified: { type: Boolean, default: false },
  challenge: { type: String, default: "" },
  createdAt: { type: Date, default: Date.now, expires: 600 }
});

export default mongoose.model("PhoneOtp", phoneOtpSchema);

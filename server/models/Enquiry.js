import mongoose from "mongoose";
const enquirySchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  phone: { type: String, required: true, trim: true, maxlength: 30 },
  email: { type: String, default: "", trim: true, lowercase: true, maxlength: 160 },
  message: { type: String, required: true, trim: true, maxlength: 2000 },
  car: { type: mongoose.Schema.Types.ObjectId, ref: "Car", default: null },
  status: { type: String, enum: ["New", "Pending", "Responded", "Contacted", "Follow-up", "Converted", "Closed"], default: "New" },
  ownerNote: { type: String, default: "", maxlength: 1000 }
}, { timestamps: true });
export default mongoose.model("Enquiry", enquirySchema);

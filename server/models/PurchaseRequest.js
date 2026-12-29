import mongoose from "mongoose";

const conversationMessageSchema = new mongoose.Schema({
  senderRole: { type: String, enum: ["customer", "owner"], required: true },
  senderId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  body: { type: String, required: true, trim: true, maxlength: 1000 },
  createdAt: { type: Date, default: Date.now },
  readByCustomerAt: { type: Date, default: null },
  readByOwnerAt: { type: Date, default: null }
}, { _id: true });

const purchaseRequestSchema = new mongoose.Schema({
  customer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  car: { type: mongoose.Schema.Types.ObjectId, ref: "Car", required: true, index: true },
  askingPrice: { type: Number, min: 1, default: null },
  salePrice: { type: Number, required: true, min: 1 },
  paymentType: { type: String, enum: ["Cash", "Installments"], required: true },
  proposedDownPayment: { type: Number, required: true, min: 0 },
  preferredDurationMonths: { type: Number, min: 1, max: 60, default: null },
  customerMessage: { type: String, trim: true, maxlength: 1000, default: "" },
  messages: { type: [conversationMessageSchema], default: [] },
  status: { type: String, enum: ["Pending", "Approved", "Rejected", "Cancelled", "Converted"], default: "Pending", index: true },
  ownerNote: { type: String, trim: true, maxlength: 1000, default: "" },
  sale: { type: mongoose.Schema.Types.ObjectId, ref: "Sale", default: null }
}, { timestamps: true });

purchaseRequestSchema.index({ customer: 1, car: 1, status: 1 });

export default mongoose.model("PurchaseRequest", purchaseRequestSchema);

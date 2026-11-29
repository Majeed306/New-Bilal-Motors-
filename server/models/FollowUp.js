
import mongoose from "mongoose";

const followUpSchema = new mongoose.Schema(
  {
    sale: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Sale",
      required: true
    },

    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    followUpDate: {
      type: Date,
      default: Date.now
    },

    note: {
      type: String,
      required: true,
      trim: true
    },

    status: {
      type: String,
      enum: ["Pending", "Contacted", "Resolved"],
      default: "Pending"
    }
  },
  {
    timestamps: true
  }
);

const FollowUp = mongoose.model("FollowUp", followUpSchema);

export default FollowUp;

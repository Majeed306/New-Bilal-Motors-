
import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },

    fatherName: {
      type: String,
      default: "",
      trim: true
    },

    email: {
      type: String,
      unique: true,
      sparse: true,
      lowercase: true,
      trim: true
    },

    phone: {
      type: String,
      default: "",
      trim: true
    },

    phoneNormalized: {
      type: String,
      default: undefined
    },

    address: {
      type: String,
      default: "",
      trim: true
    },

    password: {
      type: String
    },

    tokenVersion: { type: Number, default: 0 },

    role: {
      type: String,
      enum: ["owner", "customer"],
      default: "customer"
    },

    accountType: {
      type: String,
      enum: ["registered", "walk-in"],
      default: "registered"
    },
    wishlistCars: [{ type: mongoose.Schema.Types.ObjectId, ref: "Car" }]
  },
  { timestamps: true }
);

userSchema.index({ phoneNormalized: 1 }, { unique: true, sparse: true });

const User = mongoose.model("User", userSchema);

export default User;

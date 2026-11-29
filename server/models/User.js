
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

    address: {
      type: String,
      default: "",
      trim: true
    },

    password: {
      type: String
    },

    role: {
      type: String,
      enum: ["owner", "customer"],
      default: "customer"
    },

    accountType: {
      type: String,
      enum: ["registered", "walk-in"],
      default: "registered"
    }
  },
  { timestamps: true }
);

const User = mongoose.model("User", userSchema);

export default User;

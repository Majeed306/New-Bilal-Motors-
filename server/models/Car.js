
import mongoose from "mongoose";

const carSchema = new mongoose.Schema(
  {
    company: {
      type: String,
      required: true,
      trim: true
    },

    model: {
      type: String,
      required: true,
      trim: true
    },

    year: {
      type: Number,
      required: true
    },

    mileage: {
      type: Number,
      min: 0,
      default: null
    },

    fuelType: {
      type: String,
      enum: ["Petrol", "Diesel", "Hybrid", "Electric", "CNG", "LPG"],
      default: ""
    },

    engineCc: {
      type: Number,
      min: 0,
      default: null
    },

    transmission: {
      type: String,
      enum: ["Automatic", "Manual", ""],
      default: ""
    },

    bodyType: { type: String, default: "" },
    color: { type: String, default: "" },
    condition: { type: String, enum: ["New", "Used", "Certified", ""], default: "Used" },
    description: { type: String, default: "", maxlength: 3000 },
    featured: { type: Boolean, default: false },

    registration: {
      type: String,
      unique: true,
      sparse: true,
      default: undefined,
      set: (value) =>
        value && value.trim()
          ? value.trim().toUpperCase()
          : undefined
    },

    purchasePrice: {
      type: Number,
      required: true,
      min: 0
    },

    expenses: {
      type: Number,
      default: 0,
      min: 0
    },

    askingPrice: {
      type: Number,
      required: true,
      min: 0
    },

    purchaseDate: {
      type: Date,
      required: true
    },

    // Existing single-image field (kept for compatibility)
    imageUrl: {
      type: String,
      default: ""
    },

    // New multiple-image support
    images: [
      {
        url: {
          type: String,
          required: true
        },
        publicId: {
          type: String,
          default: ""
        }
      }
    ],

    status: {
      type: String,
      enum: ["Available", "Reserved", "Sold"],
      default: "Available"
    },

    soldPrice: {
      type: Number,
      min: 0,
      default: null
    },

    soldAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

const Car = mongoose.model("Car", carSchema);

export default Car;

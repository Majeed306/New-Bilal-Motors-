
import mongoose from "mongoose";

// Car details for cars purchased from another showroom
const carDetailsSchema = new mongoose.Schema(
  {
    company: {
      type: String,
      trim: true,
      default: ""
    },

    model: {
      type: String,
      trim: true,
      default: ""
    },

    year: {
      type: Number,
      default: null
    },

    purchaseCost: {
      type: Number,
      min: 0,
      default: null
    },

    expenses: {
      type: Number,
      min: 0,
      default: 0
    },

    registration: {
      type: String,
      trim: true,
      uppercase: true,
      default: ""
    },

    chassisNumber: {
      type: String,
      trim: true,
      default: ""
    },

    engineNumber: {
      type: String,
      trim: true,
      default: ""
    }
  },
  { _id: false }
);

// Planned installment schedule
const installmentSchema = new mongoose.Schema(
  {
    installmentNumber: {
      type: Number,
      required: true,
      min: 1
    },

    amount: {
      type: Number,
      required: true,
      min: 0.01
    },

    dueDate: {
      type: Date,
      required: true
    }
  },
  { _id: false }
);

// Actual payment and receipt details
const paymentSchema = new mongoose.Schema({
  receiptNumber: {
    type: String,
    unique: true,
    sparse: true
  },

  amount: {
    type: Number,
    required: true,
      min: 0.01
  },

  paidAt: {
    type: Date,
    default: Date.now
  },

  method: {
    type: String,
    enum: ["Cash", "Bank Transfer", "Online"],
    default: "Cash"
  },

  note: {
    type: String,
    default: ""
  },
  voidedAt: { type: Date, default: null },
  voidedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  voidReason: { type: String, default: "" }
});

const saleSchema = new mongoose.Schema(
  {
    // Optional because outside showroom cars aren't in inventory
    car: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Car",
      default: null
    },

    // Used when selling an outside showroom/unregistered car
    carDetails: {
      type: carDetailsSchema,
      default: undefined
    },

    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    saleDate: { type: Date, default: Date.now },

    salePrice: {
      type: Number,
      required: true,
      min: 1
    },

    downPayment: {
      type: Number,
      required: true,
      min: 0
    },
    downPaymentReceiptNumber: { type: String, unique: true, sparse: true },
    downPaymentPaidAt: { type: Date, default: null },
    downPaymentMethod: { type: String, enum: ["Cash", "Bank Transfer", "Online"], default: "Cash" },
    downPaymentVoid: {
      voidedAt: { type: Date, default: null },
      voidedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
      reason: { type: String, default: "" },
      amount: { type: Number, default: null },
      method: { type: String, default: "Cash" }
    },
    voidedAt: { type: Date, default: null },
    voidedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    voidReason: { type: String, default: "" },

    // Kept for compatibility with older sales
    installmentAmount: {
      type: Number,
      min: 0
    },

    installmentFrequency: {
      type: String,
      enum: ["Weekly", "Monthly"],
      default: "Monthly"
    },

    numberOfInstallments: {
      type: Number,
      min: 0,
      default: 0
    },

    firstDueDate: {
      type: Date
    },

    // Each installment can have its own amount and due date
    installmentSchedule: {
      type: [installmentSchema],
      default: []
    },

    // Installment payments already collected when the future schedule was last revised.
    installmentSchedulePaidOffset: { type: Number, min: 0, default: 0 },

    // Actual payments and receipts remain separate
    payments: {
      type: [paymentSchema],
      default: []
    }
  },
  {
    timestamps: true
  }
);

// Faster lookups for customer statements and car history
saleSchema.index({ customer: 1 });
saleSchema.index({ car: 1 });

const Sale = mongoose.model("Sale", saleSchema);

export default Sale;

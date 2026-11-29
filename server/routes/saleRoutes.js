
import express from "express";
import mongoose from "mongoose";
import { randomBytes } from "crypto";

import Sale from "../models/Sale.js";
import Car from "../models/Car.js";
import User from "../models/User.js";
import ownerAuth from "../middleware/ownerAuth.js";

const router = express.Router();

// Convert a date into a valid Date object
const parseDueDate = (value) => {
  if (!value) return null;

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return date;
};

// Add weeks or months for older sales
const addInstallmentDate = (date, frequency, index) => {
  const nextDate = new Date(date);

  if (frequency === "Weekly") {
    nextDate.setDate(nextDate.getDate() + index * 7);
  } else {
    const originalDay = nextDate.getDate();

    nextDate.setDate(1);
    nextDate.setMonth(nextDate.getMonth() + index);

    const lastDay = new Date(
      nextDate.getFullYear(),
      nextDate.getMonth() + 1,
      0
    ).getDate();

    nextDate.setDate(Math.min(originalDay, lastDay));
  }

  return nextDate;
};

// Build a schedule for older frontend requests
const createLegacySchedule = ({
  balance,
  installmentAmount,
  numberOfInstallments,
  installmentFrequency,
  firstDueDate
}) => {
  const schedule = [];
  let remaining = balance;

  for (let i = 0; i < numberOfInstallments; i++) {
    const amount =
      i === numberOfInstallments - 1
        ? remaining
        : Math.min(installmentAmount, remaining);

    if (amount <= 0) break;

    schedule.push({
      installmentNumber: i + 1,
      amount: Number(amount.toFixed(2)),
      dueDate: addInstallmentDate(firstDueDate, installmentFrequency, i)
    });

    remaining = Number((remaining - amount).toFixed(2));
  }

  return { schedule, remaining };
};

// GET ALL SALES
router.get("/", ownerAuth, async (req, res) => {
  try {
    const sales = await Sale.find()
      .populate("car")
      .populate(
        "customer",
        "name email phone address accountType createdAt"
      )
      .sort({ createdAt: -1 });

    res.json(sales);
  } catch (error) {
    console.error("GET SALES ERROR:", error);
    res.status(500).json({ message: error.message });
  }
});

// GET ALL PAYMENT RECEIPTS
router.get("/receipts", ownerAuth, async (req, res) => {
  try {
    const sales = await Sale.find()
      .populate("car")
      .populate(
        "customer",
        "name email phone address accountType"
      )
      .sort({ createdAt: -1 });

    const receipts = [];

    sales.forEach((sale) => {
      let totalPaid = 0;

      (sale.payments || []).forEach((payment) => {
        totalPaid += Number(payment.amount || 0);

        receipts.push({
          _id: payment._id,
          receiptNumber: payment.receiptNumber,
          amount: payment.amount,
          paidAt: payment.paidAt,
          method: payment.method,
          note: payment.note,

          remainingBalance: Math.max(
            0,
            Number(sale.salePrice) -
              Number(sale.downPayment) -
              totalPaid
          ),

          sale: {
            _id: sale._id,
            salePrice: sale.salePrice,
            downPayment: sale.downPayment,
            installmentAmount: sale.installmentAmount,
            installmentFrequency: sale.installmentFrequency,
            numberOfInstallments: sale.numberOfInstallments,
            installmentSchedule: sale.installmentSchedule || [],
            car: sale.car,
            carDetails: sale.carDetails || null,
            customer: sale.customer
          }
        });
      });
    });

    receipts.sort(
      (a, b) => new Date(b.paidAt) - new Date(a.paidAt)
    );

    res.json(receipts);
  } catch (error) {
    console.error("RECEIPTS ERROR:", error);

    res.status(500).json({
      message: "Failed to fetch receipts"
    });
  }
});

// CREATE A NEW CAR SALE
router.post("/", ownerAuth, async (req, res) => {
  try {
    const {
      car,
      carDetails,
      customer,
      salePrice,
      downPayment,
      installmentAmount,
      installmentFrequency,
      numberOfInstallments,
      firstDueDate,
      installmentSchedule,
      walkInCustomer
    } = req.body;

    // Validate customer
    let walkInData = null;
    if (!customer) {
      if (!walkInCustomer || typeof walkInCustomer !== "object") {
        return res.status(400).json({
          message: "Please select a customer or enter walk-in customer details"
        });
      }

      const name = String(walkInCustomer.name || "").trim();
      const fatherName = String(walkInCustomer.fatherName || "").trim();
      const phone = String(walkInCustomer.phone || "").trim();
      const address = String(walkInCustomer.address || "").trim();

      if (!name || !phone || !/^[0-9+\-\s]{7,20}$/.test(phone)) {
        return res.status(400).json({
          message: "Enter a valid walk-in customer name and phone number"
        });
      }

      const duplicate = await User.findOne({ role: "customer", phone });
      if (duplicate) {
        return res.status(400).json({
          message: `A customer with this phone number already exists (${duplicate.name})`
        });
      }

      walkInData = { name, fatherName, phone, address };
    } else if (!mongoose.Types.ObjectId.isValid(customer)) {
      return res.status(400).json({ message: "Please select a valid customer" });
    }

    // Validate sale price and down payment
    if (
      salePrice === undefined ||
      downPayment === undefined
    ) {
      return res.status(400).json({
        message: "Please provide sale price and down payment"
      });
    }

    const price = Number(salePrice);
    const down = Number(downPayment);

    if (
      !Number.isFinite(price) ||
      !Number.isFinite(down) ||
      price <= 0 ||
      down < 0 ||
      down > price
    ) {
      return res.status(400).json({
        message: "Please enter valid sale and down payment amounts"
      });
    }

    const balance = Number((price - down).toFixed(2));

    // Select an existing inventory car OR enter outside showroom car details
    let selectedCar = null;
    let savedCarDetails = undefined;

    if (car) {
      if (!mongoose.Types.ObjectId.isValid(car)) {
        return res.status(400).json({
          message: "Invalid inventory car selection"
        });
      }

      selectedCar = await Car.findById(car);

      if (!selectedCar) {
        return res.status(404).json({
          message: "Car not found"
        });
      }

      if (selectedCar.status === "Sold") {
        return res.status(400).json({
          message: "This car has already been sold"
        });
      }
    } else {
      // Manual car details for cars purchased from another showroom
      if (!carDetails || typeof carDetails !== "object") {
        return res.status(400).json({
          message: "Please select an inventory car or enter manual car details"
        });
      }

      const company = String(carDetails.company || "").trim();
      const model = String(carDetails.model || "").trim();
      const year = Number(carDetails.year);
      const purchaseCost = Number(carDetails.purchaseCost);
      const carExpenses = Number(carDetails.expenses || 0);

      if (
        !company ||
        !model ||
        !Number.isInteger(year) ||
        year < 1900 ||
        year > new Date().getFullYear() + 1 ||
        !Number.isFinite(purchaseCost) ||
        purchaseCost < 0 ||
        !Number.isFinite(carExpenses) ||
        carExpenses < 0
      ) {
        return res.status(400).json({
          message: "Please enter valid car details, purchase cost and expenses"
        });
      }

      savedCarDetails = {
        company,
        model,
        year,
        purchaseCost,
        expenses: carExpenses,
        registration: String(
          carDetails.registration || ""
        ).trim().toUpperCase(),
        chassisNumber: String(
          carDetails.chassisNumber || ""
        ).trim(),
        engineNumber: String(
          carDetails.engineNumber || ""
        ).trim()
      };
    }

    // Validate customer account
    let selectedCustomer = null;
    if (customer) {
      selectedCustomer = await User.findOne({
        _id: customer,
        role: "customer"
      });

      if (!selectedCustomer) {
        return res.status(404).json({ message: "Customer not found" });
      }
    }

    // Prepare installment schedule
    let schedule = [];

    if (Array.isArray(installmentSchedule)) {
      if (balance === 0 && installmentSchedule.length > 0) {
        return res.status(400).json({
          message: "No installments are needed when the full amount is paid upfront"
        });
      }

      schedule = installmentSchedule.map((item, index) => {
        const amount = Number(item.amount);
        const dueDate = parseDueDate(item.dueDate);

        if (
          !Number.isFinite(amount) ||
          amount <= 0 ||
          !dueDate
        ) {
          throw new Error(
            `Please enter a valid amount and due date for installment ${index + 1}`
          );
        }

        return {
          installmentNumber: index + 1,
          amount: Number(amount.toFixed(2)),
          dueDate
        };
      });

      if (balance > 0 && schedule.length === 0) {
        return res.status(400).json({
          message: "Please add at least one installment"
        });
      }

      const scheduleTotal = schedule.reduce(
        (total, item) => total + item.amount,
        0
      );

      if (Math.abs(scheduleTotal - balance) > 0.01) {
        return res.status(400).json({
          message: `Installment total must equal the remaining balance of Rs. ${balance.toLocaleString("en-PK")}`
        });
      }

      // Ensure dates are in chronological order
      for (let i = 1; i < schedule.length; i++) {
        if (schedule[i].dueDate < schedule[i - 1].dueDate) {
          return res.status(400).json({
            message: "Installment dates must be in chronological order"
          });
        }
      }
    } else if (balance > 0) {
      // Compatibility with older frontend
      const oldAmount = Number(installmentAmount);
      const oldCount = Number(numberOfInstallments);
      const oldFrequency = installmentFrequency || "Monthly";
      const oldDate = parseDueDate(firstDueDate);

      if (
        !Number.isFinite(oldAmount) ||
        oldAmount <= 0 ||
        !Number.isInteger(oldCount) ||
        oldCount < 1 ||
        !oldDate ||
        !["Weekly", "Monthly"].includes(oldFrequency)
      ) {
        return res.status(400).json({
          message: "Please provide a valid installment schedule"
        });
      }

      const result = createLegacySchedule({
        balance,
        installmentAmount: oldAmount,
        numberOfInstallments: oldCount,
        installmentFrequency: oldFrequency,
        firstDueDate: oldDate
      });

      if (result.remaining > 0.01) {
        return res.status(400).json({
          message: "The installment settings do not cover the remaining balance. Please adjust the amount or number of installments."
        });
      }

      schedule = result.schedule;
    }

    // Reserve the inventory car atomically so two simultaneous sales
    // can never sell the same car twice
    if (selectedCar) {
      const claimedCar = await Car.findOneAndUpdate(
        { _id: selectedCar._id, status: "Available" },
        { $set: { status: "Sold", soldPrice: price, soldAt: new Date() } }
      );

      if (!claimedCar) {
        return res.status(400).json({
          message: "This car has already been sold"
        });
      }
    }

    // Create sale (put the car back in stock if saving fails)
    let sale;

    try {
      if (walkInData) {
        selectedCustomer = await User.create({
          ...walkInData,
          role: "customer",
          accountType: "walk-in"
        });
      }

      sale = await Sale.create({
        car: selectedCar ? selectedCar._id : null,
        carDetails: savedCarDetails,

        customer: selectedCustomer._id,
        salePrice: price,
        downPayment: down,

        installmentAmount:
          installmentAmount !== undefined && installmentAmount !== ""
            ? Number(installmentAmount)
            : undefined,

        installmentFrequency: installmentFrequency || "Monthly",

        numberOfInstallments: schedule.length,

        firstDueDate:
          schedule.length > 0
            ? schedule[0].dueDate
            : undefined,

        installmentSchedule: schedule
      });
    } catch (saveError) {
      if (selectedCar) {
        try {
          await Car.updateOne(
            { _id: selectedCar._id },
            { $set: { status: "Available" }, $unset: { soldPrice: 1, soldAt: 1 } }
          );
        } catch (cleanupError) {
          console.error("RESTORE CAR AFTER FAILED SALE ERROR:", cleanupError);
        }
      }

      if (walkInData && selectedCustomer?._id) {
        try {
          await User.deleteOne({ _id: selectedCustomer._id });
        } catch (cleanupError) {
          console.error("REMOVE WALK-IN CUSTOMER AFTER FAILED SALE ERROR:", cleanupError);
        }
      }

      throw saveError;
    }

    const savedSale = await Sale.findById(sale._id)
      .populate("car")
      .populate(
        "customer",
        "name email phone address accountType createdAt"
      );

    res.status(201).json(savedSale);
  } catch (error) {
    console.error("CREATE SALE ERROR:", error);

    res.status(400).json({
      message: error.message
    });
  }
});

// RECORD CUSTOMER PAYMENT AND GENERATE RECEIPT
router.post("/:id/payments", ownerAuth, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid sale id" });
    }

    const amount = Number(req.body.amount);
    const method = req.body.method || "Cash";
    const note = String(req.body.note || "").trim().slice(0, 300);

    if (!Number.isFinite(amount) || amount < 1) {
      return res.status(400).json({
        message: "Enter a valid payment amount (at least Rs. 1)"
      });
    }

    if (!["Cash", "Bank Transfer", "Online"].includes(method)) {
      return res.status(400).json({
        message: "Invalid payment method"
      });
    }

    const receiptNumber =
      `BM-${Date.now()}-${randomBytes(3).toString("hex").toUpperCase()}`;

    // One atomic step: the payment is added ONLY if it keeps the total
    // at or below the sale price. Two payments sent at the same moment
    // can no longer overpay the sale.
    const updatedSale = await Sale.findOneAndUpdate(
      {
        _id: req.params.id,
        $expr: {
          $lte: [
            {
              $add: [
                amount,
                "$downPayment",
                { $sum: "$payments.amount" }
              ]
            },
            { $add: ["$salePrice", 0.005] }
          ]
        }
      },
      {
        $push: {
          payments: {
            receiptNumber,
            amount,
            method,
            note,
            paidAt: new Date()
          }
        }
      },
      { returnDocument: "after", runValidators: true }
    )
      .populate("car")
      .populate(
        "customer",
        "name email phone address accountType createdAt"
      );

    if (!updatedSale) {
      const existingSale = await Sale.findById(req.params.id);

      if (!existingSale) {
        return res.status(404).json({ message: "Sale not found" });
      }

      const totalPayments = (existingSale.payments || []).reduce(
        (total, payment) => total + Number(payment.amount || 0),
        0
      );

      const remainingBalance = Math.max(
        0,
        Number(existingSale.salePrice) -
          Number(existingSale.downPayment) -
          totalPayments
      );

      return res.status(400).json({
        message: `Payment exceeds remaining balance of Rs. ${remainingBalance.toLocaleString("en-PK")}`
      });
    }

    res.json({
      message: "Payment recorded successfully",
      receiptNumber,
      sale: updatedSale
    });
  } catch (error) {
    console.error("RECORD PAYMENT ERROR:", error);

    res.status(400).json({
      message: error.message
    });
  }
});

export default router;

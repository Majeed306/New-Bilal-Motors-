import express from "express";
import Car from "../models/Car.js";
import User from "../models/User.js";
import Sale from "../models/Sale.js";
import ownerAuth from "../middleware/ownerAuth.js";

const router = express.Router();

const sumPayments = (sale) =>
  (sale.payments || []).reduce(
    (total, payment) => total + Number(payment.amount || 0),
    0
  );

const businessDateParts = (date) =>
  Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Karachi",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    })
      .formatToParts(date)
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, part.value])
  );

const businessDateKey = (date) => {
  const { year, month, day } = businessDateParts(date);
  return `${year}-${month}-${day}`;
};

const businessMonthKey = (date) => {
  const { year, month } = businessDateParts(date);
  return `${year}-${month}`;
};

// Dashboard statistics
router.get("/stats", ownerAuth, async (req, res) => {
  try {
    const [totalCars, totalCustomers, availableCars, soldCars, availableList, sales, quickSoldCars] =
      await Promise.all([
        Car.countDocuments(),
        User.countDocuments({ role: "customer" }),
        Car.countDocuments({ status: "Available" }),
        Car.countDocuments({ status: "Sold" }),
        Car.find({ status: "Available" }).select("purchasePrice expenses askingPrice"),
        Sale.find().select(
          "salePrice downPayment payments installmentSchedule createdAt car"
        ).populate("car", "purchasePrice expenses"),
        Car.find({ status: "Sold", soldPrice: { $ne: null } }).select(
          "purchasePrice expenses soldPrice"
        )
      ]);

    // Money tied up in cars that are still unsold
    const stockCost = availableList.reduce(
      (total, car) => total + Number(car.purchasePrice || 0) + Number(car.expenses || 0),
      0
    );
    const stockAskingValue = availableList.reduce(
      (total, car) => total + Number(car.askingPrice || 0),
      0
    );

    const now = new Date();
    const currentMonth = businessMonthKey(now);
    const today = businessDateKey(now);

    let totalReceivable = 0;
    let collectedThisMonth = 0;
    let totalProfit = 0;
    let overdueInstallments = 0;
    let overdueAmount = 0;
    const carsSoldThroughSales = new Set();

    sales.forEach((sale) => {
      const paidAfterDown = sumPayments(sale);
      const remaining = Math.max(
        0,
        Number(sale.salePrice) - Number(sale.downPayment) - paidAfterDown
      );

      totalReceivable += remaining;

      if (sale.car) {
        carsSoldThroughSales.add(sale.car._id.toString());
        totalProfit += Number(sale.salePrice || 0) -
          Number(sale.car.purchasePrice || 0) -
          Number(sale.car.expenses || 0);
      } else if (sale.carDetails?.purchaseCost != null) {
        totalProfit += Number(sale.salePrice || 0) -
          Number(sale.carDetails.purchaseCost || 0) -
          Number(sale.carDetails.expenses || 0);
      }

      // Down payment of sales made this month
      if (businessMonthKey(new Date(sale.createdAt)) === currentMonth) {
        collectedThisMonth += Number(sale.downPayment || 0);
      }

      // Installment payments received this month
      (sale.payments || []).forEach((payment) => {
        if (businessMonthKey(new Date(payment.paidAt)) === currentMonth) {
          collectedThisMonth += Number(payment.amount || 0);
        }
      });

      // Walk the planned schedule, using payments to cover oldest dues first
      let coveredByPayments = paidAfterDown;

      (sale.installmentSchedule || []).forEach((item) => {
        const amount = Number(item.amount || 0);

        if (coveredByPayments + 0.005 >= amount) {
          coveredByPayments = Math.max(0, coveredByPayments - amount);
          return;
        }

        if (businessDateKey(new Date(item.dueDate)) < today) {
          overdueInstallments += 1;
          overdueAmount += Math.max(0, amount - coveredByPayments);
        }

        coveredByPayments = 0;
      });
    });

    // Quick inventory sales are stored on the car itself, without a customer
    // payment plan. Add them once and allow negative values for a loss.
    quickSoldCars.forEach((car) => {
      if (carsSoldThroughSales.has(car._id.toString())) return;
      totalProfit += Number(car.soldPrice || 0) -
        Number(car.purchasePrice || 0) -
        Number(car.expenses || 0);
    });

    res.json({
      totalCars,
      totalCustomers,
      availableCars,
      soldCars,
      stockCost,
      stockAskingValue,
      totalReceivable,
      collectedThisMonth,
      totalProfit,
      overdueInstallments,
      overdueAmount
    });
  } catch (error) {
    console.error("DASHBOARD STATS ERROR:", error);
    res.status(500).json({ message: "Unable to load statistics" });
  }
});

// Get all customers
router.get("/customers", ownerAuth, async (req, res) => {
  try {
    const customers = await User.find({ role: "customer" })
      .select("-password")
      .sort({ createdAt: -1 });

    res.json(customers);
  } catch (error) {
    console.error("GET CUSTOMERS ERROR:", error);
    res.status(500).json({ message: "Unable to load customers" });
  }
});

// Create a walk-in customer
router.post("/customers", ownerAuth, async (req, res) => {
  try {
    const name = String(req.body.name || "").trim();
    const fatherName = String(req.body.fatherName || "").trim();
    const phone = String(req.body.phone || "").trim();
    const address = String(req.body.address || "").trim();

    if (!name || !phone) {
      return res.status(400).json({
        message: "Customer name and phone number are required"
      });
    }

    if (!/^[0-9+\-\s]{7,20}$/.test(phone)) {
      return res.status(400).json({
        message: "Please enter a valid phone number"
      });
    }

    // Avoid saving the same walk-in customer twice
    const duplicate = await User.findOne({ role: "customer", phone });

    if (duplicate) {
      return res.status(400).json({
        message: `A customer with this phone number already exists (${duplicate.name})`
      });
    }

    const customer = await User.create({
      name,
      fatherName,
      phone,
      address,
      role: "customer",
      accountType: "walk-in"
    });

    res.status(201).json({
      message: "Walk-in customer added successfully",
      customer
    });
  } catch (error) {
    console.error("CREATE CUSTOMER ERROR:", error);
    res.status(400).json({ message: error.message });
  }
});

export default router;

import express from "express";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { randomBytes } from "crypto";
import Car from "../models/Car.js";
import User from "../models/User.js";
import Sale from "../models/Sale.js";
import Enquiry from "../models/Enquiry.js";
import PurchaseRequest from "../models/PurchaseRequest.js";
import ownerAuth from "../middleware/ownerAuth.js";
import { canonicalPhone } from "../utils/phone.js";

const router = express.Router();

const sumPayments = (sale) =>
  (sale.payments || []).filter((payment) => !payment.voidedAt).reduce(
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
    const [totalCars, totalCustomers, availableCars, reservedCars, soldInventoryCars, availableList, sales, quickSoldCars, recentCars, recentCustomers, enquiryCount, pendingPurchaseRequests, enquiries, purchaseRequests] =
      await Promise.all([
        Car.countDocuments(),
        User.countDocuments({ role: "customer" }),
        Car.countDocuments({ status: "Available" }),
        Car.countDocuments({ status: "Reserved" }),
        Car.countDocuments({ status: "Sold" }),
        Car.find({ status: "Available" }).select("purchasePrice expenses askingPrice"),
        Sale.find({ voidedAt: null }).select(
          "salePrice downPayment payments installmentSchedule createdAt saleDate car carDetails customer"
        ).populate("car", "purchasePrice expenses company model year").populate("customer", "name"),
        Car.find({ status: "Sold", soldPrice: { $ne: null } }).select(
          "purchasePrice expenses soldPrice soldAt"
        ),
        Car.find().select("company model year createdAt").sort({ createdAt: -1 }).limit(5).lean(),
        User.find({ role: "customer" }).select("name createdAt").sort({ createdAt: -1 }).limit(5).lean(),
        Enquiry.countDocuments({ status: { $nin: ["Converted", "Closed"] } }),
        PurchaseRequest.countDocuments({ status: "Pending" }),
        Enquiry.find().select("name createdAt status").sort({ createdAt: -1 }).limit(5).lean(),
        PurchaseRequest.find().select("createdAt status").sort({ createdAt: -1 }).limit(5).lean()
      ]);
    const recordedCarIds = new Set(sales.filter((sale) => sale.car).map((sale) => sale.car.toString()));
    const soldCars = sales.length + quickSoldCars.filter((car) => !recordedCarIds.has(car._id.toString())).length;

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
    let totalRevenue = 0;
    let collectedThisMonth = 0;
    let totalProfit = 0;
    let collectedProfit = 0;
    let overdueInstallments = 0;
    let overdueAmount = 0;
    const carsSoldThroughSales = new Set();
    const topCarMap = new Map();
    const customerMap = new Map();

    sales.forEach((sale) => {
      const carName = [sale.car?.company || sale.carDetails?.company, sale.car?.model || sale.carDetails?.model, sale.car?.year || sale.carDetails?.year].filter(Boolean).join(" ") || "Outside vehicle";
      const carKey = sale.car?._id?.toString() || carName;
      const carRow = topCarMap.get(carKey) || { id: carKey, name: carName, sales: 0, revenue: 0 };
      carRow.sales += 1; carRow.revenue += Number(sale.salePrice || 0); topCarMap.set(carKey, carRow);
      if (sale.customer) {
        const customerKey = sale.customer._id.toString();
        const customer = customerMap.get(customerKey) || { id: customerKey, name: sale.customer.name || "Customer", sales: 0, revenue: 0 };
        customer.sales += 1; customer.revenue += Number(sale.salePrice || 0); customerMap.set(customerKey, customer);
      }
      const paidAfterDown = sumPayments(sale);
      const downPayment = sale.downPaymentVoid?.voidedAt ? 0 : Number(sale.downPayment || 0);
      const remaining = Math.max(
        0,
        Number(sale.salePrice) - downPayment - paidAfterDown
      );

      totalReceivable += remaining;
      totalRevenue += downPayment + paidAfterDown;

      if (sale.car) {
        carsSoldThroughSales.add(sale.car._id.toString());
        totalProfit += Number(sale.salePrice || 0) -
          Number(sale.car.purchasePrice || 0) -
          Number(sale.car.expenses || 0);
        collectedProfit += downPayment + paidAfterDown - Number(sale.car.purchasePrice || 0) - Number(sale.car.expenses || 0);
      } else if (sale.carDetails?.purchaseCost != null) {
        totalProfit += Number(sale.salePrice || 0) -
          Number(sale.carDetails.purchaseCost || 0) -
          Number(sale.carDetails.expenses || 0);
        collectedProfit += downPayment + paidAfterDown - Number(sale.carDetails.purchaseCost || 0) - Number(sale.carDetails.expenses || 0);
      }

      // Down payment of sales made this month
      if (businessMonthKey(new Date(sale.saleDate || sale.createdAt)) === currentMonth) {
        collectedThisMonth += downPayment;
      }

      // Installment payments received this month
      (sale.payments || []).filter((payment) => !payment.voidedAt).forEach((payment) => {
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
      collectedProfit += Number(car.soldPrice || 0) - Number(car.purchasePrice || 0) - Number(car.expenses || 0);
      totalRevenue += Number(car.soldPrice || 0);
    });

    const monthlyPerformance = Array.from({ length: 6 }, (_, index) => {
      const month = new Date(now.getFullYear(), now.getMonth() - (5 - index), 1);
      return { key: businessMonthKey(month), label: new Intl.DateTimeFormat("en-PK", { month: "short", year: "2-digit", timeZone: "Asia/Karachi" }).format(month), sales: 0, profit: 0 };
    });
    const monthRows = new Map(monthlyPerformance.map((row) => [row.key, row]));
    sales.forEach((sale) => {
      const row = monthRows.get(businessMonthKey(new Date(sale.saleDate || sale.createdAt)));
      if (!row) return;
      row.sales += Number(sale.salePrice || 0);
      if (sale.car) row.profit += Number(sale.salePrice || 0) - Number(sale.car.purchasePrice || 0) - Number(sale.car.expenses || 0);
      else if (sale.carDetails?.purchaseCost != null) row.profit += Number(sale.salePrice || 0) - Number(sale.carDetails.purchaseCost || 0) - Number(sale.carDetails.expenses || 0);
    });
    quickSoldCars.forEach((car) => {
      if (recordedCarIds.has(car._id.toString())) return;
      const row = monthRows.get(businessMonthKey(new Date(car.soldAt || now)));
      if (row) { row.sales += Number(car.soldPrice || 0); row.profit += Number(car.soldPrice || 0) - Number(car.purchasePrice || 0) - Number(car.expenses || 0); }
    });
    const recentActivities = [
      ...sales.map((sale) => ({ title: "Sale recorded · " + (sale.car?.company || sale.carDetails?.company || "Outside vehicle"), date: sale.saleDate || sale.createdAt })),
      ...sales.flatMap((sale) => (sale.payments || []).filter((payment) => !payment.voidedAt).map((payment) => ({ title: `Payment received · Rs. ${Number(payment.amount || 0).toLocaleString("en-PK")}`, date: payment.paidAt }))),
      ...recentCars.map((car) => ({ title: car.company + " " + car.model + " added to inventory", date: car.createdAt })),
      ...recentCustomers.map((customer) => ({ title: customer.name + " registered", date: customer.createdAt })),
      ...enquiries.map((item) => ({ title: `New customer enquiry · ${item.name}`, date: item.createdAt })),
      ...purchaseRequests.map((item) => ({ title: `Purchase request · ${item.status}`, date: item.createdAt }))
    ].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 8);
    res.json({
      totalCars,
      totalCustomers,
      availableCars,
      reservedCars,
      soldCars,
      totalSales: soldCars,
      totalRevenue,
      monthlyPerformance,
      recentActivities,
      stockCost,
      stockAskingValue,
      totalReceivable,
      collectedThisMonth,
      totalProfit,
      collectedProfit,
      overdueInstallments,
      overdueAmount,
      pendingInstallments: totalReceivable,
      enquiryCount,
      pendingPurchaseRequests,
      topSellingCars: [...topCarMap.values()].sort((a, b) => b.sales - a.sales).slice(0, 5),
      topCustomers: [...customerMap.values()].sort((a, b) => b.sales - a.sales).slice(0, 5),
      soldInventoryCars,
      salesByStatus: { sold: soldInventoryCars, available: availableCars, reserved: reservedCars }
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
    const phoneNormalized = canonicalPhone(phone);
    const address = String(req.body.address || "").trim();

    if (!name || !phone) {
      return res.status(400).json({
        message: "Customer name and phone number are required"
      });
    }

    if (!phoneNormalized) {
      return res.status(400).json({
        message: "Please enter a valid phone number"
      });
    }

    // Avoid saving the same walk-in customer twice
    const duplicate = await User.findOne({ role: "customer", phoneNormalized });

    if (duplicate) {
      return res.status(400).json({
        message: `A customer with this phone number already exists (${duplicate.name})`
      });
    }

    const customer = await User.create({
      name,
      fatherName,
      phone,
      phoneNormalized,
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
    res.status(400).json({ message: "Unable to save customer changes" });
  }
});

router.put("/customers/:id", ownerAuth, async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ message: "Invalid customer id" });
  const customer = await User.findOne({ _id: req.params.id, role: "customer" });
  if (!customer) return res.status(404).json({ message: "Customer not found" });
  for (const field of ["name", "fatherName", "address"]) if (req.body[field] !== undefined) customer[field] = String(req.body[field]).trim();
  if (req.body.phone !== undefined) {
    const phone = String(req.body.phone).trim(); const normalized = canonicalPhone(phone);
    if (!normalized) return res.status(400).json({ message: "Please enter a valid phone number" });
    const other = await User.findOne({ _id: { $ne: customer._id }, phoneNormalized: normalized });
    if (other) return res.status(409).json({ message: `This phone belongs to ${other.name}` });
    customer.phone = phone; customer.phoneNormalized = normalized;
  }
  await customer.save();
  res.json({ message: "Customer updated", customer: await User.findById(customer._id).select("-password") });
});

router.post("/customers/:id/reset-password", ownerAuth, async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ message: "Invalid customer id" });
  const customer = await User.findOne({ _id: req.params.id, role: "customer" });
  if (!customer) return res.status(404).json({ message: "Customer not found" });
  const temporaryPassword = randomBytes(9).toString("base64url");
  customer.password = await bcrypt.hash(temporaryPassword, 10);
  customer.tokenVersion = (customer.tokenVersion || 0) + 1;
  await customer.save();
  res.json({ message: "Temporary password created. Share it with the customer securely.", temporaryPassword });
});

export default router;

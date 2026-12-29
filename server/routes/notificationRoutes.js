import express from "express";
import mongoose from "mongoose";
import Notification from "../models/Notification.js";
import Sale from "../models/Sale.js";
import Car from "../models/Car.js";
import Enquiry from "../models/Enquiry.js";
import PurchaseRequest from "../models/PurchaseRequest.js";
import ownerAuth from "../middleware/ownerAuth.js";
import { createNotification } from "../utils/createNotification.js";

const router = express.Router();
const businessDayKey = (date) => Object.fromEntries(new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Karachi", year: "numeric", month: "2-digit", day: "2-digit"
}).formatToParts(date).filter((part) => part.type !== "literal").map((part) => [part.type, part.value]));
const historicalNotification = (event) => ({ ...event, readAt: new Date(event.createdAt) < new Date(Date.now() - 24 * 60 * 60 * 1000) ? event.createdAt : null });

router.get("/", ownerAuth, async (_req, res) => {
  try {
    const hasNotificationHistory = await Notification.exists({});
    const sales = await Sale.find({ voidedAt: null })
      .select("customer car carDetails downPayment downPaymentVoid downPaymentPaidAt payments installmentSchedule saleDate createdAt salePrice")
      .populate("customer", "name")
      .populate("car", "company model year")
      .lean();
    if (!hasNotificationHistory) {
      const [cars, enquiries, requests] = await Promise.all([
      Car.find().select("company model year createdAt").lean(),
      Enquiry.find().select("name createdAt").lean(),
      PurchaseRequest.find().populate("customer", "name").populate("car", "company model year").select("customer car createdAt").lean()
      ]);
      const seedWrites = [
      ...cars.map((car) => historicalNotification({ type: "car", title: "New Car Added", message: `${car.company} ${car.model} ${car.year} was added to inventory.`, link: "/inventory", dedupKey: `car-added:${car._id}`, createdAt: car.createdAt })),
      ...enquiries.map((enquiry) => historicalNotification({ type: "enquiry", title: "Customer Enquiry", message: `${enquiry.name} sent a customer enquiry.`, link: "/enquiries", dedupKey: `enquiry:${enquiry._id}`, createdAt: enquiry.createdAt })),
      ...requests.map((request) => historicalNotification({ type: "purchase-request", title: "New Purchase Request", message: `${request.customer?.name || "A customer"} requested ${request.car ? `${request.car.company} ${request.car.model} ${request.car.year}` : "a vehicle"}.`, link: "/purchase-requests", dedupKey: `purchase-request:${request._id}`, createdAt: request.createdAt })),
      ...sales.flatMap((sale) => {
        const customerName = sale.customer?.name || "Customer";
        const carName = [sale.car?.company || sale.carDetails?.company, sale.car?.model || sale.carDetails?.model, sale.car?.year || sale.carDetails?.year].filter(Boolean).join(" ") || "vehicle";
        const rows = [historicalNotification({ type: "sale", title: "Sale Recorded", message: `${customerName} completed a sale for ${carName}.`, link: "/sales", dedupKey: `sale-created:${sale._id}`, createdAt: sale.saleDate || sale.createdAt })];
        if (Number(sale.downPayment || 0) > 0 && !sale.downPaymentVoid?.voidedAt) rows.push(historicalNotification({ type: "payment", title: "Payment Received", message: `${customerName} paid Rs. ${Number(sale.downPayment).toLocaleString("en-PK")} as a down payment.`, link: "/payment-statements", dedupKey: `down-payment:${sale._id}`, createdAt: sale.downPaymentPaidAt || sale.saleDate || sale.createdAt }));
        for (const payment of sale.payments || []) if (!payment.voidedAt) rows.push(historicalNotification({ type: "payment", title: "Payment Received", message: `${customerName} paid Rs. ${Number(payment.amount || 0).toLocaleString("en-PK")} installment${carName ? ` for ${carName}` : ""}.`, link: "/payment-statements", dedupKey: `payment:${sale._id}:${payment._id}`, createdAt: payment.paidAt }));
        return rows;
      })
      ];
      await Promise.all(seedWrites.map((event) => createNotification(event)));
    }
    const today = businessDayKey(new Date());
    const todayKey = `${today.year}-${today.month}-${today.day}`;
    const todayOrdinal = Number(todayKey.replaceAll("-", ""));
    const writes = [];

    for (const sale of sales) {
      let remainingPaid = (sale.payments || []).filter((payment) => !payment.voidedAt).reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
      const customerName = sale.customer?.name || "Customer";
      for (const installment of sale.installmentSchedule || []) {
        const amount = Number(installment.amount || 0);
        if (remainingPaid + 0.005 >= amount) {
          remainingPaid = Math.max(0, remainingPaid - amount);
          continue;
        }
        const dueDate = new Date(installment.dueDate);
        const dueParts = businessDayKey(dueDate);
        const dueOrdinal = Number(`${dueParts.year}${dueParts.month}${dueParts.day}`);
        if (dueOrdinal < todayOrdinal) {
          const carName = [sale.car?.company || sale.carDetails?.company, sale.car?.model || sale.carDetails?.model, sale.car?.year || sale.carDetails?.year].filter(Boolean).join(" ");
          const dueLabel = new Intl.DateTimeFormat("en-PK", { timeZone: "Asia/Karachi", day: "2-digit", month: "short", year: "numeric" }).format(dueDate);
          writes.push(createNotification({
            type: "overdue",
            title: "Overdue Installment",
            message: `${customerName}'s installment #${installment.installmentNumber} of Rs. ${Math.max(0, amount - remainingPaid).toLocaleString("en-PK")}${carName ? ` for ${carName}` : ""} was due ${dueLabel}.`,
            link: "/installment-due-tracker",
            dedupKey: `overdue:${sale._id}:${installment.installmentNumber}:${dueDate.toISOString()}`
          }));
        }
        remainingPaid = 0;
      }
    }
    await Promise.all(writes);
    const [notifications, unreadCount] = await Promise.all([
      Notification.find().sort({ createdAt: -1 }).lean(),
      Notification.countDocuments({ readAt: null })
    ]);
    res.json({ notifications, unreadCount });
  } catch (error) {
    console.error("GET NOTIFICATIONS ERROR:", error);
    res.status(500).json({ message: "Unable to load notifications" });
  }
});

router.patch("/read-all", ownerAuth, async (_req, res) => {
  try {
    const result = await Notification.updateMany({ readAt: null }, { $set: { readAt: new Date() } });
    res.json({ message: "All notifications marked as read", modifiedCount: result.modifiedCount, unreadCount: 0 });
  } catch { res.status(500).json({ message: "Unable to mark notifications as read" }); }
});

router.patch("/:id/read", ownerAuth, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid notification" });
  try {
    const notification = await Notification.findByIdAndUpdate(req.params.id, { $set: { readAt: new Date() } }, { new: true });
    if (!notification) return res.status(404).json({ message: "Notification not found" });
    const unreadCount = await Notification.countDocuments({ readAt: null });
    res.json({ notification, unreadCount });
  } catch { res.status(500).json({ message: "Unable to update notification" }); }
});

export default router;

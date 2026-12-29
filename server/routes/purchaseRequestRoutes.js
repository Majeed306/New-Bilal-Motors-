import express from "express";
import mongoose from "mongoose";
import { randomBytes } from "crypto";
import Car from "../models/Car.js";
import Sale from "../models/Sale.js";
import User from "../models/User.js";
import PurchaseRequest from "../models/PurchaseRequest.js";
import ownerAuth from "../middleware/ownerAuth.js";
import customerAuth from "../middleware/customerAuth.js";
import { createNotification } from "../utils/createNotification.js";

const router = express.Router();
const publicCarFields = "company model year registration mileage fuelType engineCc transmission askingPrice status images imageUrl";
const publicCustomerFields = "name email phone fatherName accountType";
const includeLegacyMessages = (row) => {
  if (row.messages.length) return;
  if (row.customerMessage) row.messages.push({ senderRole: "customer", senderId: row.customer, body: row.customerMessage, createdAt: row.createdAt, readByCustomerAt: row.createdAt });
  if (row.ownerNote) row.messages.push({ senderRole: "owner", body: row.ownerNote, createdAt: row.updatedAt, readByOwnerAt: row.updatedAt });
};

router.get("/mine", customerAuth, async (req, res) => {
  try {
    const rows = await PurchaseRequest.find({ customer: req.user.id }).populate("car", publicCarFields).sort({ createdAt: -1 }).lean();
    res.json(rows);
  } catch { res.status(500).json({ message: "Unable to load your purchase requests" }); }
});

router.post("/mine/:id/messages", customerAuth, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid request id" });
  const body = String(req.body.message || "").trim();
  if (!body || body.length > 1000) return res.status(400).json({ message: "Enter a message of 1–1000 characters" });
  const row = await PurchaseRequest.findOne({ _id: req.params.id, customer: req.user.id });
  if (!row || ["Cancelled", "Converted"].includes(row.status)) return res.status(404).json({ message: "This conversation is no longer open" });
  includeLegacyMessages(row);
  row.messages.push({ senderRole: "customer", senderId: req.user.id, body, readByCustomerAt: new Date() });
  row.customerMessage = body;
  await row.save();
  const customer = await User.findById(req.user.id).select("name").lean();
  await createNotification({ type: "purchase-request", title: "Customer Message", message: `${customer?.name || "A customer"} sent a message about a car purchase request.`, link: "/messages", dedupKey: `purchase-message:${row._id}:${row.messages.at(-1)._id}` });
  res.status(201).json(row);
});

router.patch("/mine/:id/messages/read", customerAuth, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid request id" });
  const row = await PurchaseRequest.findOne({ _id: req.params.id, customer: req.user.id });
  if (!row) return res.status(404).json({ message: "Conversation not found" });
  includeLegacyMessages(row);
  const now = new Date();
  for (const message of row.messages) if (message.senderRole === "owner" && !message.readByCustomerAt) message.readByCustomerAt = now;
  await row.save();
  res.json({ message: "Messages marked as read" });
});

router.get("/inbox", ownerAuth, async (_req, res) => {
  try {
    const rows = await PurchaseRequest.find({ $or: [{ "messages.0": { $exists: true } }, { customerMessage: { $ne: "" } }, { ownerNote: { $ne: "" } }] })
      .populate("car", publicCarFields).populate("customer", publicCustomerFields).sort({ updatedAt: -1 }).lean();
    res.json(rows);
  } catch { res.status(500).json({ message: "Unable to load the message inbox" }); }
});

router.get("/inbox/unread-count", ownerAuth, async (_req, res) => {
  try {
    const rows = await PurchaseRequest.find({ $or: [{ "messages.senderRole": "customer" }, { messages: { $size: 0 }, customerMessage: { $ne: "" } }] }).select("messages customerMessage ownerNote").lean();
    const unreadCount = rows.reduce((total, row) => total + row.messages.filter((message) => message.senderRole === "customer" && !message.readByOwnerAt).length + (!row.messages.length && row.customerMessage && !row.ownerNote ? 1 : 0), 0);
    res.json({ unreadCount });
  } catch { res.status(500).json({ message: "Unable to count unread messages" }); }
});

router.patch("/:id/messages/read", ownerAuth, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid request id" });
  const row = await PurchaseRequest.findById(req.params.id);
  if (!row) return res.status(404).json({ message: "Conversation not found" });
  includeLegacyMessages(row);
  const now = new Date();
  for (const message of row.messages) if (message.senderRole === "customer" && !message.readByOwnerAt) message.readByOwnerAt = now;
  await row.save();
  res.json({ message: "Messages marked as read" });
});

router.post("/", customerAuth, async (req, res) => {
  const { carId, paymentType, offerPrice, customerMessage } = req.body;
  if (!mongoose.isValidObjectId(carId)) return res.status(400).json({ message: "Select a valid car" });
  if (paymentType !== "Cash") return res.status(400).json({ message: "Website purchase requests are cash only. Contact the showroom on WhatsApp to discuss installments." });
  try {
    const car = await Car.findOne({ _id: carId, status: "Available" }).select("company model year askingPrice");
    if (!car) return res.status(404).json({ message: "This car is no longer available" });
    const askingPrice = Number(car.askingPrice);
    const offeredPrice = Number(offerPrice ?? askingPrice);
    if (!Number.isFinite(offeredPrice) || offeredPrice <= 0) return res.status(400).json({ message: "Enter a valid offer amount" });
    const duplicate = await PurchaseRequest.findOne({ customer: req.user.id, car: carId, status: "Pending" });
    if (duplicate) return res.status(409).json({ message: "You already have a pending request for this car" });
    const customer = await User.findById(req.user.id).select("name").lean();
    const cleanedMessage = String(customerMessage || "").trim().slice(0, 1000);
    const row = await PurchaseRequest.create({ customer: req.user.id, car: carId, askingPrice, salePrice: offeredPrice, paymentType, proposedDownPayment: askingPrice, preferredDurationMonths: null, customerMessage: cleanedMessage, messages: cleanedMessage ? [{ senderRole: "customer", senderId: req.user.id, body: cleanedMessage, readByCustomerAt: new Date() }] : [] });
    await createNotification({ type: "purchase-request", title: "New Purchase Request", message: `${customer?.name || "A customer"} requested ${car.company} ${car.model} ${car.year}.`, link: "/purchase-requests", dedupKey: `purchase-request:${row._id}` });
    res.status(201).json(await row.populate("car", publicCarFields));
  } catch (error) {
    console.error("CREATE PURCHASE REQUEST ERROR:", error);
    res.status(500).json({ message: "Unable to send this purchase request" });
  }
});

router.patch("/mine/:id", customerAuth, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid request id" });
  const row = await PurchaseRequest.findOneAndUpdate({ _id: req.params.id, customer: req.user.id, status: "Pending" }, { $set: { status: "Cancelled" } }, { new: true });
  if (!row) return res.status(404).json({ message: "Pending request not found" });
  res.json(row);
});

router.get("/", ownerAuth, async (_req, res) => {
  try {
    const rows = await PurchaseRequest.find().populate("car", publicCarFields).populate("customer", publicCustomerFields).populate("sale", "salePrice saleDate numberOfInstallments").sort({ createdAt: -1 }).lean();
    res.json(rows);
  } catch { res.status(500).json({ message: "Unable to load purchase requests" }); }
});

router.patch("/:id", ownerAuth, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid request id" });
  const status = String(req.body.status || "");
  if (!["Approved", "Rejected", "Pending"].includes(status)) return res.status(400).json({ message: "Choose an approval status" });
  const row = await PurchaseRequest.findById(req.params.id);
  if (!row || ["Converted", "Cancelled"].includes(row.status)) return res.status(404).json({ message: "Open purchase request not found" });
  includeLegacyMessages(row);
  row.status = status;
  row.ownerNote = String(req.body.ownerNote || "").trim().slice(0, 1000);
  await row.save();
  res.json(await row.populate([{ path: "car", select: publicCarFields }, { path: "customer", select: publicCustomerFields }]));
});

router.patch("/:id/reply", ownerAuth, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid request id" });
  const body = String(req.body.message ?? req.body.ownerNote ?? "").trim();
  if (!body) return res.status(400).json({ message: "Enter a reply for the customer" });
  if (body.length > 1000) return res.status(400).json({ message: "Reply must be 1000 characters or fewer" });
  const row = await PurchaseRequest.findById(req.params.id);
  if (!row || ["Converted", "Cancelled"].includes(row.status)) return res.status(404).json({ message: "Open purchase request not found" });
  row.ownerNote = body;
  row.messages.push({ senderRole: "owner", senderId: req.user.id, body, readByOwnerAt: new Date() });
  await row.save();
  res.json(await row.populate([{ path: "car", select: publicCarFields }, { path: "customer", select: publicCustomerFields }]));
});

router.post("/:id/convert", ownerAuth, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid request id" });
  const request = await PurchaseRequest.findById(req.params.id);
  if (!request || request.status !== "Approved") return res.status(400).json({ message: "Approve this request before converting it into a sale" });
  const customer = await User.findOne({ _id: request.customer, role: "customer" });
  if (!customer) return res.status(404).json({ message: "Customer account not found" });
  const price = Number(req.body.salePrice ?? request.salePrice);
  const down = request.paymentType === "Cash" ? price : Number(req.body.downPayment ?? request.proposedDownPayment);
  const requestedMonths = Number(req.body.preferredDurationMonths ?? request.preferredDurationMonths);
  if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(down) || down < 0 || down > price) return res.status(400).json({ message: "Enter a valid final selling price and down payment" });
  if (request.paymentType === "Cash" && down !== price) return res.status(400).json({ message: "Cash sale must be paid in full" });
  if (request.paymentType === "Installments" && (down >= price || !Number.isInteger(requestedMonths) || requestedMonths < 1 || requestedMonths > 60)) return res.status(400).json({ message: "Installment sale needs a valid down payment and a duration of 1–60 months" });
  const balance = Number((price - down).toFixed(2));
  const count = request.paymentType === "Installments" && balance > 0 ? requestedMonths : 0;
  const car = await Car.findOneAndUpdate({ _id: request.car, status: "Available" }, { $set: { status: "Sold", soldPrice: price, soldAt: new Date() } }, { new: true });
  if (!car) return res.status(409).json({ message: "This car is no longer available; no sale was created" });
  const start = new Date();
  start.setHours(12, 0, 0, 0);
  start.setMonth(start.getMonth() + 1);
  const base = count ? Math.floor((balance * 100) / count) / 100 : 0;
  const schedule = Array.from({ length: count }, (_, index) => {
    const dueDate = new Date(start);
    const day = dueDate.getDate();
    dueDate.setDate(1);
    dueDate.setMonth(dueDate.getMonth() + index);
    dueDate.setDate(Math.min(day, new Date(dueDate.getFullYear(), dueDate.getMonth() + 1, 0).getDate()));
    return { installmentNumber: index + 1, amount: index === count - 1 ? Number((balance - base * (count - 1)).toFixed(2)) : base, dueDate };
  });
  let sale;
  try {
    sale = await Sale.create({ car: car._id, customer: customer._id, saleDate: new Date(), salePrice: price, downPayment: down, downPaymentReceiptNumber: down > 0 ? `BM-DP-${Date.now()}-${randomBytes(3).toString("hex").toUpperCase()}` : undefined, downPaymentPaidAt: down > 0 ? new Date() : undefined, numberOfInstallments: schedule.length, firstDueDate: schedule[0]?.dueDate, installmentSchedule: schedule });
    request.status = "Converted";
    request.sale = sale._id;
    request.salePrice = price;
    request.proposedDownPayment = down;
    if (request.paymentType === "Installments") request.preferredDurationMonths = count;
    await request.save();
    res.status(201).json({ request, sale: await sale.populate([{ path: "car" }, { path: "customer", select: publicCustomerFields }]) });
  } catch (error) {
    await Car.updateOne({ _id: car._id, status: "Sold", soldPrice: price }, { $set: { status: "Available" }, $unset: { soldPrice: 1, soldAt: 1 } });
    if (sale?._id) await Sale.deleteOne({ _id: sale._id });
    console.error("CONVERT PURCHASE REQUEST ERROR:", error);
    res.status(500).json({ message: "Unable to convert the approved request into a sale" });
  }
});

export default router;

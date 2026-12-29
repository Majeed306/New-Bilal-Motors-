import express from "express";
import mongoose from "mongoose";
import Enquiry from "../models/Enquiry.js";
import ownerAuth from "../middleware/ownerAuth.js";
import { createNotification } from "../utils/createNotification.js";
const router = express.Router();
router.post("/", async (req, res) => {
  const name = String(req.body.name || "").trim();
  const phone = String(req.body.phone || "").trim();
  const message = String(req.body.message || "").trim();
  const email = String(req.body.email || "").trim();
  const carId = req.body.carId;
  if (!name || !phone || message.length < 5) return res.status(400).json({ message: "Enter your name, mobile number and enquiry message." });
  if (carId && !mongoose.isValidObjectId(carId)) return res.status(400).json({ message: "Invalid car selection." });
  try {
    const row = await Enquiry.create({ name, phone, email, message, car: carId || null });
    await createNotification({ type: "enquiry", title: "Customer Enquiry", message: `${name} sent a new customer enquiry.`, link: "/enquiries", dedupKey: `enquiry:${row._id}` });
    res.status(201).json({ message: "Enquiry received. Our team will contact you.", id: row._id });
  } catch { res.status(500).json({ message: "Unable to save your enquiry." }); }
});
router.get("/", ownerAuth, async (_req, res) => {
  try {
    const rows = await Enquiry.find().populate("car", "company model year registration").sort({ createdAt: -1 }).lean();
    res.json(rows);
  } catch { res.status(500).json({ message: "Unable to load enquiries." }); }
});
router.patch("/:id", ownerAuth, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid enquiry." });
  const status = String(req.body.status || "");
  if (!["New", "Pending", "Responded", "Contacted", "Follow-up", "Converted", "Closed"].includes(status)) return res.status(400).json({ message: "Invalid enquiry status." });
  const row = await Enquiry.findByIdAndUpdate(req.params.id, { $set: { status, ownerNote: String(req.body.ownerNote || "").trim().slice(0, 1000) } }, { new: true }).populate("car", "company model year registration");
  if (!row) return res.status(404).json({ message: "Enquiry not found." });
  res.json(row);
});
router.delete("/:id", ownerAuth, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid enquiry." });
  const row = await Enquiry.findByIdAndDelete(req.params.id);
  if (!row) return res.status(404).json({ message: "Enquiry not found." });
  res.json({ message: "Enquiry deleted." });
});
export default router;

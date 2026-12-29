
import express from "express";
import mongoose from "mongoose";

import FollowUp from "../models/FollowUp.js";
import Sale from "../models/Sale.js";
import ownerAuth from "../middleware/ownerAuth.js";

const router = express.Router();

// GET ALL FOLLOW-UPS
router.get("/", ownerAuth, async (req, res) => {
  try {
    const followUps = await FollowUp.find()
      .populate("customer", "name phone email address accountType")
      .populate({
        path: "sale",
        populate: {
          path: "car"
        }
      })
      .sort({ followUpDate: -1 });

    res.json(followUps);
  } catch (error) {
    console.error("GET FOLLOW-UPS ERROR:", error);

    res.status(500).json({
      message: "Failed to fetch follow-ups"
    });
  }
});

// CREATE A FOLLOW-UP
router.post("/", ownerAuth, async (req, res) => {
  try {
    const { saleId, note, followUpDate, status } = req.body;

    if (!saleId || !note || !note.trim()) {
      return res.status(400).json({
        message: "Sale and follow-up note are required"
      });
    }

    if (!mongoose.Types.ObjectId.isValid(saleId)) {
      return res.status(400).json({ message: "Invalid sale selected" });
    }

    const sale = await Sale.findById(saleId);

    if (!sale) {
      return res.status(404).json({
        message: "Sale not found"
      });
    }

    const followUp = await FollowUp.create({
      sale: sale._id,
      customer: sale.customer,
      note: note.trim(),
      followUpDate: followUpDate || new Date(),
      status: status || "Pending"
    });

    const savedFollowUp = await FollowUp.findById(followUp._id)
      .populate("customer", "name phone email address accountType")
      .populate({
        path: "sale",
        populate: {
          path: "car"
        }
      });

    res.status(201).json({
      message: "Follow-up saved successfully",
      followUp: savedFollowUp
    });
  } catch (error) {
    console.error("CREATE FOLLOW-UP ERROR:", error);

    res.status(400).json({
      message: "Unable to save follow-up"
    });
  }
});

// UPDATE FOLLOW-UP STATUS OR DETAILS
router.put("/:id", ownerAuth, async (req, res) => {
  try {
    const { status, note, followUpDate } = req.body;

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid follow-up id" });
    }

    const followUp = await FollowUp.findById(req.params.id);

    if (!followUp) {
      return res.status(404).json({
        message: "Follow-up not found"
      });
    }

    if (status !== undefined) {
      if (!["Pending", "Contacted", "Resolved"].includes(status)) {
        return res.status(400).json({
          message: "Invalid follow-up status"
        });
      }

      followUp.status = status;
    }

    if (note !== undefined) {
      if (!String(note).trim()) {
        return res.status(400).json({
          message: "Follow-up note cannot be empty"
        });
      }

      followUp.note = String(note).trim();
    }

    if (followUpDate !== undefined) {
      followUp.followUpDate = followUpDate;
    }

    await followUp.save();

    const updatedFollowUp = await FollowUp.findById(followUp._id)
      .populate("customer", "name phone email address accountType")
      .populate({
        path: "sale",
        populate: {
          path: "car"
        }
      });

    res.json({
      message: "Follow-up updated successfully",
      followUp: updatedFollowUp
    });
  } catch (error) {
    console.error("UPDATE FOLLOW-UP ERROR:", error);

    res.status(400).json({
      message: "Unable to update follow-up"
    });
  }
});

router.delete("/:id", ownerAuth, async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ message: "Invalid follow-up id" });
  const deleted = await FollowUp.findByIdAndDelete(req.params.id);
  if (!deleted) return res.status(404).json({ message: "Follow-up not found" });
  res.json({ message: "Follow-up deleted" });
});

export default router;

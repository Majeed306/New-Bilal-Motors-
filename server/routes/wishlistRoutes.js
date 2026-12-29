import express from "express";
import mongoose from "mongoose";
import User from "../models/User.js";
import Car from "../models/Car.js";
import customerAuth from "../middleware/customerAuth.js";

const router = express.Router();
const fields = "company model year registration mileage fuelType engineCc transmission askingPrice imageUrl images status";

router.get("/", customerAuth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).populate({ path: "wishlistCars", match: { status: "Available" }, select: fields }).select("wishlistCars").lean();
    res.json((user?.wishlistCars || []).filter(Boolean));
  } catch { res.status(500).json({ message: "Unable to load your wishlist" }); }
});

router.post("/:carId", customerAuth, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.carId)) return res.status(400).json({ message: "Invalid car id" });
  const car = await Car.findOne({ _id: req.params.carId, status: "Available" }).select("_id");
  if (!car) return res.status(404).json({ message: "This car is no longer available" });
  await User.updateOne({ _id: req.user.id }, { $addToSet: { wishlistCars: car._id } });
  res.json({ message: "Car saved to your wishlist" });
});

router.delete("/:carId", customerAuth, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.carId)) return res.status(400).json({ message: "Invalid car id" });
  await User.updateOne({ _id: req.user.id }, { $pull: { wishlistCars: new mongoose.Types.ObjectId(req.params.carId) } });
  res.json({ message: "Car removed from your wishlist" });
});

export default router;

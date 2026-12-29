import express from "express";
import mongoose from "mongoose";
import { randomUUID } from "crypto";
import Car from "../models/Car.js";
import Sale from "../models/Sale.js";
import ownerAuth from "../middleware/ownerAuth.js";
import optionalOwner from "../middleware/optionalOwner.js";
import { createNotification } from "../utils/createNotification.js";

const router = express.Router();
const MAX_CAR_IMAGES = 8;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const getImageBucket = () =>
  new mongoose.mongo.GridFSBucket(mongoose.connection.db, {
    bucketName: "carImages"
  });

const isAllowedImage = (buffer, contentType) => {
  if (!Buffer.isBuffer(buffer)) return false;
  if (contentType === "image/jpeg") {
    return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (contentType === "image/png") {
    return buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  }
  if (contentType === "image/webp") {
    return buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP";
  }
  return false;
};

const publicApiBase = (req) => {
  const configuredBase = process.env.PUBLIC_API_BASE_URL?.trim().replace(/\/+$/, "");
  if (configuredBase) return configuredBase;

  const configuredOrigin = process.env.PUBLIC_API_ORIGIN?.trim().replace(/\/+$/, "");
  const origin = configuredOrigin || `${req.protocol}://${req.get("host")}`;
  return `${origin}/api`;
};

// Only these fields may be written by the client
const EDITABLE_FIELDS = [
  "company",
  "model",
  "year",
  "mileage",
  "fuelType",
  "engineCc",
  "transmission",
  "bodyType",
  "color",
  "condition",
  "description",
  "featured",
  "status",
  "registration",
  "purchasePrice",
  "expenses",
  "askingPrice",
  "purchaseDate",
  "imageUrl"
];

const pickCarFields = (body) => {
  const data = {};

  EDITABLE_FIELDS.forEach((field) => {
    if (body[field] !== undefined) {
      data[field] = body[field];
    }
  });

  return data;
};

const validateCar = (data, { partial = false } = {}) => {
  const currentYear = new Date().getFullYear();

  if (data.year !== undefined || !partial) {
    const year = Number(data.year);

    if (!Number.isInteger(year) || year < 1950 || year > currentYear + 1) {
      return "Please enter a valid model year";
    }
  }

  for (const field of ["purchasePrice", "expenses", "askingPrice", "mileage", "engineCc"]) {
    if (data[field] != null && (!Number.isFinite(Number(data[field])) || Number(data[field]) < 0)) {
      return `Please enter a valid amount for ${field}`;
    }
  }

  if (data.fuelType && !["Petrol", "Diesel", "Hybrid", "Electric", "CNG", "LPG"].includes(data.fuelType)) {
    return "Please choose a valid fuel type";
  }

  if (data.transmission && !["Automatic", "Manual"].includes(data.transmission)) {
    return "Please choose Automatic or Manual transmission";
  }

  if (data.condition && !["New", "Used", "Certified"].includes(data.condition)) return "Please choose a valid condition";
  if (data.status && !["Available", "Reserved", "Sold"].includes(data.status)) return "Please choose a valid availability status";
  if (data.description != null && String(data.description).length > 3000) return "Description must be under 3000 characters";

  if (data.imageUrl && !/^https?:\/\//i.test(String(data.imageUrl))) {
    return "Image link must start with http:// or https://";
  }

  return null;
};

// Public visitors see the catalogue WITHOUT purchase price and expenses.
// Only a logged-in owner receives the cost information.
router.get("/", optionalOwner, async (req, res) => {
  try {
    const query = req.isOwner ? {} : { status: "Available" };
    const projection = req.isOwner ? "" : "-purchasePrice -expenses -purchaseDate";

    const cars = await Car.find(query).select(projection).sort({ createdAt: -1 });
    res.json(cars);
  } catch (error) {
    console.error("GET CARS ERROR:", error);
    res.status(500).json({ message: "Unable to load cars" });
  }
});

router.get("/:id", optionalOwner, async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ message: "Invalid car id" });
  try {
    const projection = req.isOwner ? "" : "-purchasePrice -expenses -purchaseDate";
    const query = req.isOwner ? { _id: req.params.id } : { _id: req.params.id, status: "Available" };
    const car = await Car.findOne(query).select(projection);
    if (!car) return res.status(404).json({ message: "Car not found" });
    res.json(car);
  } catch { res.status(500).json({ message: "Unable to load car" }); }
});

// Only owner can add cars
router.post("/", ownerAuth, async (req, res) => {
  try {
    const data = pickCarFields(req.body);
    const problem = validateCar(data);

    if (problem) {
      return res.status(400).json({ message: problem });
    }

    const savedCar = await new Car(data).save();
    const carName = `${savedCar.company} ${savedCar.model} ${savedCar.year}`.trim();
    await createNotification({ type: "car", title: "New Car Added", message: `${carName} was added to inventory.`, link: "/inventory", dedupKey: `car-added:${savedCar._id}` });
    res.status(201).json(savedCar);
  } catch (error) {
    console.error("SAVE CAR ERROR:", error);

    if (error.code === 11000) {
      return res.status(400).json({
        message: "A car with this registration number already exists"
      });
    }

    res.status(400).json({ message: "Unable to save car details" });
  }
});

// Upload car photos as raw image data to MongoDB GridFS. The public URL is
// saved on the car and can be used by the catalogue without exposing costs.
router.post(
  "/:id/images",
  ownerAuth,
  express.raw({
    type: ["image/jpeg", "image/png", "image/webp"],
    limit: MAX_IMAGE_BYTES
  }),
  async (req, res) => {
    let fileId;
    try {
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({ message: "Invalid car id" });
      }

      if (!isAllowedImage(req.body, req.get("content-type"))) {
        return res.status(400).json({
          message: "Upload a valid JPEG, PNG, or WebP image"
        });
      }

      const car = await Car.findById(req.params.id);
      if (!car) return res.status(404).json({ message: "Car not found" });

      if (car.images.length >= MAX_CAR_IMAGES) {
        return res.status(400).json({
          message: `A car can have up to ${MAX_CAR_IMAGES} photos`
        });
      }

      const contentType = req.get("content-type");
      const extension = {
        "image/jpeg": "jpg",
        "image/png": "png",
        "image/webp": "webp"
      }[contentType];
      fileId = new mongoose.Types.ObjectId();
      const bucket = getImageBucket();
      const upload = bucket.openUploadStreamWithId(
        fileId,
        `${randomUUID()}.${extension}`,
        {
          contentType,
          metadata: { carId: car._id.toString(), contentType }
        }
      );

      await new Promise((resolve, reject) => {
        upload.once("finish", resolve);
        upload.once("error", reject);
        upload.end(req.body);
      });

      const image = {
        publicId: fileId.toString(),
        url: `${publicApiBase(req)}/cars/${car._id}/images/${fileId}`
      };
      car.images.push(image);
      await car.save();

      res.status(201).json({ image, images: car.images });
    } catch (error) {
      if (fileId) {
        try {
          await getImageBucket().delete(fileId);
        } catch {
          // The GridFS file may not have been created.
        }
      }
      console.error("UPLOAD CAR IMAGE ERROR:", error);
      res.status(500).json({ message: "Unable to save car photo" });
    }
  }
);

// Public image delivery is needed by the public vehicle catalogue.
router.get("/:id/images/:imageId", async (req, res) => {
  try {
    if (
      !mongoose.Types.ObjectId.isValid(req.params.id) ||
      !mongoose.Types.ObjectId.isValid(req.params.imageId)
    ) {
      return res.status(404).end();
    }

    const car = await Car.findById(req.params.id).select("images");
    const image = car?.images.find(
      (item) => item.publicId === req.params.imageId
    );
    if (!image) return res.status(404).end();

    const fileId = new mongoose.Types.ObjectId(req.params.imageId);
    const bucket = getImageBucket();
    const file = await bucket.find({ _id: fileId }).next();
    if (!file) return res.status(404).end();

    // The public catalogue can be hosted on a different origin from the API.
    // Helmet's default same-origin policy otherwise prevents these <img>s.
    res.set("Cross-Origin-Resource-Policy", "cross-origin");
    res.set(
      "Content-Type",
      file.contentType || file.metadata?.contentType || "application/octet-stream"
    );
    res.set("Cache-Control", "public, max-age=31536000, immutable");
    const stream = bucket.openDownloadStream(fileId);
    stream.on("error", () => res.destroy());
    stream.pipe(res);
  } catch (error) {
    console.error("GET CAR IMAGE ERROR:", error);
    res.status(500).end();
  }
});

router.delete("/:id/images/:imageId", ownerAuth, async (req, res) => {
  try {
    if (
      !mongoose.Types.ObjectId.isValid(req.params.id) ||
      !mongoose.Types.ObjectId.isValid(req.params.imageId)
    ) {
      return res.status(400).json({ message: "Invalid car or image id" });
    }

    const car = await Car.findById(req.params.id);
    if (!car) return res.status(404).json({ message: "Car not found" });

    let image = car.images.find(
      (item) => item.publicId === req.params.imageId
    );
    if (!image) image = car.images.id(req.params.imageId);
    if (!image) return res.status(404).json({ message: "Photo not found" });

    const gridFsId = mongoose.Types.ObjectId.isValid(image.publicId)
      ? new mongoose.Types.ObjectId(image.publicId)
      : null;
    car.images.pull(image._id);
    await car.save();
    if (gridFsId) {
      try {
        await getImageBucket().delete(gridFsId);
      } catch (error) {
        console.error("DELETE CAR IMAGE FILE ERROR:", error.message);
      }
    }

    res.json({ message: "Photo removed", images: car.images });
  } catch (error) {
    console.error("DELETE CAR IMAGE ERROR:", error);
    res.status(500).json({ message: "Unable to remove car photo" });
  }
});

router.put("/:id/images/order", ownerAuth, async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id) || !Array.isArray(req.body.imageIds)) return res.status(400).json({ message: "Provide an ordered list of image ids" });
  const car = await Car.findById(req.params.id);
  if (!car) return res.status(404).json({ message: "Car not found" });
  const ids = req.body.imageIds.map(String);
  if (ids.length !== car.images.length || new Set(ids).size !== ids.length || ids.some((id) => !car.images.some((image) => String(image._id) === id))) return res.status(400).json({ message: "Image order must include each saved photo exactly once" });
  const map = new Map(car.images.map((image) => [String(image._id), image]));
  car.images = ids.map((id) => map.get(id)); await car.save();
  res.json({ images: car.images });
});

// Only owner can edit cars (new)
router.put("/:id", ownerAuth, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid car id" });
    }

    const data = pickCarFields(req.body);
    const problem = validateCar(data, { partial: true });

    if (problem) {
      return res.status(400).json({ message: problem });
    }

    const car = await Car.findById(req.params.id);

    if (!car) {
      return res.status(404).json({ message: "Car not found" });
    }

    car.set(data);
    await car.save();

    res.json(car);
  } catch (error) {
    console.error("UPDATE CAR ERROR:", error);

    if (error.code === 11000) {
      return res.status(400).json({
        message: "A car with this registration number already exists"
      });
    }

    res.status(400).json({ message: "Unable to update car" });
  }
});

// Keep legacy clients from marking stock Sold without a ledger sale.
router.post("/:id/sell", ownerAuth, async (req, res) => {
  res.status(410).json({ message: "This endpoint is retired. Record the complete customer and payment ledger with POST /api/sales." });
});

// Only owner can delete cars
router.delete("/:id", ownerAuth, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid car id" });
    }

    // A car that has a sale record must stay, or the sale loses its car details
    const hasSale = await Sale.exists({ car: req.params.id });

    if (hasSale) {
      return res.status(400).json({
        message: "This car has a sale record and cannot be deleted"
      });
    }

    const carToDelete = await Car.findById(req.params.id);

    if (!carToDelete) {
      return res.status(404).json({ message: "Car not found" });
    }

    const deletedCar = await Car.findByIdAndDelete(req.params.id);
    for (const image of carToDelete.images || []) {
      if (!mongoose.Types.ObjectId.isValid(image.publicId)) continue;
      try {
        await getImageBucket().delete(new mongoose.Types.ObjectId(image.publicId));
      } catch (imageError) {
        console.error("DELETE CAR IMAGE FILE ERROR:", imageError.message);
      }
    }

    res.json({ message: "Car deleted successfully" });
  } catch (error) {
    console.error("DELETE CAR ERROR:", error);
    res.status(500).json({ message: "Unable to delete car" });
  }
});

export default router;

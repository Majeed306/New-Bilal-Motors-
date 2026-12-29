import dotenv from "dotenv";
import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import helmet from "helmet";

import carRoutes from "./routes/carRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import dashboardRoutes from "./routes/dashboardRoutes.js";
import saleRoutes from "./routes/saleRoutes.js";
import followUpRoutes from "./routes/followUpRoutes.js";
import reviewRoutes from "./routes/reviewRoutes.js";
import purchaseRequestRoutes from "./routes/purchaseRequestRoutes.js";
import wishlistRoutes from "./routes/wishlistRoutes.js";
import enquiryRoutes from "./routes/enquiryRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";

dotenv.config();

export function validateRuntimeConfig() {
  if (!process.env.MONGO_URI || !process.env.JWT_SECRET) {
    throw new Error("Configuration error: set MONGO_URI and JWT_SECRET.");
  }

  if (process.env.JWT_SECRET.length < 32) {
    throw new Error("Configuration error: JWT_SECRET must be at least 32 characters long.");
  }

  if (process.env.NODE_ENV === "production" && !process.env.CLIENT_ORIGIN?.trim()) {
    throw new Error("Configuration error: CLIENT_ORIGIN must be set in production.");
  }
}

export const app = express();

if (process.env.TRUST_PROXY === "true") app.set("trust proxy", 1);

app.use(helmet());

const allowedOrigins = (process.env.CLIENT_ORIGIN || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins.length > 0 ? allowedOrigins : ["http://localhost:5173"]
  })
);

app.use(express.json({ limit: "100kb" }));

app.get("/", (req, res) => {
  res.send("Bilal Motors API is running!");
});

app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    database: mongoose.connection.readyState === 1 ? "connected" : "disconnected"
  });
});

app.use("/api/cars", carRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/sales", saleRoutes);
app.use("/api/follow-ups", followUpRoutes);
app.use("/api/reviews", reviewRoutes);
app.use("/api/purchase-requests", purchaseRequestRoutes);
app.use("/api/wishlist", wishlistRoutes);
app.use("/api/enquiries", enquiryRoutes);
app.use("/api/notifications", notificationRoutes);

app.use("/api", (req, res) => {
  res.status(404).json({ message: "API route not found" });
});

app.use((error, req, res, next) => {
  if (error.type === "entity.parse.failed") {
    return res.status(400).json({ message: "Invalid JSON in request" });
  }

  if (error.type === "entity.too.large") {
    return res.status(413).json({ message: "Request body is too large" });
  }

  console.error("UNHANDLED ERROR:", error);
  res.status(500).json({ message: "Something went wrong on the server" });
});

export default app;

import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import helmet from "helmet";
import dotenv from "dotenv";

import carRoutes from "./routes/carRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import dashboardRoutes from "./routes/dashboardRoutes.js";
import saleRoutes from "./routes/saleRoutes.js";
import followUpRoutes from "./routes/followUpRoutes.js";

dotenv.config();

if (!process.env.MONGO_URI || !process.env.JWT_SECRET) {
  console.error("Configuration error: set MONGO_URI and JWT_SECRET in server/.env");
  process.exit(1);
}

if (process.env.JWT_SECRET.length < 32) {
  console.error("Configuration error: JWT_SECRET must be at least 32 characters long.");
  process.exit(1);
}

const app = express();

// Security headers
app.use(helmet());

// CORS: restrict to the real website in production
const allowedOrigins = (process.env.CLIENT_ORIGIN || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins.length > 0 ? allowedOrigins : true
  })
);

app.use(express.json({ limit: "100kb" }));

// Health check (useful for hosting services and uptime monitors)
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

// Unknown API route
app.use("/api", (req, res) => {
  res.status(404).json({ message: "API route not found" });
});

// Last-resort error handler (bad JSON, unexpected crashes)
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

const PORT = process.env.PORT || 5000;

try {
  await mongoose.connect(process.env.MONGO_URI);
  console.log("MongoDB Connected Successfully!");

  const server = app.listen(PORT, () => {
    console.log(`Bilal Motors server running on port ${PORT}`);
  });

  const shutdown = async () => {
    server.close();
    await mongoose.disconnect();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
} catch (error) {
  console.error("MongoDB Connection Error:", error.message);
  process.exit(1);
}

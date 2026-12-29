import dotenv from "dotenv";
import mongoose from "mongoose";
import app, { validateRuntimeConfig } from "./app.js";

dotenv.config();
validateRuntimeConfig();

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

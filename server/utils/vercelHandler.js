import mongoose from "mongoose";
import app, { validateRuntimeConfig } from "../app.js";

let connectionPromise;

export function restoreApiRequestUrl(req) {
  const requestUrl = new URL(req.url || "/", "http://localhost");
  const apiPath = requestUrl.searchParams.get("__apiPath");

  if (apiPath !== null) {
    requestUrl.searchParams.delete("__apiPath");
    req.url = `/api/${apiPath.replace(/^\/+/, "")}${requestUrl.search}`;
  }
}

async function ensureDatabaseConnection() {
  validateRuntimeConfig();

  if (mongoose.connection.readyState === 1) return;

  if (!connectionPromise) {
    connectionPromise = mongoose.connect(process.env.MONGO_URI).catch((error) => {
      connectionPromise = undefined;
      throw error;
    });
  }

  await connectionPromise;
}

export default async function handler(req, res) {
  restoreApiRequestUrl(req);
  try {
    await ensureDatabaseConnection();
  } catch (error) {
    console.error("API startup error:", error.message);
    return res.status(503).json({ message: "API is not configured or the database is unavailable." });
  }

  return app(req, res);
}

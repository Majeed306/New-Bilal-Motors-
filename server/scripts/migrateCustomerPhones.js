import dotenv from "dotenv";
import mongoose from "mongoose";
import User from "../models/User.js";
import { canonicalPhone } from "../utils/phone.js";

dotenv.config();
if (!process.env.MONGO_URI) throw new Error("Set MONGO_URI in server/.env");
await mongoose.connect(process.env.MONGO_URI);
const customers = await User.find({ role: "customer", phone: { $nin: [null, ""] } }).select("phone phoneNormalized name");
const groups = new Map();
for (const user of customers) {
  const normalized = canonicalPhone(user.phone);
  if (!normalized) continue;
  const group = groups.get(normalized) || [];
  group.push(user); groups.set(normalized, group);
}
const conflicts = [...groups].filter(([, users]) => users.length > 1);
if (conflicts.length) {
  console.error("Phone duplicates need manual customer review before migration:");
  for (const [phone, users] of conflicts) console.error(phone, users.map((u) => `${u.name} (${u._id})`).join("; "));
  process.exitCode = 1;
} else {
  for (const [phone, users] of groups) await User.updateOne({ _id: users[0]._id }, { $set: { phoneNormalized: phone } });
  console.log(`Normalized ${groups.size} customer phone numbers.`);
}
await mongoose.disconnect();

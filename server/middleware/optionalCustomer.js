import jwt from "jsonwebtoken";
import User from "../models/User.js";

export default async function optionalCustomer(req, _res, next) {
  req.reviewCustomer = null;
  try {
    const header = req.headers.authorization || "";
    if (!header.startsWith("Bearer ")) return next();
    const decoded = jwt.verify(header.slice(7), process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select("name role accountType tokenVersion").lean();
    if (user?.role === "customer" && (decoded.ver ?? 0) === (user.tokenVersion || 0)) req.reviewCustomer = user;
  } catch { /* Guests can still submit a review without an account name. */ }
  next();
}

import jwt from "jsonwebtoken";
import User from "../models/User.js";

// Does not block anyone. Sets req.isOwner = true only when a valid owner
// token is sent, so one route can show different data to public and owner.
const optionalOwner = async (req, res, next) => {
  req.isOwner = false;

  try {
    const authHeader = req.headers.authorization;

    if (authHeader && authHeader.startsWith("Bearer ")) {
      const decoded = jwt.verify(authHeader.split(" ")[1], process.env.JWT_SECRET);
      if (decoded.role === "owner") {
        const user = await User.findById(decoded.id).select("role tokenVersion").lean();
        req.isOwner = Boolean(user && user.role === "owner" && (decoded.ver ?? 0) === (user.tokenVersion || 0));
      }
    }
  } catch {
    req.isOwner = false;
  }

  next();
};

export default optionalOwner;

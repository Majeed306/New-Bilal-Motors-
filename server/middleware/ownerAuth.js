
import jwt from "jsonwebtoken";
import User from "../models/User.js";

const ownerAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        message: "Please login first"
      });
    }

    const token = authHeader.split(" ")[1];

    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET
    );

    const user = await User.findById(decoded.id).select("role tokenVersion");
    if (!user || (decoded.ver ?? 0) !== (user.tokenVersion || 0)) {
      return res.status(401).json({ message: "Session expired. Please login again." });
    }
    if (user.role !== "owner") {
      return res.status(403).json({
        message: "Only owner can perform this action"
      });
    }

    req.user = { ...decoded, role: user.role };

    next();

  } catch (error) {
    return res.status(401).json({
      message: "Invalid or expired token"
    });
  }
};

export default ownerAuth;

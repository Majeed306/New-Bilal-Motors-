import jwt from "jsonwebtoken";

// Does not block anyone. Sets req.isOwner = true only when a valid owner
// token is sent, so one route can show different data to public and owner.
const optionalOwner = (req, res, next) => {
  req.isOwner = false;

  try {
    const authHeader = req.headers.authorization;

    if (authHeader && authHeader.startsWith("Bearer ")) {
      const decoded = jwt.verify(authHeader.split(" ")[1], process.env.JWT_SECRET);
      req.isOwner = decoded.role === "owner";
    }
  } catch {
    req.isOwner = false;
  }

  next();
};

export default optionalOwner;

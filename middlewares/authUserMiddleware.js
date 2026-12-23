import jwt from "jsonwebtoken";
import { redisClient } from "../config/redis.js";

const authUserMiddleware = async (req, res, next) => {
  try {
    const token = req.cookies?.token;
    if (!token) {
      return res.status(401).json({ message: "You need to login first" });
    }

    const blockedToken = await redisClient.get(`blocklist:${token}`);
    if (blockedToken) {
      return res.status(401).json({ message: "Please login again" });
    }

    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = payload.id;
    req.token = token;
    req.tokenPayload = payload;
    return next();
  } catch (error) {
    if (error.name === "JsonWebTokenError" || error.name === "TokenExpiredError") {
      return res.status(401).json({ message: "Invalid or expired token. Please login again." });
    }
    console.error("Authentication middleware error:", error);
    return res.status(503).json({ message: "Authentication service is temporarily unavailable" });
  }
};

export default authUserMiddleware;

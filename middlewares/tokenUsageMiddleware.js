import { redisClient } from "../config/redis.js";

const tokenUsageMiddleware = async (req, res, next) => {
  try {
    const key = `token-usage:${req.userId}`;
    const tokenUsed = Number(await redisClient.get(key) || 0);
    const tokenLimit = Number(process.env.TOKEN_LIMIT || 10000);

    if (tokenUsed >= tokenLimit) {
      const remainingTime = await redisClient.ttl(key);
      return res.status(429).json({
        message: "Token limit reached. Please try again after the window resets.",
        tokenUsed,
        tokenLimit,
        retryAfter: Math.max(remainingTime, 0),
      });
    }

    req.tokenUsageKey = key;
    next();
  } catch (error) {
    console.error("Token usage middleware error:", error);
    return res.status(503).json({
      message: "Usage service is temporarily unavailable. Please try again.",
    });
  }
};

export default tokenUsageMiddleware;

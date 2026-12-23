import { redisClient } from "../config/redis.js";

export const addChatTokenUsage = async (chat, usage) => {
  chat.usage.promptTokens += usage.promptTokens || 0;
  chat.usage.completionTokens += usage.completionTokens || 0;
  chat.usage.totalTokens += usage.totalTokens || 0;
  await chat.save();
};

export const addRedisTokenUsage = async (key, totalTokens) => {
  if (!Number.isFinite(totalTokens) || totalTokens < 0) {
    throw new Error("Invalid token usage value");
  }

  const tokenUsed = await redisClient.incrBy(key, totalTokens);
  if (tokenUsed === totalTokens) {
    await redisClient.expire(
      key,
      Number(process.env.TOKEN_WINDOW_SECONDS || 18000)
    );
  }
  return tokenUsed;
};

export const resetUsageIfNeeded = async (user) => {
  const now = new Date();
  if (!user.usage.resetAt || now >= user.usage.resetAt) {
    const windowSeconds = Number(process.env.TOKEN_WINDOW_SECONDS || 18000);
    user.usage.tokenUsed = 0;
    user.usage.resetAt = new Date(now.getTime() + windowSeconds * 1000);
  }
};

export const addUserTokenUsage = async (user, totalTokens) => {
  if (!Number.isFinite(totalTokens) || totalTokens < 0) {
    throw new Error("Invalid token usage value");
  }
  await resetUsageIfNeeded(user);
  user.usage.tokenUsed += totalTokens;
  user.usage.totalTokenUsed += totalTokens;
  await user.save();
};

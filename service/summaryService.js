import Chat from "../model/chatSchema.js";
import Message from "../model/messageSchema.js";
import User from "../model/userSchema.js";
import { generateAIResponse } from "./openRouterService.js";
import { addUserTokenUsage } from "../utils/userUsage.js";
import { addRedisTokenUsage } from "../utils/tokenUsage.js";

const SUMMARY_CHUNK_SIZE = 20;

export const updateSummaryIfNeeded = async (chatId) => {
  const chat = await Chat.findById(chatId);
  if (!chat) return;

  const unsummarizedCount =
    chat.messageCount - chat.summarizedTillMessageNumber;
  if (unsummarizedCount < SUMMARY_CHUNK_SIZE) return;

  const messagesToSummarize = await Message.find({ chatId: chat._id })
    .sort({ createdAt: 1, _id: 1 })
    .skip(chat.summarizedTillMessageNumber)
    .limit(SUMMARY_CHUNK_SIZE);

  if (messagesToSummarize.length < SUMMARY_CHUNK_SIZE) return;

  const summaryMessages = [
    {
      role: "system",
      content: "Summarize the conversation. Preserve important context, user goals, decisions, and unresolved questions. Do not invent information.",
    },
    {
      role: "user",
      content: `Previous summary: ${chat.summary || "No previous summary yet."}`,
    },
    ...messagesToSummarize.map((message) => ({
      role: message.role,
      content: message.content,
    })),
    {
      role: "user",
      content: "Summarize the conversation above.",
    },
  ];

  const { aiReply, usage } = await generateAIResponse({
    model: chat.model,
    messages: summaryMessages,
  });

  chat.summary = aiReply;
  chat.summaryUpdatedAt = new Date();
  chat.summarizedTillMessageNumber += messagesToSummarize.length;
  chat.usage.promptTokens += usage.promptTokens;
  chat.usage.completionTokens += usage.completionTokens;
  chat.usage.totalTokens += usage.totalTokens;
  await chat.save();

  const user = await User.findById(chat.userId);
  if (user) {
    await addUserTokenUsage(user, usage.totalTokens);
  }

  await addRedisTokenUsage(`token-usage:${chat.userId}`, usage.totalTokens);
};

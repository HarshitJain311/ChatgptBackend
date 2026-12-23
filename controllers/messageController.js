import Chat from "../model/chatSchema.js";
import Message from "../model/messageSchema.js";
import mongoose from "mongoose";
import { generateAIResponse } from "../service/openRouterService.js";
import { buildMessagesForAI } from "../utils/chatContext.js";
import { addUserTokenUsage } from "../utils/userUsage.js";
import { addChatTokenUsage, addRedisTokenUsage } from "../utils/tokenUsage.js";
import { updateSummaryIfNeeded } from "../service/summaryService.js";

export const getMessage = async (req, res) => {
  try {
    const { chatId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(chatId)) {
      return res.status(400).json({ message: "Invalid chat id" });
    }

    const chat = await Chat.findOne({ _id: chatId, userId: req.user._id });
    if (!chat) {
      return res.status(404).json({ message: "Chat not found" });
    }

    const messages = await Message.find({ chatId: chat._id })
      .sort({ createdAt: 1, _id: 1 });

    return res.status(200).json({
      message: "Messages retrieved successfully",
      msg: messages,
    });
  } catch (error) {
    console.error("Get messages error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

export const sendMessage = async (req, res) => {
  let createdChat = null;

  try {
    const { chatId } = req.params;
    const { content, model } = req.body ?? {};

    if (typeof content !== "string" || !content.trim()) {
      return res.status(400).json({
        message: "Message content must be a non-empty string",
      });
    }

    const cleanContent = content.trim();
    if (cleanContent.length > 20000) {
      return res.status(400).json({
        message: "Message content cannot exceed 20,000 characters",
      });
    }

    let chat;
    if (chatId) {
      if (!mongoose.Types.ObjectId.isValid(chatId)) {
        return res.status(400).json({ message: "Invalid chat id" });
      }

      chat = await Chat.findOne({ _id: chatId, userId: req.user._id });
      if (!chat) {
        return res.status(404).json({ message: "Chat not found" });
      }
    } else {
      if (typeof model !== "string" || !model.trim()) {
        return res.status(400).json({
          message: "A valid model is required when starting a new chat",
        });
      }

      chat = await Chat.create({
        userId: req.user._id,
        model: model.trim(),
        topic: cleanContent.slice(0, 40),
      });
      createdChat = chat;
    }

    const oldMessages = await Message.find({ chatId: chat._id })
      .sort({ createdAt: 1, _id: 1 })
      .skip(chat.summarizedTillMessageNumber);

    const messagesForAI = buildMessagesForAI({
      chat,
      oldMessages,
      currentMessage: cleanContent,
    });

    const { aiReply, usage } = await generateAIResponse({
      model: chat.model,
      messages: messagesForAI,
    });

    const userMessage = await Message.create({
      chatId: chat._id,
      role: "user",
      content: cleanContent,
      userId: req.user._id,
    });

    const assistantMessage = await Message.create({
      chatId: chat._id,
      role: "assistant",
      content: aiReply,
      userId: req.user._id,
      usage,
    });

    chat.messageCount += 2;
    if (chat.topic === "New Chat") {
      chat.topic = cleanContent.slice(0, 40);
    }

    await addChatTokenUsage(chat, usage);
    await addUserTokenUsage(req.user, usage.totalTokens);
    const tokenUsed = await addRedisTokenUsage(
      req.tokenUsageKey,
      usage.totalTokens
    );

    // Summary generation is background work; it must not delay the chat response.
    updateSummaryIfNeeded(chat._id).catch((error) => {
      console.error("Conversation summary update failed:", error);
    });

    return res.status(201).json({
      message: "Message sent successfully",
      chatId: chat._id,
      reply: aiReply,
      usage,
      tokenUsed,
      tokenLimit: Number(process.env.TOKEN_LIMIT || 10000),
      userMessage,
      assistantMessage,
    });
  } catch (error) {
    console.error("Send message error:", error);

    // Avoid leaving a newly-created empty chat if the AI call failed.
    if (createdChat) {
      try {
        const messageExists = await Message.exists({ chatId: createdChat._id });
        if (!messageExists) {
          await Chat.deleteOne({ _id: createdChat._id });
        }
      } catch (cleanupError) {
        console.error("Failed to clean up empty chat:", cleanupError);
      }
    }

    return res.status(500).json({ message: "Internal server error" });
  }
};

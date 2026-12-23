import "dotenv/config";
import express from "express";
import connectDB from "./config/database.js";
import { connectRedis } from "./config/redis.js";
import userRouter from "./routes/userRouter.js";
import messageRouter from "./routes/messageRouter.js";
import cookieParser from "cookie-parser";
import chatRouter from "./routes/chatRouter.js";
import cors from "cors";

const requiredEnv = ["MONGO_URL", "JWT_SECRET", "OPENROUTER_API_KEY", "REDIS_URL"];
for (const key of requiredEnv) {
  if (!process.env[key]?.trim()) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
}

const port = Number(process.env.PORT || 3000);
const tokenLimit = Number(process.env.TOKEN_LIMIT || 10000);
const tokenWindowSeconds = Number(process.env.TOKEN_WINDOW_SECONDS || 18000);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be a valid TCP port");
}
if (!Number.isInteger(tokenLimit) || tokenLimit < 1) {
  throw new Error("TOKEN_LIMIT must be a positive integer");
}
if (!Number.isInteger(tokenWindowSeconds) || tokenWindowSeconds < 1) {
  throw new Error("TOKEN_WINDOW_SECONDS must be a positive integer");
}
if (process.env.JWT_SECRET.length < 32) {
  throw new Error("JWT_SECRET must be at least 32 characters long");
}

const app = express();

app.use(cors({
  origin: "http://localhost:5173",
  credentials: true,
}));
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

app.use("/user", userRouter);
app.use("/msg", messageRouter);
app.use("/chat", chatRouter);

const startServer = async () => {
  try {
    await connectDB();
    await connectRedis();
    app.listen(port, () => {
      console.log(`Server listening on port ${port}`);
    });
  } catch (error) {
    console.error("Server startup failed:", error);
    process.exit(1);
  }
};

startServer();

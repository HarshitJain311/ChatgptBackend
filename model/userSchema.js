import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
  },
  age: {
    type: Number,
    min: 10,
    max: 100,
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
  },
  password: {
    type: String,
    required: true,
  },
  usage: {
    tokenUsed: {
      type: Number,
      default: 0,
    },
    tokenLimit: {
      type: Number,
      default: () => Number(process.env.TOKEN_LIMIT || 10000),
    },
    resetAt: {
      type: Date,
      default: () => new Date(
        Date.now() + Number(process.env.TOKEN_WINDOW_SECONDS || 18000) * 1000
      ),
    },
    totalTokenUsed: {
      type: Number,
      default: 0,
    },
  },
}, { timestamps: true });

const User = mongoose.models.User || mongoose.model("User", userSchema);
export default User;

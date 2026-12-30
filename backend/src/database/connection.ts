import mongoose from "mongoose";
import { env } from "../config/env";

export const connectDB = async (): Promise<void> => {
  try {
    await mongoose.connect(env.mongoUri, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log("Database connected");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Connection failed";
    console.error("Database connection failed:", message);
    process.exit(1);
  }
};
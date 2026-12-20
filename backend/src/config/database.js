import mongoose from "mongoose";
import { env } from "./env.js";

export async function connectMongo(uri = env.mongoUri) {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
    console.log("MongoDB connected");
}

export async function disconnectMongo() {
    await mongoose.disconnect();
}
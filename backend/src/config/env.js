import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

dotenv.config({ path: path.resolve(__dirname, "../../../.env") });

const toPositiveInt = (value, fallback) => {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : fallback;
};

export const env = Object.freeze({
  nodeEnv: process.env.NODE_ENV || "development",
  port: toPositiveInt(process.env.PORT, 5000),
  trustProxy: Number.isInteger(Number(process.env.TRUST_PROXY)) ? Number(process.env.TRUST_PROXY) : 0,
  clientOrigin: process.env.CLIENT_ORIGIN || "http://localhost:5173",

  limits: Object.freeze({
    maxFiles: 5,
    maxFileSizeBytes: 10 * 1024 * 1024,
    maxPagesPerPdf: 200,
    maxQuestionChars: 1000,
  }),

  workspaceIdleMs: toPositiveInt(process.env.WORKSPACE_IDLE_MINUTES, 30) * 60 * 1000,

  groq: Object.freeze({
    apiKey: process.env.GROQ_API_KEY || "",
    chatModel:
      process.env.GROQ_LLM_MODEL ||
      process.env.LLM_MODEL ||
      "llama-3.3-70b-versatile",
  }),

  openai: Object.freeze({
    apiKey: process.env.OPENAI_API_KEY || "",
    embeddingModel: process.env.OPENAI_EMBEDDING_MODEL || "text-embedding-3-small",
  }),

  rag: Object.freeze({
    chunkSize: 1000,
    chunkOverlap: 150,
    topK: 4,
    minScore: 0.25,
  }),

  mongoUri: process.env.MONGO_URI || "",
  workspaceStore: process.env.WORKSPACE_STORE === "mongo" ? "mongo" : "memory",
});

export function assertEnv() {
  if (!env.groq.apiKey) {
    throw new Error("GROQ_API_KEY is missing.");
  }
  if (env.workspaceStore === "mongo" && !env.mongoUri) {
    throw new Error("WORKSPACE_STORE=mongo needs MONGO_URI in the .env file.");
  }
}

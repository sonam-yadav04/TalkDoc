import express from "express";
import helmet from "helmet";
import cors from "cors";
import { rateLimit } from "express-rate-limit"; 
import multer from "multer";
import { env } from "./config/env.js";
import documentRoutes from "./routes/document.routes.js";
import { AppError } from "./utils/AppError.js"
import chatRoutes from  "./routes/chat.routes.js"
import workspaceRoutes from "./routes/workspace.route.js";

const app = express();
if (env.trustProxy > 0) app.set("trust proxy", env.trustProxy);
app.use(helmet());

app.use(
  cors({
    origin: env.clientOrigin,
    methods: ["GET", "POST", "DELETE"],
    allowedHeaders: ["Content-Type", "x-workspace-id", "x-workspace-token"],
  })
);
app.use(express.json({ limit: "10kb" }));

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});
app.use(
  "/api",
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 200,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    handler: (_req, res) =>
      res.status(429).json({
        error: { code: "RATE_LIMITED", message: "Too many requests. Please slow down and try again shortly." },
      }),
  })
);

app.use("/api/documents", documentRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/workspace", workspaceRoutes);

app.use((_req, res) => {
  res.status(404).json({ error: { code: "NOT_FOUND", message: "Route not found." } });
});


app.use((err, req, res, next) => {
  let status = 500;
  let code = "INTERNAL_ERROR";
  let message = "Something went wrong. Please try again.";

  if (err instanceof AppError) {
    ({ status, code, message } = err);
  }

  else if (err instanceof multer.MulterError) {
    status = err.code === "LIMIT_FILE_SIZE" ? 413 : 400;
    code = err.code;
    message =
      err.code === "LIMIT_FILE_SIZE"
        ? `Each PDF must be ${env.limits.maxFileSizeBytes / (1024 * 1024)} MB or smaller.`
        : err.code === "LIMIT_FILE_COUNT"
          ? `You can upload at most ${env.limits.maxFiles} PDFs at once.`
          : "Invalid upload request.";
  } else if (err.type === "entity.parse.failed") {
    status = 400;
    code = "INVALID_JSON";
    message = "Request body is not valid JSON.";
  } else if (err.type === "entity.too.large") {
    status = 413;
    code = "BODY_TOO_LARGE";
    message = "request body is too large"

  } else if (Number.isInteger(err.status) && err.status >= 400 && err.status < 500) {
    status = err.status;
    code = "Bad_REQUEST";
    message = "invalid request"

  }

  console.error(`[error] ${req.method} ${req.path} -> ${status} ${err.name}: ${err.message}`);

  res.status(status).json({ error: { code, message } });
});

export default app;
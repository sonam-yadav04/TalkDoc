import express from "express";
import cors from "cors";
import documentRoutes from "./routes/document.routes.js";

const app = express();

app.use(cors());
app.use(express.json());

app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "TalkDoc API is running",
  });
});

app.use("/api/documents", documentRoutes);

app.use((err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  const status = err?.status >= 400 && err?.status < 500 ? err.status : 500;
  const message =
    status === 400 ? "Invalid request payload." : "Internal server error.";

  return res.status(status).json({
    success: false,
    message,
  });
});

export default app;

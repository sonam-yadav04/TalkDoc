import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { requireWorkspace } from "../middleware/auth.middleware.js";
import { chat } from "../controllers/chat.controller.js";

const router = Router();

const chatLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  handler: (_req, res) =>
    res.status(429).json({
      error: { code: "CHAT_RATE_LIMITED", message: "You are asking too fast. Please wait a moment and try again." },
    }),
});

router.post("/", chatLimiter, requireWorkspace, chat);

export default router;
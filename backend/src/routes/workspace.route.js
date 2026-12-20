import { Router } from "express";
import { requireWorkspace } from "../middleware/auth.middleware.js";
import { deleteMyWorkspace } from "../controllers/workspace.controller.js";

const router = Router();

router.delete("/", requireWorkspace, deleteMyWorkspace);

export default router;
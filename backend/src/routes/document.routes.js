import { Router } from "express";
import uploadPdfMiddleware from "../middleware/upload.middleware.js";
import { optionalWorkspace, requireWorkspace } from "../middleware/auth.middleware.js";
import { uploadDocuments, listMyDocuments, deleteDocument } from "../controllers/document.controller.js";

const router = Router();

router.post("/upload", optionalWorkspace, uploadPdfMiddleware, uploadDocuments);
router.get("/", requireWorkspace, listMyDocuments);
router.delete("/:docId", requireWorkspace, deleteDocument);

export default router;
import { Router } from "express";
import uploadPdfMiddleware from "../middleware/upload.middleware.js";
import { uploadDocuments } from "../controllers/document.controller.js";

const router = Router();

router.post("/upload", uploadPdfMiddleware, uploadDocuments);

export default router;

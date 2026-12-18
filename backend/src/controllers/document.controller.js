import { hasPdfSignature } from "../middleware/upload.middleware.js";

export function uploadDocuments(req, res) {
  try {
    const files = Array.isArray(req.files) ? req.files : [];

    if (files.length === 0) {
      return res.status(400).json({
        success: false,
        message: "At least one PDF file is required.",
      });
    }

    const hasInvalidFile = files.some((file) => !hasPdfSignature(file.buffer));
    if (hasInvalidFile) {
      return res.status(400).json({
        success: false,
        message: "Only valid PDF files are allowed.",
      });
    }

    const uploadedFiles = files.map((file) => ({
      filename: file.originalname,
      size: file.size,
    }));

    return res.status(200).json({
      success: true,
      files: uploadedFiles,
    });
  } catch {
    return res.status(500).json({
      success: false,
      message: "Failed to process uploaded documents.",
    });
  }
}

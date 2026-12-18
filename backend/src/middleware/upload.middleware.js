import multer from "multer";

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_FILES = 5;
const PDF_SIGNATURE = Buffer.from("%PDF-", "ascii");

const MULTER_ERROR_MESSAGES = {
  LIMIT_FILE_SIZE: "Each file must be 10 MB or smaller.",
  LIMIT_FILE_COUNT: "A maximum of 5 files is allowed per request.",
  LIMIT_UNEXPECTED_FILE: "Too many files (max 5) or unexpected upload field.",
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: MAX_FILES,
  },
});

export function hasPdfSignature(buffer) {
  return (
    Buffer.isBuffer(buffer) &&
    buffer.length >= PDF_SIGNATURE.length &&
    buffer.subarray(0, PDF_SIGNATURE.length).equals(PDF_SIGNATURE)
  );
}

const parseMultipartFiles = upload.array("files", MAX_FILES);

export function uploadPdfMiddleware(req, res, next) {
  parseMultipartFiles(req, res, (err) => {
    if (err) {
      if (err instanceof multer.MulterError) {
        const message =
          MULTER_ERROR_MESSAGES[err.code] || "Invalid file upload request.";
        return res.status(400).json({ success: false, message });
      }

      return res.status(500).json({
        success: false,
        message: "Failed to process file upload.",
      });
    }

    const files = Array.isArray(req.files) ? req.files : [];
    const hasInvalidFile = files.some((file) => !hasPdfSignature(file.buffer));

    if (hasInvalidFile) {
      return res.status(400).json({
        success: false,
        message: "Only valid PDF files are allowed.",
      });
    }

    return next();
  });
}

export default uploadPdfMiddleware;

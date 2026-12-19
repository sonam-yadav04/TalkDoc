import multer from "multer";
import rateLimit from "express-rate-limit";
import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";

const FIELD_NAME = "files"; // must match formData.append("files", file) in React
const UPLOADS_PER_WINDOW = 10;
const MAX_CONCURRENT_UPLOADS = 3;
const PDF_SIGNATURE = Buffer.from("%PDF-", "ascii");

// 1. Upload-specific rate limit (stricter than the global one in app.js).
const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: UPLOADS_PER_WINDOW,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  handler: (_req, res) =>
    res.status(429).json({
      error: { code: "UPLOAD_RATE_LIMITED", message: "Too many uploads. Please wait a few minutes and try again." },
    }),
});

// 2. Cap simultaneous uploads so concurrent 50 MB requests can't exhaust RAM.
let inFlight = 0;
function limitConcurrentUploads(_req, res, next) {
  if (inFlight >= MAX_CONCURRENT_UPLOADS) {
    res.set("Retry-After", "5");
    return next(
      new AppError(503, "SERVER_BUSY", "The server is busy processing other uploads. Please try again in a moment.")
    );
  }
  inFlight += 1;
  let released = false;
  const release = () => {
    if (!released) {
      released = true;
      inFlight -= 1;
    }
  };
  res.on("close", release); // fires on normal finish AND aborted connections
  next();
}

// 3 + 4. Multer in memory with hard limits and an early type filter.
const receiveFiles = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.limits.maxFileSizeBytes,
    files: env.limits.maxFiles,
    fields: 5,
    fieldSize: 1024,
    parts: env.limits.maxFiles + 5,
  },
  fileFilter: (_req, file, cb) => {
    const looksLikePdf = file.mimetype === "application/pdf" && /\.pdf$/i.test(file.originalname);
    if (!looksLikePdf) {
      return cb(new AppError(415, "UNSUPPORTED_FILE_TYPE", "Only PDF files are allowed."));
    }
    cb(null, true);
  },
}).array(FIELD_NAME, env.limits.maxFiles);

function sanitizeFilename(name) {
  const base = String(name ?? "").split(/[\\/]/).pop();
  const cleaned = base.replace(/[\u0000-\u001f\u007f<>:"|?*]/g, "").trim().slice(0, 100);
  return cleaned || "document.pdf";
}

// 5. Check the real bytes, not just what the client claims.
function validatePdfFiles(req, _res, next) {
  const files = req.files;
  if (!Array.isArray(files) || files.length === 0) {
    return next(new AppError(400, "NO_FILE", "Please attach at least one PDF."));
  }

  for (const file of files) {
    const startsLikePdf =
      file.buffer.length > PDF_SIGNATURE.length &&
      file.buffer.subarray(0, PDF_SIGNATURE.length).equals(PDF_SIGNATURE);

    if (!startsLikePdf) {
      return next(new AppError(400, "INVALID_PDF", "One of the files is not a valid PDF."));
    }
    file.safeName = sanitizeFilename(file.originalname);
  }
  next();
}

// Express accepts an array of middlewares, so the route file doesn't change.
export default [uploadLimiter, limitConcurrentUploads, receiveFiles, validatePdfFiles];
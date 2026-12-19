import { PDFParse } from "pdf-parse";
import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";

const PARSE_TIMEOUT_MS = 30_000;

// Give up if a (possibly malicious) PDF takes too long to parse.
function withTimeout(promise, ms) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new AppError(422, "PDF_TIMEOUT", "This PDF took too long to read.")), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/**
 * Read the text of a PDF, page by page (page numbers are needed for citations).
 * @param {Buffer} buffer
 * @param {{ maxPages?: number }} [options]
 * @returns {Promise<{ totalPages: number, pages: { pageNumber: number, text: string }[] }>}
 */
export async function extractPdfText(buffer, { maxPages = env.limits.maxPagesPerPdf } = {}) {
  const parser = new PDFParse({ data: buffer });

  try {

    const info = await withTimeout(parser.getInfo(), PARSE_TIMEOUT_MS);
    if (info.total > maxPages) {
      throw new AppError(422, "PDF_TOO_LONG", `A PDF can have at most ${maxPages} pages.`);
    }

    const result = await withTimeout(parser.getText(), PARSE_TIMEOUT_MS);

    const pages = result.pages
      .map((page) => ({ pageNumber: page.num, text: (page.text ?? "").trim() }))
      .filter((page) => page.text.length > 0);

    if (pages.length === 0) {
      throw new AppError(
        422,
        "PDF_NO_TEXT",
        "This PDF has no readable text. Scanned or image-only PDFs are not supported yet."
      );
    }

    return { totalPages: info.total, pages };
  } catch (error) {
    if (error instanceof AppError) throw error;
    if (error?.name === "PasswordException") {
      throw new AppError(422, "PDF_PASSWORD_PROTECTED", "Password-protected PDFs are not supported.");
    }
    throw new AppError(422, "PDF_UNREADABLE", "Could not read this PDF. It may be damaged.");
  } finally {
    await parser.destroy().catch(() => {});
  }
}
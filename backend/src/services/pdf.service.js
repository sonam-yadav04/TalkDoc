import { PDFParse } from "pdf-parse";

const PDF_SIGNATURE = Buffer.from("%PDF-", "ascii");

export async function extractPdfText(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new Error("A non-empty PDF buffer is required.");
  }

  if (
    buffer.length < PDF_SIGNATURE.length ||
    !buffer.subarray(0, PDF_SIGNATURE.length).equals(PDF_SIGNATURE)
  ) {
    throw new Error("Invalid or unreadable PDF file.");
  }

  const parser = new PDFParse({ data: buffer });
  let result;

  try {
    result = await parser.getText({ pageJoiner: "" });
  } catch (error) {
    if (error?.name === "PasswordException") {
      throw new Error("Password-protected PDFs are not supported.");
    }
    throw new Error("Unable to extract readable text from the PDF.");
  } finally {
    await parser.destroy().catch(() => {});
  }

  const pages = Array.isArray(result?.pages)
    ? result.pages.map((page) => ({
        pageNumber: page.num,
        text: (page.text ?? "").trim(),
      }))
    : [];

  const text = pages
    .map((page) => page.text)
    .filter(Boolean)
    .join("\n\n");

  if (!text) {
    throw new Error("The PDF does not contain extractable text.");
  }

  return {
    text,
    totalPages: result?.total ?? pages.length,
    pages,
  };
}

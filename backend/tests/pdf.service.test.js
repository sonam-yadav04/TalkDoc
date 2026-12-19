import test from "node:test";
import assert from "node:assert/strict";
import PDFDocument from "pdfkit";
import { extractPdfText } from "../src/services/pdf.service.js";

function makePdf(pageTexts) {
  return new Promise((resolve) => {
    const doc = new PDFDocument();
    const chunks = [];
    doc.on("data", (c) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    pageTexts.forEach((text, i) => {
      if (i > 0) doc.addPage();
      if (text) doc.text(text);
    });
    doc.end();
  });
}

test("reads text page by page with page numbers", async () => {
  const pdf = await makePdf(["Hello page one", "Second page text"]);
  const { totalPages, pages } = await extractPdfText(pdf);
  assert.equal(totalPages, 2);
  assert.equal(pages[0].pageNumber, 1);
  assert.ok(pages[0].text.includes("Hello page one"));
  assert.equal(pages[1].pageNumber, 2);
});

test("rejects PDFs with too many pages", async () => {
  const pdf = await makePdf(["a", "b", "c"]);
  await assert.rejects(() => extractPdfText(pdf, { maxPages: 2 }), { code: "PDF_TOO_LONG" });
});

test("rejects PDFs with no readable text", async () => {
  const pdf = await makePdf([""]);
  await assert.rejects(() => extractPdfText(pdf), { code: "PDF_NO_TEXT" });
});

test("rejects a fake PDF that only starts with %PDF-", async () => {
  const fake = Buffer.from("%PDF-1.4 this is not really a pdf at all");
  await assert.rejects(() => extractPdfText(fake), { code: "PDF_UNREADABLE" });
});
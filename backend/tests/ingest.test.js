import test from "node:test";
import assert from "node:assert/strict";
import PDFDocument from "pdfkit";
import { ingestFiles } from "../src/services/ingest.service.js";
import { InMemoryVectorRepo } from "../src/services/vectorStore.service.js";
import { createWorkspace, listDocuments, deleteWorkspace } from "../src/services/workSpace.service.js";
import { FakeEmbeddings } from "./fakeEmbedding.js";

function makePdf(pageTexts) {
  return new Promise((resolve) => {
    const doc = new PDFDocument();
    const chunks = [];
    doc.on("data", (c) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    pageTexts.forEach((text, i) => {
      if (i > 0) doc.addPage();
      doc.text(text);
    });
    doc.end();
  });
}

async function fileFrom(pageTexts, name = "test.pdf") {
  const buffer = await makePdf(pageTexts);
  return { buffer, size: buffer.length, originalname: name, safeName: name };
}

const SECRETS = ["482913", "Sunshine@2024", "2345 6789 0123", "sonam@example.com", "4111 1111 1111 1111"];

test("private data never reaches the vector store", async () => {
  const repo = new InMemoryVectorRepo(new FakeEmbeddings());
  const { workspaceId } = await createWorkspace();
  const file = await fileFrom([
    "Welcome letter. Your OTP is 482913. Login password: Sunshine@2024.",
    "Aadhaar 2345 6789 0123, email sonam@example.com, card 4111 1111 1111 1111. The notice period is thirty days.",
  ]);

  const documents = await ingestFiles(workspaceId, [file], { vectorRepo: repo });
  assert.equal(documents.length, 1);
  assert.ok(documents[0].redactions.OTP >= 1);
  assert.ok(documents[0].redactions.AADHAAR >= 1);

  const stored = await repo.search(workspaceId, "otp password aadhaar email card notice", 50);
  assert.ok(stored.length > 0);
  const everything = stored.map((r) => r.doc.pageContent).join("\n");
  for (const secret of SECRETS) assert.ok(!everything.includes(secret), `leaked: ${secret}`);
  assert.ok(everything.includes("notice period")); // normal text is kept
  await deleteWorkspace(workspaceId);
});

test("chunks keep page numbers, document id and file name", async () => {
  const repo = new InMemoryVectorRepo(new FakeEmbeddings());
  const { workspaceId } = await createWorkspace();
  const file = await fileFrom(["First page about apples.", "Second page about bananas."], "fruit.pdf");
  const documents = await ingestFiles(workspaceId, [file], { vectorRepo: repo });

  const results = await repo.search(workspaceId, "bananas", 5);
  const banana = results.find((r) => r.doc.pageContent.includes("bananas"));
  assert.equal(banana.doc.metadata.page, 2);
  assert.equal(banana.doc.metadata.filename, "fruit.pdf");
  assert.equal(banana.doc.metadata.docId, documents[0].id);
  await deleteWorkspace(workspaceId);
});

test("the original PDF bytes are wiped after processing", async () => {
  const repo = new InMemoryVectorRepo(new FakeEmbeddings());
  const { workspaceId } = await createWorkspace();
  const file = await fileFrom(["Some harmless text for the wipe test."]);
  await ingestFiles(workspaceId, [file], { vectorRepo: repo });
  assert.ok(file.buffer.every((byte) => byte === 0));
  await deleteWorkspace(workspaceId);
});

test("an embedding failure leaves nothing behind", async () => {
  const broken = new FakeEmbeddings();
  broken.embedDocuments = async () => {
    throw new Error("OpenAI exploded with secret internal details");
  };
  const repo = new InMemoryVectorRepo(broken);
  const { workspaceId } = await createWorkspace();
  const file = await fileFrom(["Text that will fail to embed."]);

  await assert.rejects(() => ingestFiles(workspaceId, [file], { vectorRepo: repo }), {
    code: "EMBEDDING_FAILED",
    message: /Could not process/,
  });
  assert.deepEqual(await listDocuments(workspaceId), []);
  assert.deepEqual(await repo.search(workspaceId, "text", 5), []);
  await deleteWorkspace(workspaceId);
});

test("a fake PDF is rejected with a clear error", async () => {
  const repo = new InMemoryVectorRepo(new FakeEmbeddings());
  const { workspaceId } = await createWorkspace();
  const bad = { buffer: Buffer.from("%PDF-1.4 not really a pdf"), size: 25, originalname: "bad.pdf", safeName: "bad.pdf" };
  await assert.rejects(() => ingestFiles(workspaceId, [bad], { vectorRepo: repo }), { code: "PDF_UNREADABLE" });
  assert.deepEqual(await listDocuments(workspaceId), []);
  await deleteWorkspace(workspaceId);
});

test("refuses uploads that would exceed the 5 PDF limit", async () => {
  const repo = new InMemoryVectorRepo(new FakeEmbeddings());
  const { workspaceId } = await createWorkspace();
  const files = [];
  for (let i = 0; i < 6; i += 1) files.push(await fileFrom([`doc number ${i}`], `d${i}.pdf`));
  await assert.rejects(() => ingestFiles(workspaceId, files, { vectorRepo: repo }), { code: "DOCUMENT_LIMIT" });
  await deleteWorkspace(workspaceId);
});
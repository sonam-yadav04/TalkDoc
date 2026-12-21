import crypto from "crypto";
import { Document } from "@langchain/core/documents";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";
import { extractPdfText } from "./pdf.service.js";
import { redactPII, mergeCounts, emptyCounts, nonZeroCounts } from "../utils/piiRedactor.js";
import { getVectorRepo } from "./vectorStore.service.js";
import { assertCanAdd, addDocument } from "./workSpace.service.js";

const splitter = new RecursiveCharacterTextSplitter({
  chunkSize: env.rag.chunkSize,
  chunkOverlap: env.rag.chunkOverlap,
});

async function ingestOne(workspaceId, file, vectorRepo) {
  const { totalPages, pages } = await extractPdfText(file.buffer);


  let redactions = emptyCounts();
  const pageDocs = pages.map((page) => {
    const clean = redactPII(page.text);
    redactions = mergeCounts(redactions, clean.counts);
    return new Document({ pageContent: clean.text, metadata: { page: page.pageNumber } });
  });


  const chunks = await splitter.splitDocuments(pageDocs);

  // 3. Embed and store the chunks (this is the step that calls OpenAI).
  const docId = crypto.randomUUID();
  const filename = file.safeName ?? file.originalname;
  const docs = chunks.map(
    (chunk) => new Document({ pageContent: chunk.pageContent, metadata: { docId, filename, page: chunk.metadata.page } })
  );
  try {
    await vectorRepo.addDocuments(workspaceId, docs);
  } catch {
     console.error("[ingest] embedding failed:", String(error.message).slice(0, 300));
    throw new AppError(502, "EMBEDDING_FAILED", "Could not process this document right now. Please try again.");
  }

  // 4. Only after success, save the note about this PDF (counts only, never text).
  return addDocument(workspaceId, {
    id: docId,
    filename,
    size: file.size,
    totalPages,
    chunkCount: chunks.length,
    redactions: nonZeroCounts(redactions),
  });
}

export async function ingestFiles(workspaceId, files, { vectorRepo = getVectorRepo() } = {}) {
  await assertCanAdd(workspaceId, files.length);

  const documents = [];
  for (const file of files) {
    try {
      documents.push(await ingestOne(workspaceId, file, vectorRepo));
    } finally {
      file.buffer.fill(0); // wipe the original PDF bytes from memory
    }
  }
  return documents;
}
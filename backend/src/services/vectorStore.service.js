import { MemoryVectorStore } from "@langchain/classic/vectorstores/memory";
import { Embeddings } from "@langchain/core/embeddings";
import { OpenAIEmbeddings } from "@langchain/openai";
import { env } from "../config/env.js";

const STOPWORDS = new Set([
  "a", "an", "and", "are", "as", "at", "be", "been", "by", "can", "could",
  "did", "do", "does", "for", "from", "had", "has", "have", "how", "i", "in",
  "is", "it", "its", "me", "my", "of", "on", "or", "our", "should", "that",
  "the", "their", "them", "these", "this", "those", "to", "was", "we", "were",
  "what", "when", "where", "which", "who", "why", "will", "with", "would", "you", "your",
]);

const VECTOR_DIMS = 512;

function hashToken(token) {
  let h = 2166136261;
  for (let i = 0; i < token.length; i += 1) {
    h ^= token.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % VECTOR_DIMS;
}

function tokenize(text) {
  const words = String(text ?? "")
    .toLowerCase()
    .match(/[a-z0-9]+/g) ?? [];
  return words.filter((w) => w.length > 1 && !STOPWORDS.has(w));
}

export class LocalEmbeddings extends Embeddings {
  constructor() {
    super({});
  }

  #embedText(text) {
    const tokens = tokenize(text);
    const counts = new Map();

    for (let i = 0; i < tokens.length; i += 1) {
      const token = tokens[i];
      counts.set(token, (counts.get(token) ?? 0) + 1);
      if (i + 1 < tokens.length) {
        const bigram = `${token}_${tokens[i + 1]}`;
        counts.set(bigram, (counts.get(bigram) ?? 0) + 1);
      }
    }

    const vector = new Array(VECTOR_DIMS).fill(0);
    for (const [feature, count] of counts) {
      const idx = hashToken(feature);
      vector[idx] += 1 + Math.log(count);
    }

    let norm = 0;
    for (let i = 0; i < VECTOR_DIMS; i += 1) {
      norm += vector[i] * vector[i];
    }
    norm = Math.sqrt(norm);
    if (norm > 0) {
      for (let i = 0; i < VECTOR_DIMS; i += 1) {
        vector[i] /= norm;
      }
    }

    return vector;
  }

  async embedDocuments(texts) {
    return texts.map((t) => this.#embedText(t));
  }

  async embedQuery(text) {
    return this.#embedText(text);
  }
}

export function createEmbeddings() {
  if (env.openai.apiKey) {
    return new OpenAIEmbeddings({
      apiKey: env.openai.apiKey,
      model: env.openai.embeddingModel,
      timeout: 15_000,
      maxRetries: 1,
    });
  }

  return new LocalEmbeddings();
}

// manages vector storage.

export class InMemoryVectorRepo {
  #embeddings;
  #stores = new Map(); // workspaceId -> MemoryVectorStore

  constructor(embeddings) {
    this.#embeddings = embeddings;
  }

  async addDocuments(workspaceId, docs) {
    let store = this.#stores.get(workspaceId);
    if (!store) {
      store = new MemoryVectorStore(this.#embeddings);
      this.#stores.set(workspaceId, store);
    }
    await store.addDocuments(docs);
  }

  async search(workspaceId, query, k) {
    const store = this.#stores.get(workspaceId);
    if (!store) return [];
    const results = await store.similaritySearchWithScore(query, k);
    const isLocal = this.#embeddings instanceof LocalEmbeddings;
    return results.map(([doc, score]) => ({
      doc,
      score: isLocal && score > 0 ? Math.min(1, score * 2) : score,
    }));
  }

  deleteDocument(workspaceId, docId) {
    const store = this.#stores.get(workspaceId);
    if (!store) return;
    store.memoryVectors = store.memoryVectors.filter((v) => v.metadata.docId !== docId);
  }

  deleteWorkspace(workspaceId) {
    const store = this.#stores.get(workspaceId);
    if (store) store.memoryVectors.length = 0;
    this.#stores.delete(workspaceId);
  }
}

let sharedRepo;
export function getVectorRepo() {
  sharedRepo ??= new InMemoryVectorRepo(createEmbeddings());
  return sharedRepo;
}

export function setVectorRepo(repo) {
  sharedRepo = repo;
}

import { MemoryVectorStore } from "@langchain/classic/vectorstores/memory";


let extractor;
async function getExtractor() {
  if (!extractor) {
    const { pipeline, env: hf } = await import("@huggingface/transformers");
    if (process.env.HF_CACHE_DIR) hf.cacheDir = process.env.HF_CACHE_DIR;
    extractor = await pipeline("feature-extraction", "Xenova/all-MiniLM-L6-v2");
  }
  return extractor;
}

async function embed(texts) {
  const model = await getExtractor();
  const output = await model(texts, { pooling: "mean", normalize: true });
  return output.tolist();
}

export const miniLmEmbeddings = {
  embedDocuments: (texts) => embed(texts),
  embedQuery: async (text) => (await embed([text]))[0],
};

export class InMemoryVectorRepo {
  #embeddings;
  #stores = new Map(); // workspaceId -> MemoryVectorStore

  constructor(embeddings = miniLmEmbeddings) {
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
    return results.map(([doc, score]) => ({ doc, score }));
  }

  deleteDocument(workspaceId, docId) {
    const store = this.#stores.get(workspaceId);
    if (store) store.memoryVectors = store.memoryVectors.filter((v) => v.metadata.docId !== docId);
  }

  deleteWorkspace(workspaceId) {
    const store = this.#stores.get(workspaceId);
    if (store) store.memoryVectors.length = 0;
    this.#stores.delete(workspaceId);
  }
}

let sharedRepo;
export function getVectorRepo() {
  sharedRepo ??= new InMemoryVectorRepo();
  return sharedRepo;
}


export function setVectorRepo(repo) {
  sharedRepo = repo;
}
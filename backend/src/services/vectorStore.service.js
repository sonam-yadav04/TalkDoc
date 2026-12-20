import { MemoryVectorStore } from "@langchain/classic/vectorstores/memory";
import { OpenAIEmbeddings } from "@langchain/openai";
import { env } from "../config/env.js";

export function createEmbeddings(){
   
    return new OpenAIEmbeddings({
        apiKey: env.openai.apiKey,
        model: env.openai.embeddingModel,
        timeout: 15_000,
        maxRetries: 1,
    });
}

// manages vector storage.

export class InMemoryVectorRepo {
  #embeddings;
  #stores = new Map(); // workspaceId -> MemoryVectorStore
 
  constructor(embeddings){
    this.#embeddings =embeddings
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
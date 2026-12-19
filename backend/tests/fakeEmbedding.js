import { Embeddings } from "@langchain/core/embeddings";

export class FakeEmbeddings extends Embeddings {
  constructor() {
    super({});
  }
  #vector(text) {
    const v = new Array(128).fill(0);
    for (const word of String(text).toLowerCase().match(/[a-z0-9]+/g) ?? []) {
      let h = 0;
      for (const ch of word) h = (h * 31 + ch.charCodeAt(0)) % 128;
      v[h] += 1;
    }
    return v;
  }
  async embedDocuments(texts) {
    return texts.map((t) => this.#vector(t));
  }
  async embedQuery(text) {
    return this.#vector(text);
  }
}
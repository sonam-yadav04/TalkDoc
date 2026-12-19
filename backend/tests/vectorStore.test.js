import test from "node:test";
import assert from "node:assert/strict";
import { Document } from "@langchain/core/documents";
import { InMemoryVectorRepo} from "../src/services/vectorStore.service.js";
import { FakeEmbeddings } from "./helpers/fakeEmbeddings.js";

const doc = (text, docId, page = 1) =>
  new Document({ pageContent: text, metadata: { docId, filename: `${docId}.pdf`, page } });

function makeRepo() {
  return new InMemoryVectorRepo(new FakeEmbeddings());
}

test("finds the most relevant chunk first", async () => {
  const repo = makeRepo();
  await repo.addDocuments("w1", [
    doc("The notice period for termination is thirty days", "a"),
    doc("Quarterly revenue grew in the european market", "a", 2),
  ]);
  const results = await repo.search("w1", "what is the notice period", 2);
  assert.ok(results[0].doc.pageContent.includes("notice period"));
  assert.ok(results[0].score > results[1].score);
});

test("workspaces are isolated from each other", async () => {
  const repo = makeRepo();
  await repo.addDocuments("w1", [doc("secret contract terms", "a")]);
  assert.deepEqual(await repo.search("w2", "contract terms", 3), []);
});

test("deleteDocument removes only that document", async () => {
  const repo = makeRepo();
  await repo.addDocuments("w1", [doc("alpha beta gamma", "a"), doc("alpha delta", "b")]);
  repo.deleteDocument("w1", "a");
  const results = await repo.search("w1", "alpha", 5);
  assert.equal(results.length, 1);
  assert.equal(results[0].doc.metadata.docId, "b");
});

test("deleteWorkspace removes everything", async () => {
  const repo = makeRepo();
  await repo.addDocuments("w1", [doc("alpha beta", "a")]);
  repo.deleteWorkspace("w1");
  assert.deepEqual(await repo.search("w1", "alpha", 5), []);
});
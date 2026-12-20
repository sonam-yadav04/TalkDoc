import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import crypto from "crypto";
import { connectMongo, disconnectMongo } from "../src/config/database.js";
import { MongoWorkspaceStore } from "../src/stores/mongoWorkspaceStore.js";

const skip = process.env.MONGO_URI ? false : "set MONGO_URI to run the MongoDB tests";
const store = new MongoWorkspaceStore();
const note = (id) => ({ id, filename: `${id}.pdf`, size: 1, totalPages: 2, chunkCount: 3, redactions: { EMAIL: 1 } });
const made = [];
const newId = () => {
  const id = crypto.randomUUID();
  made.push(id);
  return id;
};

before(async () => {
  if (!skip) await connectMongo();
});
after(async () => {
  if (skip) return;
  for (const id of made) await store.remove(id);
  await disconnectMongo();
});

test("create then get", { skip }, async () => {
  const id = newId();
  await store.create({ id, tokenHash: "h" });
  const ws = await store.get(id);
  assert.equal(ws.id, id);
  assert.equal(ws.tokenHash, "h");
  assert.deepEqual(ws.docs, []);
  assert.equal(typeof ws.lastActive, "number");
  assert.equal(await store.get(crypto.randomUUID()), null);
});

test("add and remove documents, keeping their details", { skip }, async () => {
  const id = newId();
  await store.create({ id, tokenHash: "h" });
  assert.equal(await store.addDoc(id, note("d1")), true);
  const [saved] = (await store.get(id)).docs;
  assert.equal(saved.filename, "d1.pdf");
  assert.deepEqual(saved.redactions, { EMAIL: 1 });
  assert.equal(await store.removeDoc(id, "d1"), true);
  assert.equal(await store.removeDoc(id, "d1"), false);
  assert.equal(await store.addDoc(crypto.randomUUID(), note("d2")), false);
});

test("a PDF note without required fields is refused", { skip }, async () => {
  const id = newId();
  await store.create({ id, tokenHash: "h" });
  await assert.rejects(() => store.addDoc(id, { filename: "x.pdf" }));
});

test("touch keeps a workspace out of the idle list", { skip }, async () => {
  const id = newId();
  await store.create({ id, tokenHash: "h" });
  assert.ok((await store.findIdle(Date.now() + 60_000)).includes(id));
  assert.ok(!(await store.findIdle(Date.now() - 60_000)).includes(id));
  await store.touch(id);
  assert.ok(!(await store.findIdle(Date.now() - 1_000)).includes(id));
});

test("remove deletes the workspace", { skip }, async () => {
  const id = newId();
  await store.create({ id, tokenHash: "h" });
  assert.equal(await store.remove(id), true);
  assert.equal(await store.get(id), null);
  assert.equal(await store.remove(id), false);
});
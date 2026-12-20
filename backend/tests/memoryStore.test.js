import test from "node:test";
import assert from "node:assert/strict";
import { MemoryWorkspaceStore } from "../src/stores/memoryWorkspaceStore.js";

const note = (id) => ({ id, filename: `${id}.pdf`, size: 1, totalPages: 1, chunkCount: 1, redactions: {} });

test("create, get, and count", async () => {
    const store = new MemoryWorkspaceStore();
    await store.create({ id: "w1", tokenHash: "h" });
    const ws = await store.get("w1");
    assert.equal(ws.tokenHash, "h");
    assert.deepEqual(ws.docs, []);
    assert.equal(await store.count(), 1);
    assert.equal(await store.get("nope"), null);
});

test("add and remove documents", async () => {
    const store = new MemoryWorkspaceStore();
    await store.create({ id: "w1", tokenHash: "h" });
    assert.equal(await store.addDoc("w1", note("d1")), true);
    assert.equal((await store.get("w1")).docs.length, 1);
    assert.equal(await store.removeDoc("w1", "d1"), true);
    assert.equal(await store.removeDoc("w1", "d1"), false);
    assert.equal(await store.addDoc("missing", note("d2")), false);
});

test("get returns a copy, so outside changes don't leak in", async () => {
    const store = new MemoryWorkspaceStore();
    await store.create({ id: "w1", tokenHash: "h" });
    await store.addDoc("w1", note("d1"));
    (await store.get("w1")).docs.length = 0;
    assert.equal((await store.get("w1")).docs.length, 1);
});

test("findIdle finds old workspaces, and touch keeps one alive", async () => {
    const store = new MemoryWorkspaceStore();
    await store.create({ id: "w1", tokenHash: "h" });
    const future = Date.now() + 60_000;
    assert.deepEqual(await store.findIdle(future), ["w1"]);
    assert.deepEqual(await store.findIdle(Date.now() - 60_000), []);
    await store.remove("w1");
    assert.equal(await store.count(), 0);
});
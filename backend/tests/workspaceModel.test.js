import test from "node:test";
import assert from "node:assert/strict";
import { Workspace } from "../src/models/workspace.model.js";

const note = { id: "d1", filename: "a.pdf", size: 10, totalPages: 2, chunkCount: 3, redactions: { EMAIL: 1 } };

test("a complete workspace is valid", async () => {
    const ws = new Workspace({ _id: "w1", tokenHash: "a".repeat(64), docs: [note] });
    await ws.validate();
    assert.ok(ws.lastActive instanceof Date);
});

test("a workspace without a token hash is rejected", async () => {
    await assert.rejects(() => new Workspace({ _id: "w2" }).validate(), /tokenHash/);
});

test("a PDF note missing its id is rejected", async () => {
    const ws = new Workspace({ _id: "w3", tokenHash: "x", docs: [{ ...note, id: undefined }] });
    await assert.rejects(() => ws.validate(), /docs\.0\.id/);
});

test("extra fields such as page text are dropped, never stored", () => {
    const ws = new Workspace({ _id: "w4", tokenHash: "x", docs: [{ ...note, text: "secret page text" }] });
    assert.equal(ws.toObject().docs[0].text, undefined);
});
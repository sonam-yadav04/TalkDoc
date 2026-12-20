import test, { before } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import PDFDocument from "pdfkit";
import app from "../src/app.js";
import { setLlm } from "../src/services/chat.service.js";
import { setVectorRepo, getVectorRepo, InMemoryVectorRepo } from "../src/services/vectorStore.service.js";
import { FakeEmbeddings } from "./fakeEmbedding.js";

function makePdf(text) {
  return new Promise((resolve) => {
    const doc = new PDFDocument();
    const chunks = [];
    doc.on("data", (c) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.text(text);
    doc.end();
  });
}

const auth = (req, s) => req.set("x-workspace-id", s.workspaceId).set("x-workspace-token", s.token);

let llmCalls = 0;
before(() => {
  setVectorRepo(new InMemoryVectorRepo(new FakeEmbeddings()));
  setLlm({ invoke: async () => { llmCalls += 1; return { text: "Thirty days." }; } });
});

const state = {}; // shared between the tests below, which run in order

test("first upload creates a private workspace and returns the token once", async () => {
  const pdf = await makePdf("The notice period for termination is thirty days. Email sonam@example.com.");
  const res = await request(app).post("/api/documents/upload").attach("files", pdf, { filename: "contract.pdf", contentType: "application/pdf" });
  assert.equal(res.status, 201);
  assert.ok(res.body.workspaceId && res.body.token);
  assert.equal(res.body.documents.length, 1);
  assert.equal(res.body.documents[0].redactions.EMAIL, 1);
  assert.ok(!JSON.stringify(res.body).includes("sonam@example.com"));
  state.A = { workspaceId: res.body.workspaceId, token: res.body.token };
  state.contractId = res.body.documents[0].id;
});

test("chat works with the token and returns sources", async () => {
  const res = await auth(request(app).post("/api/chat"), state.A).send({ question: "What is the notice period for termination?" });
  assert.equal(res.status, 200);
  assert.equal(res.body.answer, "Thirty days.");
  assert.deepEqual(res.body.sources, [{ filename: "contract.pdf", page: 1 }]);
});

test("no token, wrong token, or someone else's id is rejected with 401", async () => {
  assert.equal((await request(app).post("/api/chat").send({ question: "hi" })).status, 401);
  assert.equal((await request(app).get("/api/documents")).status, 401);
  assert.equal((await request(app).delete("/api/workspace")).status, 401);
  const wrong = await request(app).post("/api/chat").set("x-workspace-id", state.A.workspaceId).set("x-workspace-token", "wrong").send({ question: "hi" });
  assert.equal(wrong.status, 401);
  assert.equal(wrong.body.error.code, "UNAUTHORIZED");
});

test("a second upload goes into the same workspace and the list shows both", async () => {
  const pdf = await makePdf("Apples are red and bananas are yellow.");
  const res = await auth(request(app).post("/api/documents/upload"), state.A).attach("files", pdf, { filename: "fruit.pdf", contentType: "application/pdf" });
  assert.equal(res.status, 201);
  assert.equal(res.body.token, undefined); // the token is only sent the first time
  assert.equal(res.body.documents.length, 2);
  state.fruitId = res.body.documents.find((d) => d.filename === "fruit.pdf").id;
  const list = await auth(request(app).get("/api/documents"), state.A);
  assert.equal(list.body.documents.length, 2);
});

test("another user cannot see my documents", async () => {
  const pdf = await makePdf("Quarterly revenue grew in the european market.");
  const up = await request(app).post("/api/documents/upload").attach("files", pdf, { filename: "revenue.pdf", contentType: "application/pdf" });
  state.B = { workspaceId: up.body.workspaceId, token: up.body.token };
  const before = llmCalls;
  const res = await auth(request(app).post("/api/chat"), state.B).send({ question: "What is the notice period for termination?" });
  assert.equal(res.body.answer, "I couldn't find that in your documents.");
  assert.equal(llmCalls, before); // nothing relevant, so the AI was not even called
  // B's token with A's id does not work
  const cross = await request(app).get("/api/documents").set("x-workspace-id", state.A.workspaceId).set("x-workspace-token", state.B.token);
  assert.equal(cross.status, 401);
});

test("deleting one document removes it from the list and from search", async () => {
  const del = await auth(request(app).delete(`/api/documents/${state.fruitId}`), state.A);
  assert.equal(del.status, 200);
  assert.equal(del.body.documents.length, 1);
  const res = await auth(request(app).post("/api/chat"), state.A).send({ question: "What colour are bananas?" });
  assert.equal(res.body.answer, "I couldn't find that in your documents.");
  const again = await auth(request(app).delete(`/api/documents/${state.fruitId}`), state.A);
  assert.equal(again.status, 404);
});

test("the 5 PDF limit is enforced across uploads", async () => {
  const pdf = await makePdf("filler document text");
  let req = auth(request(app).post("/api/documents/upload"), state.A);
  for (let i = 0; i < 5; i += 1) req = req.attach("files", pdf, { filename: `f${i}.pdf`, contentType: "application/pdf" });
  const res = await req; // 1 kept + 5 new = 6
  assert.equal(res.status, 409);
  assert.equal(res.body.error.code, "DOCUMENT_LIMIT");
});

test("bad uploads get clear errors and never create a session", async () => {
  const txt = await request(app).post("/api/documents/upload").attach("files", Buffer.from("hello"), { filename: "notes.txt", contentType: "text/plain" });
  assert.equal(txt.status, 415);
  const fake = await request(app).post("/api/documents/upload").attach("files", Buffer.from("%PDF-1.4 not really a pdf at all"), { filename: "fake.pdf", contentType: "application/pdf" });
  assert.equal(fake.status, 422);
  assert.equal(fake.body.error.code, "PDF_UNREADABLE");
  assert.equal(fake.body.token, undefined);
});

test("the delete button wipes everything immediately", async () => {
  const res = await auth(request(app).delete("/api/workspace"), state.A);
  assert.equal(res.status, 204);
  const after = await auth(request(app).post("/api/chat"), state.A).send({ question: "notice period" });
  assert.equal(after.status, 401); // the token no longer works
  assert.deepEqual(await getVectorRepo().search(state.A.workspaceId, "notice period", 5), []); // the vectors are gone
});
import test from "node:test";
import assert from "node:assert/strict";
import request from "supertest";

// Pretend we run behind one proxy (nginx), like in Docker.
process.env.TRUST_PROXY = "1";
const { default: app } = await import("../src/app.js");

const hit = (ip) => request(app).post("/api/documents/upload").set("X-Forwarded-For", ip);

test("behind a proxy, the rate limit counts each visitor separately", async () => {
  // The upload limit is 10 per 15 minutes. Visitor 1 uses it up (empty requests still count).
  for (let i = 0; i < 10; i += 1) assert.equal((await hit("1.1.1.1")).status, 400);
  assert.equal((await hit("1.1.1.1")).status, 429); // visitor 1 is blocked
  assert.equal((await hit("2.2.2.2")).status, 400); // visitor 2 is NOT affected
});

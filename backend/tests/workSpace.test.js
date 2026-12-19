import test from "node:test";
import assert from "node:assert/strict";
import { env } from "../src/config/env.js";
import {
  createWorkspace,
  authenticate,
  assertCanAdd,
  addDocument,
  listDocuments,
  removeDocument,
  deleteWorkspace,
  deleteExpired,
  MAX_WORKSPACES,
} from "../src/services/workSpace.service.js";

const meta = (n) => ({ filename: `f${n}.pdf`, size: 10, totalPages: 1, chunkCount: 1, redactions: {} });

test("the right token gets in, a wrong or missing token does not", async () => {
  const { workspaceId, token } = await createWorkspace();
  await authenticate(workspaceId, token);
  await assert.rejects(() => authenticate(workspaceId, "wrong"), { code: "UNAUTHORIZED" });
  await assert.rejects(() => authenticate(workspaceId, undefined), { code: "UNAUTHORIZED" });
  await assert.rejects(() => authenticate("no-such-id", token), { code: "UNAUTHORIZED" });
  await deleteWorkspace(workspaceId);
});

test("a workspace holds at most 5 PDFs and a slot frees up after delete", async () => {
  const { workspaceId } = await createWorkspace();
  for (let i = 0; i < env.limits.maxFiles; i += 1) {
    await assertCanAdd(workspaceId, 1);
    await addDocument(workspaceId, meta(i));
  }
  await assert.rejects(() => assertCanAdd(workspaceId, 1), { code: "DOCUMENT_LIMIT" });
  const [first] = await listDocuments(workspaceId);
  assert.equal(await removeDocument(workspaceId, first.id), true);
  await assertCanAdd(workspaceId, 1);
  await deleteWorkspace(workspaceId);
});

test("deleting a workspace makes its token useless", async () => {
  const { workspaceId, token } = await createWorkspace();
  await addDocument(workspaceId, meta(1));
  await deleteWorkspace(workspaceId);
  await assert.rejects(() => authenticate(workspaceId, token), { code: "UNAUTHORIZED" });
  assert.deepEqual(await listDocuments(workspaceId), []);
});

test("idle workspaces are removed", async () => {
  const { workspaceId, token } = await createWorkspace();
  const expired = await deleteExpired(Date.now() + env.workspaceIdleMs + 1000);
  assert.ok(expired.includes(workspaceId));
  await assert.rejects(() => authenticate(workspaceId, token), { code: "UNAUTHORIZED" });
});

test("the number of workspaces is capped", async () => {
  const ids = [];
  await assert.rejects(async () => {
    for (let i = 0; i <= MAX_WORKSPACES; i += 1) ids.push((await createWorkspace()).workspaceId);
  }, { code: "SERVER_BUSY" });
  for (const id of ids) await deleteWorkspace(id);
});
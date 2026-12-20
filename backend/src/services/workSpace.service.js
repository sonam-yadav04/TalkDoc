import crypto from "crypto";
import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";
import { MemoryWorkspaceStore } from "../stores/memoryWorkspaceStore.js";
import { MongoWorkspaceStore } from "../stores/mongoWorkspaceStore.js";

export const MAX_WORKSPACES = 200;

const store = env.workspaceStore === "mongo" ? new MongoWorkspaceStore() : new MemoryWorkspaceStore();

const hash = (token) => crypto.createHash("sha256").update(String(token)).digest("hex");
const sessionExpired = () => new AppError(401, "UNAUTHORIZED", "Your session has expired. Please upload your documents again.");

export async function createWorkspace() {
  if ((await store.count()) >= MAX_WORKSPACES) {
    throw new AppError(503, "SERVER_BUSY", "The server is busy right now. Please try again later.");
  }
  const workspaceId = crypto.randomUUID();
  const token = crypto.randomBytes(32).toString("hex");
  await store.create({ id: workspaceId, tokenHash: hash(token) });
  return { workspaceId, token };
}

export async function authenticate(workspaceId, token) {
  const workspace = await store.get(String(workspaceId));
  if (!workspace || typeof token !== "string" || workspace.tokenHash !== hash(token)) {
    throw sessionExpired();
  }
  await store.touch(workspace.id);
  return workspace;
}

export async function assertCanAdd(workspaceId, count) {
  const workspace = await store.get(workspaceId);
  if (!workspace) throw sessionExpired();
  if (workspace.docs.length + count > env.limits.maxFiles) {
    throw new AppError(409, "DOCUMENT_LIMIT", `You can keep at most ${env.limits.maxFiles} PDFs. Delete one to add another.`);
  }
}


export async function addDocument(workspaceId, doc) {
  const record = { ...doc, createdAt: new Date().toISOString() };
  if (!(await store.addDoc(workspaceId, record))) throw sessionExpired();
  return record;
}

export async function listDocuments(workspaceId) {
  const workspace = await store.get(workspaceId);
  return workspace ? workspace.docs : [];
}

export async function removeDocument(workspaceId, docId) {
  return store.removeDoc(workspaceId, docId);
}

export async function deleteWorkspace(workspaceId) {
  return store.remove(workspaceId);
}


export async function deleteExpired(now = Date.now()) {
  const expired = await store.findIdle(now - env.workspaceIdleMs);
  for (const id of expired) await store.remove(id);
  return expired;
}

export function startIdleSweeper(onExpire = () => { }) {
  const timer = setInterval(async () => {
    try {
      for (const id of await deleteExpired()) await onExpire(id);
    } catch (error) {
      console.error("[sweeper]", String(error.message).slice(0, 150));
    }
  }, 60_000);
  timer.unref();
  return timer;
}
import crypto from "crypto";
import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";

export const MAX_WORKSPACES = 200;
const SWEEP_EVERY_MS = 60_000;


const workspaces = new Map();

const hash = (token) => crypto.createHash("sha256").update(String(token)).digest();

const unauthorized = () =>
  new AppError(401, "UNAUTHORIZED", "Your session has expired. Please upload your documents again.");

export async function createWorkspace() {
  if (workspaces.size >= MAX_WORKSPACES) {
    throw new AppError(503, "SERVER_BUSY", "The server is busy right now. Please try again later.");
  }
  const workspaceId = crypto.randomUUID();
  const token = crypto.randomBytes(32).toString("hex"); // shown to the user once, never stored
  workspaces.set(workspaceId, {
    id: workspaceId,
    tokenHash: hash(token),
    docs: new Map(),
    lastActive: Date.now(),
  });
  return { workspaceId, token };
}

export async function authenticate(workspaceId, token) {
  const workspace = workspaces.get(String(workspaceId));
  if (!workspace || typeof token !== "string") throw unauthorized();
  if (!crypto.timingSafeEqual(workspace.tokenHash, hash(token))) throw unauthorized();
  workspace.lastActive = Date.now();
  return workspace;
}

export async function assertCanAdd(workspaceId, count) {
  const workspace = workspaces.get(workspaceId);
  if (!workspace) throw unauthorized();
  if (workspace.docs.size + count > env.limits.maxFiles) {
    throw new AppError(
      409,
      "DOCUMENT_LIMIT",
      `You can keep at most ${env.limits.maxFiles} PDFs at a time. Delete one to add another.`
    );
  }
}

export async function addDocument(workspaceId, { filename, size, totalPages, chunkCount, redactions }) {
  const workspace = workspaces.get(workspaceId);
  if (!workspace) throw unauthorized();
  const record = {
    id: crypto.randomUUID(),
    filename,
    size,
    totalPages,
    chunkCount,
    redactions,
    createdAt: new Date().toISOString(),
  };
  workspace.docs.set(record.id, record);
  return record;
}
export async function listDocuments(workspaceId) {
  const workspace = workspaces.get(workspaceId);
  return workspace ? [...workspace.docs.values()] : [];
}

export async function removeDocument(workspaceId, docId) {
  const workspace = workspaces.get(workspaceId);
  return workspace ? workspace.docs.delete(docId) : false;
}

export async function deleteWorkspace(workspaceId) {
  const workspace = workspaces.get(workspaceId);
  if (workspace) workspace.docs.clear();
  return workspaces.delete(workspaceId);
}

export async function deleteExpired(now = Date.now()) {
  const expired = [];
  for (const [id, workspace] of workspaces) {
    if (now - workspace.lastActive > env.workspaceIdleMs) expired.push(id);
  }
  for (const id of expired) await deleteWorkspace(id);
  return expired;
}

// Runs in the background. onExpire(id) lets the caller also wipe that workspace's vectors.
export function startIdleSweeper(onExpire = () => {}) {
  const timer = setInterval(async () => {
    for (const id of await deleteExpired()) onExpire(id);
  }, SWEEP_EVERY_MS);
  timer.unref(); // never keeps the server (or tests) alive
  return timer;
}
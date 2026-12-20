import crypto from "crypto";
import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";

export const MAX_WORKSPACES = 200;

// All workspaces live here, in memory: workspaceId -> { tokenHash, docs, lastActive }
const workspaces = new Map();

const hash = (token) => crypto.createHash("sha256").update(String(token)).digest("hex");
const sessionExpired = () => new AppError(401, "UNAUTHORIZED", "Your session has expired. Please upload your documents again.");

// Open a new private workspace. The token is returned once and never stored, only its hash.
export async function createWorkspace() {
  if (workspaces.size >= MAX_WORKSPACES) {
    throw new AppError(503, "SERVER_BUSY", "The server is busy right now. Please try again later.");
  }
  const workspaceId = crypto.randomUUID();
  const token = crypto.randomBytes(32).toString("hex");
  workspaces.set(workspaceId, { tokenHash: hash(token), docs: new Map(), lastActive: Date.now() });
  return { workspaceId, token };
}

// Check the id and token. Wrong id and wrong token give the same error on purpose.
export async function authenticate(workspaceId, token) {
  const workspace = workspaces.get(workspaceId);
  if (!workspace || typeof token !== "string" || workspace.tokenHash !== hash(token)) {
    throw sessionExpired();
  }
  workspace.lastActive = Date.now();
  return workspace;
}

// Enforce "at most 5 PDFs per user".
export async function assertCanAdd(workspaceId, count) {
  const workspace = workspaces.get(workspaceId);
  if (!workspace) throw sessionExpired();
  if (workspace.docs.size + count > env.limits.maxFiles) {
    throw new AppError(409, "DOCUMENT_LIMIT", `You can keep at most ${env.limits.maxFiles} PDFs. Delete one to add another.`);
  }
}

// Save a note about a PDF (name, size, counts). Never the text itself.
export async function addDocument(workspaceId, doc) {
  const workspace = workspaces.get(workspaceId);
  if (!workspace) throw sessionExpired();
  const record = { ...doc, createdAt: new Date().toISOString() };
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
  return workspaces.delete(workspaceId);
}

// Delete workspaces nobody has used for a while. Returns their ids.
export async function deleteExpired(now = Date.now()) {
  const expired = [];
  for (const [id, workspace] of workspaces) {
    if (now - workspace.lastActive > env.workspaceIdleMs) expired.push(id);
  }
  for (const id of expired) workspaces.delete(id);
  return expired;
}

// Run the cleanup every minute. onExpire lets the caller also delete that workspace's vectors.
export function startIdleSweeper(onExpire = () => {}) {
  const timer = setInterval(async () => {
    for (const id of await deleteExpired()) onExpire(id);
  }, 60_000);
  timer.unref(); // don't keep the program running just for this timer
  return timer;
}
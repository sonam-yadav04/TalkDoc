 import { authenticate } from "../services/workSpace.service.js";

 function readCredentials(req) {
  return { id: req.get("x-workspace-id"), token: req.get("x-workspace-token") };
}

export async function requireWorkspace(req, _res, next) {
  const { id, token } = readCredentials(req);
  await authenticate(id, token);
  req.workspaceId = id;
  next();
}

export async function optionalWorkspace(req, _res, next) {
  const { id, token } = readCredentials(req);
  if (id || token) {
    await authenticate(id, token);
    req.workspaceId = id;
  }
  next();
}
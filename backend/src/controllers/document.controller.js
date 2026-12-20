import { AppError } from "../utils/AppError.js";
import { ingestFiles } from "../services/ingest.service.js";
import { getVectorRepo } from "../services/vectorStore.service.js";
import { createWorkspace, deleteWorkspace, listDocuments, removeDocument } from "../services/workSpace.service.js";

export async function uploadDocuments(req, res) {
  let workspaceId = req.workspaceId;
  let session = null;

  if (!workspaceId) {
    session = await createWorkspace();
    workspaceId = session.workspaceId;
  }

  try {
    await ingestFiles(workspaceId, req.files);
  } catch (error) {
  
    if (session) {
      getVectorRepo().deleteWorkspace(workspaceId);
      await deleteWorkspace(workspaceId);
    }
    throw error;
  }

  res.status(201).json({ ...session, documents: await listDocuments(workspaceId) });
}

export async function listMyDocuments(req, res) {
  res.json({ documents: await listDocuments(req.workspaceId) });
}
export async function deleteDocument(req, res) {
  const { docId } = req.params;
  const removed = await removeDocument(req.workspaceId, docId);
  if (!removed) throw new AppError(404, "NOT_FOUND", "Document not found.");
  getVectorRepo().deleteDocument(req.workspaceId, docId);
  res.json({ documents: await listDocuments(req.workspaceId) });
}

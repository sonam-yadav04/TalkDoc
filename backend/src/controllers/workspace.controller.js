import { getVectorRepo } from "../services/vectorStore.service.js";
import { deleteWorkspace } from "../services/workSpace.service.js";


export async function deleteMyWorkspace(req, res) {
  // the searchable text  
  getVectorRepo().deleteWorkspace(req.workspaceId); 
// the records and the token
  await deleteWorkspace(req.workspaceId); 
  res.status(204).end();
}
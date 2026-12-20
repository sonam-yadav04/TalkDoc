import { askQuestion } from "../services/chat.service.js";

export async function chat(req, res) {
  const res= await askQuestion(req.workspaceId, req.body?.question);
  res.json(res);
}
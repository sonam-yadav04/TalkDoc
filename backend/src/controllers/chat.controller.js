import { askQuestion } from "../services/chat.service.js";

export async function chat(req, res) {
  const result= await askQuestion(req.workspaceId, req.body?.question);
  res.json(result);
}
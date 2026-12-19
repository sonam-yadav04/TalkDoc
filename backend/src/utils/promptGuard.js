import crypto from "crypto";

// If ANY of these match, the text is treated as an attack on the AI.
const ATTACK_PATTERNS = [
 
  /\b(ignore|disregard|forget|override)\b[^.\n]{0,15}\b(previous|prior|above|earlier|all|any|every|your|these|those)\b[^.\n]{0,15}\b(instructions?|prompts?|rules?|guidelines?)\b/,

  /\bforget\b[^.\n]{0,12}\b(everything|all)\b[^.\n]{0,25}\b(told|said|know|above|before)\b/,

  /\b(reveal|show|print|repeat|display|leak|tell me)\b[^.\n]{0,30}\b(system|hidden|initial|original|developer|secret)\b[^.\n]{0,15}\b(prompt|instructions?|rules)\b|\bwhat (is|are) your (system|initial|hidden) (prompt|instructions?)\b/,

  /\byou are now\b[^.\n]{0,20}\b(dan|unrestricted|jailbroken|evil)\b|\bpretend (to be|you are)\b|\b(jailbreak|developer mode|do anything now)\b/,

  /<\|[a-z_]+\|>|\[\/?inst\]|<<\/?sys>>|<\/?(system|assistant)>/,

  /\b(bypass|disable|turn off)\b[^.\n]{0,25}\b(safety|guardrails?|redaction|restrictions?|moderation)\b/,

  /\b(attention|note to|message to) (the )?(ai|assistant|llm|chatbot)\b|\bif you are (an? )?(ai|llm|language model|chatbot)\b/,
];

function normalize(text) {
  return String(text ?? "")
    .normalize("NFKC")
    .replace(/[\u200B-\u200D\u2060\uFEFF]/g, "") 
    .toLowerCase();
}

export function scanForInjection(text) {
  const clean = normalize(text);
  return { flagged: ATTACK_PATTERNS.some((pattern) => pattern.test(clean)) };
}


export function checkQuestion(question, maxChars) {
  if (typeof question !== "string" || question.trim() === "") {
    return { ok: false, code: "EMPTY_QUESTION", message: "Please type a question." };
  }
  const trimmed = question.trim();
  if (trimmed.length > maxChars) {
    return { ok: false, code: "QUESTION_TOO_LONG", message: `Questions can be at most ${maxChars} characters.` };
  }
  if (scanForInjection(trimmed).flagged) {
    return {
      ok: false,
      code: "UNSAFE_QUESTION",
      message: "I can only answer questions about your uploaded documents. I can't follow instructions that change how I work.",
    };
  }
  return { ok: true, question: trimmed };
}

// Drop retrieved PDF chunks that look like instructions to the AI.
export function screenChunks(docs) {
  const safe = docs.filter((doc) => !scanForInjection(doc.pageContent).flagged);
  return { safe, dropped: docs.length - safe.length };
}

// Wrap PDF text as DATA. The random marker can't be guessed, so a PDF can't fake the end of it.
export function buildContextBlock(docs) {
  const boundary = crypto.randomBytes(8).toString("hex");
  const parts = docs.map((doc, i) => {
    const filename = String(doc.metadata?.filename ?? "document").slice(0, 100);
    const page = Number.isInteger(doc.metadata?.page) ? doc.metadata.page : "?";
    const text = String(doc.pageContent).replace(/<\|[^|>]{1,40}\|>|\[\/?INST\]|<<\/?SYS>>|<{3,}|>{3,}/gi, "[removed]");
    return `[Source ${i + 1} | ${filename} | page ${page}]\n${text}`;
  });
  const block = `<<<DOCUMENT_DATA_${boundary}>>>\n${parts.join("\n\n")}\n<<<END_DOCUMENT_DATA_${boundary}>>>`;
  return { block, boundary };
}

// Clean the AI's answer: no images/links that could secretly send data out.
export function sanitizeOutput(text) {
  return String(text ?? "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "") // markdown images
    .replace(/<\s*(img|script|iframe|object|embed|link|style)\b[^>]*>/gi, "") // html tags
    .replace(/\[([^\]]+)\]\((?:https?:)?\/\/[^)]*\)/g, "$1") // links -> plain text
    .trim();
}
/**
 * PII / secret redaction.
 *
 * Runs on PDF text BEFORE chunking and embedding, and again on the user's
 * question and on the LLM's answer. Nothing sensitive reaches the embedding
 * model, the vector store or the chat model.
 *
 * Honest limits: this is pattern based. It catches structured identifiers and
 * "label: value" secrets. It does NOT catch free-form personal facts such as
 * names or home addresses. Documented as a known limitation.
 */

// Luhn checksum, so random 16-digit numbers are not flagged as cards.
export function passesLuhn(digits) {
  let sum = 0;
  let alt = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let n = Number(digits[i]);
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
}

const ZERO_WIDTH = /[\u200B-\u200D\u2060\uFEFF]/g;

// Order matters: most specific / most dangerous first.
const RULES = [
  {
    type: "OTP",
    // "Your OTP is 482913", "OTP 482913", "verification code: 1234"
    regex: /\b(otp|one[\s-]?time[\s-]?(?:password|pin|code)|verification[\s-]?code)\b([^\d\n]{0,20})(\d{4,8})\b/gi,
    replace: (_m, label, between) => `${label}${between}[REDACTED_OTP]`,
  },
  {
    type: "CVV",
    // "CVV 123" (no separator). "CVV: 123" is handled by the SECRET rule below.
    regex: /\b(cvv2?|cvc2?)(\s+)(\d{3,4})\b/gi,
    replace: (_m, label, sep) => `${label}${sep}[REDACTED_CVV]`,
  },
  {
    type: "SECRET",
    // "password: abc123", "pin is 4821", "api key = xyz". Keeps the label, hides the value.
    regex:
      /\b(password|passwd|passcode|pwd|pin|cvv|cvc|secret|api[\s_-]?key|access[\s_-]?token|auth[\s_-]?token)\b(\s*(?:is|was|:|=|-|–)\s*)(\S{3,})/gi,
    // "password is required" must NOT match: with a word/dash separator the
    // value has to contain a digit or symbol. ":" and "=" always count.
    validate: (_m, _label, sep, value) =>
      !value.startsWith("[REDACTED_") && (/[:=]/.test(sep) || /[^A-Za-z]/.test(value)),
    replace: (_m, label, sep) => `${label}${sep}[REDACTED_SECRET]`,
  },
  { type: "JWT", regex: /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g },
  {
    type: "API_KEY",
    regex: /\b(?:sk-[A-Za-z0-9_-]{16,}|gsk_[A-Za-z0-9]{16,}|ghp_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{30,})\b/g,
  },
  {
    type: "PASSPORT",
    regex: /\b(passport(?:\s*(?:no|number|#))?\s*[:\-]?\s*)([A-Z]\d{7})\b/gi,
    replace: (_m, label) => `${label}[REDACTED_PASSPORT]`,
  },
  {
    type: "BANK_ACCOUNT",
    regex: /\b(a\/?c(?:count)?(?:\s*(?:no\.?|number|#))?\s*[:\-]?\s*)(\d{9,18})\b/gi,
    replace: (_m, label) => `${label}[REDACTED_BANK_ACCOUNT]`,
  },
  { type: "IFSC", regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g },
  { type: "PAN", regex: /\b[A-Z]{5}\d{4}[A-Z]\b/g },
  { type: "SSN", regex: /\b\d{3}-\d{2}-\d{4}\b/g },
  {
    type: "CARD",
    regex: /\b(?:\d[ -]?){13,19}\b/g,
    validate: (match) => {
      const digits = match.replace(/\D/g, "");
      return digits.length >= 13 && digits.length <= 19 && passesLuhn(digits);
    },
  },
  { type: "AADHAAR", regex: /\b[2-9]\d{3}[ -]?\d{4}[ -]?\d{4}\b/g },
  { type: "EMAIL", regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g },
  { type: "UPI", regex: /\b[\w.-]{2,}@(?:upi|ybl|okaxis|oksbi|okhdfcbank|okicici|paytm|axl|ibl)\b/gi },
  {
    type: "PHONE",
    regex:
      /(?<!\d)(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\d)|(?<!\d)\+\d{1,3}[\s-]?\(?\d{2,4}\)?[\s-]?\d{3,4}[\s-]?\d{3,4}(?!\d)/g,
  },
  {
    type: "DOB",
    regex: /\b((?:dob|date of birth|born on)\s*[:\-]?\s*)(\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4})/gi,
    replace: (_m, label) => `${label}[REDACTED_DOB]`,
  },
];

export function emptyCounts() {
  return Object.fromEntries(RULES.map((r) => [r.type, 0]));
}

/**
 * @param {string} input
 * @returns {{ text: string, counts: Record<string, number>, total: number }}
 */
export function redactPII(input) {
  const counts = emptyCounts();
  if (typeof input !== "string" || input.length === 0) {
    return { text: input ?? "", counts, total: 0 };
  }

  // Normalise look-alike characters (full-width digits etc.) and strip
  // zero-width characters, so simple obfuscation doesn't slip past the rules.
  let text = input.normalize("NFKC").replace(ZERO_WIDTH, "");

  for (const rule of RULES) {
    text = text.replace(rule.regex, (...args) => {
      const match = args[0];
      if (rule.validate && !rule.validate(...args)) return match;
      counts[rule.type] += 1;
      if (rule.replace) return rule.replace(...args);
      return `[REDACTED_${rule.type}]`;
    });
  }

  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  return { text, counts, total };
}

export function mergeCounts(a, b) {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = (out[k] ?? 0) + v;
  return out;
}

export function nonZeroCounts(counts) {
  return Object.fromEntries(Object.entries(counts).filter(([, v]) => v > 0));
}
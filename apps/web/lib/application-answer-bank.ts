import type { DraftApplyField } from "@/lib/types";

const applicationAnswerStopWords = new Set([
  "a",
  "an",
  "and",
  "are",
  "be",
  "by",
  "for",
  "from",
  "if",
  "in",
  "is",
  "it",
  "of",
  "on",
  "or",
  "please",
  "the",
  "to",
  "us",
  "you",
  "your",
]);

export function normalizeApplicationAnswerKey(questionText: string, fieldName?: string | null) {
  return [fieldName, questionText]
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function tokenizeApplicationAnswerKey(value: string) {
  return value
    .split(/\s+/)
    .map((token) => token.trim())
    .filter((token) => token.length >= 3 && !applicationAnswerStopWords.has(token));
}

export function calculateApplicationQuestionSimilarity(left: string, right: string) {
  const leftTokens = new Set(tokenizeApplicationAnswerKey(left));
  const rightTokens = new Set(tokenizeApplicationAnswerKey(right));

  if (leftTokens.size === 0 || rightTokens.size === 0) {
    return 0;
  }

  let shared = 0;

  for (const token of leftTokens) {
    if (rightTokens.has(token)) {
      shared += 1;
    }
  }

  return shared / Math.max(leftTokens.size, rightTokens.size);
}

export function isSensitiveApplicationAnswerQuestion(value: string) {
  return /(gender|race|ethnicity|veteran|disability|sexual orientation|self[- ]?identify|pronouns|demographic)/i.test(
    value,
  );
}

export function isProfileBackedApplicationField(field: DraftApplyField) {
  return (
    field.group === "documents" ||
    /(^| )(first name|last name|full name|email|phone|address|city|state|postal|zip|country|resume|cover letter|work authorization|authorized to work|sponsorship|visa)( |$)/i.test(
      field.normalizedQuestionKey,
    )
  );
}

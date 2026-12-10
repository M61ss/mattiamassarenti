import { isLocale, type Locale } from "../../i18n/config";

export const limits = {
  /** Longest question a visitor can send. */
  maxInputChars: 500,
  /** Longest earlier answer accepted back as history. */
  maxReplyChars: 2400,
  /** Conversation window sent to the model: the last few turns only. */
  maxMessages: 6,
  /** Request body cap, checked before parsing. */
  maxBodyBytes: 24_000,
} as const;

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface AssistantRequest {
  locale: Locale;
  messages: ChatMessage[];
}

export type ValidationError = "bad_request" | "too_long";
export type ValidationResult = { ok: true; value: AssistantRequest } | { ok: false; error: ValidationError };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Check and normalise a request body. Keeps only the last `maxMessages`
 * messages, which must alternate and end with the visitor's question.
 */
export function validateRequest(body: unknown): ValidationResult {
  if (!isRecord(body) || !Array.isArray(body.messages)) return { ok: false, error: "bad_request" };
  const locale = isLocale(body.locale) ? body.locale : "en";

  const messages: ChatMessage[] = [];
  for (const item of body.messages.slice(-limits.maxMessages)) {
    if (!isRecord(item) || (item.role !== "user" && item.role !== "assistant") || typeof item.content !== "string") {
      return { ok: false, error: "bad_request" };
    }
    const content = item.content.trim();
    if (!content) return { ok: false, error: "bad_request" };
    const max = item.role === "user" ? limits.maxInputChars : limits.maxReplyChars;
    if (content.length > max) return { ok: false, error: "too_long" };
    messages.push({ role: item.role, content });
  }

  // The window may start mid-conversation: drop a leading answer.
  while (messages[0]?.role === "assistant") messages.shift();
  if (messages.length === 0 || messages.at(-1)?.role !== "user") return { ok: false, error: "bad_request" };
  for (let i = 1; i < messages.length; i++) {
    if (messages[i].role === messages[i - 1].role) return { ok: false, error: "bad_request" };
  }
  return { ok: true, value: { locale, messages } };
}

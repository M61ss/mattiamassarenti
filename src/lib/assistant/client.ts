import type { Locale } from "../../i18n/config";
import { reasonFromStatus, type FailureReason } from "./fallback";
import { limits, type ChatMessage } from "./validate";

export const assistantEndpoint = "/api/assistant";

export type AskOutcome = { ok: true; text: string } | { ok: false; reason: FailureReason; text: string };

export interface AskOptions {
  locale: Locale;
  messages: ChatMessage[];
  /** Called with each chunk of the reply as it streams in. */
  onText?: (chunk: string) => void;
  signal?: AbortSignal;
  endpoint?: string;
  fetchImpl?: typeof fetch;
  /** Give up if the first byte takes longer than this. */
  timeoutMs?: number;
}

/**
 * Ask the model a free-form question and stream the answer. Never throws:
 * every failure becomes `{ ok: false, reason }`, which the shell turns into an
 * in-character fallback line. `text` holds whatever arrived before a failure.
 */
export async function ask(options: AskOptions): Promise<AskOutcome> {
  const { locale, onText, endpoint = assistantEndpoint, fetchImpl = fetch, timeoutMs = 20_000 } = options;
  const question = options.messages.at(-1)?.content ?? "";
  if (question.length > limits.maxInputChars) return { ok: false, reason: "too_long", text: "" };

  const controller = new AbortController();
  const abort = () => controller.abort();
  options.signal?.addEventListener("abort", abort, { once: true });
  const timer = setTimeout(abort, timeoutMs);

  let text = "";
  try {
    const response = await fetchImpl(endpoint, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        locale,
        messages: options.messages.slice(-limits.maxMessages),
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!response.ok) return { ok: false, reason: reasonFromStatus(response.status), text };
    if (!response.body) return { ok: false, reason: "offline", text };

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = decoder.decode(value, { stream: true });
      if (chunk) {
        text += chunk;
        onText?.(chunk);
      }
    }
    const tail = decoder.decode();
    if (tail) {
      text += tail;
      onText?.(tail);
    }
    return text.trim() ? { ok: true, text } : { ok: false, reason: "offline", text };
  } catch {
    return { ok: false, reason: "offline", text };
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener("abort", abort);
  }
}

import { dictionaries, format } from "../../i18n";
import type { Locale } from "../../i18n/config";
import { limits } from "./validate";

export type FailureReason = "offline" | "rate_limited" | "too_long" | "refused";

/** In-character message shown when the model cannot answer. */
export function fallbackMessage(locale: Locale, reason: FailureReason): string {
  const s = dictionaries[locale].shell;
  switch (reason) {
    case "rate_limited":
      return s.rateLimited;
    case "too_long":
      return format(s.tooLong, { max: limits.maxInputChars });
    case "refused":
      return s.refused;
    default:
      return s.fallback;
  }
}

/** Map an HTTP status from the assistant endpoint to a failure reason. */
export function reasonFromStatus(status: number): FailureReason {
  if (status === 429) return "rate_limited";
  if (status === 413) return "too_long";
  return "offline";
}

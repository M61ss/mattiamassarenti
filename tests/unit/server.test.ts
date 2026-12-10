import { describe, expect, it } from "vitest";
import { fallbackMessage, reasonFromStatus } from "../../src/lib/assistant/fallback";
import { createRateLimiter } from "../../src/lib/assistant/rate-limit";
import { limits, validateRequest } from "../../src/lib/assistant/validate";

const user = (content: string) => ({ role: "user", content });
const assistant = (content: string) => ({ role: "assistant", content });

describe("validateRequest", () => {
  it("accepts a question and defaults the locale", () => {
    expect(validateRequest({ messages: [user(" hi ")] })).toEqual({
      ok: true,
      value: { locale: "en", messages: [{ role: "user", content: "hi" }] },
    });
  });

  it("keeps only the last few messages and never starts with an answer", () => {
    const messages = Array.from({ length: 9 }, (_, i) => (i % 2 === 0 ? user(`q${i}`) : assistant(`a${i}`)));
    const result = validateRequest({ locale: "it", messages });
    expect(result.ok && result.value.messages.length).toBe(limits.maxMessages - 1);
    expect(result.ok && result.value.messages[0]).toEqual({
      role: "user",
      content: "q4",
    });
    expect(result.ok && result.value.locale).toBe("it");
  });

  it("rejects malformed bodies", () => {
    for (const body of [
      null,
      [],
      {},
      { messages: "hi" },
      { messages: [] },
      { messages: [{ role: "system", content: "x" }] },
      { messages: [user("a"), user("b")] },
      { messages: [user("a"), assistant("b")] },
      { messages: [user("   ")] },
    ]) {
      expect(validateRequest(body)).toEqual({
        ok: false,
        error: "bad_request",
      });
    }
  });

  it("rejects questions over the input limit", () => {
    expect(
      validateRequest({
        messages: [user("x".repeat(limits.maxInputChars + 1))],
      }),
    ).toEqual({ ok: false, error: "too_long" });
  });
});

describe("createRateLimiter", () => {
  it("allows a burst up to the limit per key, then reports when to retry", () => {
    let now = 0;
    const check = createRateLimiter({
      limit: 2,
      windowMs: 60_000,
      now: () => now,
    });
    expect(check("a").allowed).toBe(true);
    expect(check("a").allowed).toBe(true);
    expect(check("a")).toEqual({ allowed: false, retryAfter: 60 });
    expect(check("b").allowed).toBe(true);
    now = 30_000;
    expect(check("a").retryAfter).toBe(30);
    now = 60_001;
    expect(check("a").allowed).toBe(true);
  });

  it("forgets the oldest visitors when it grows too large", () => {
    const check = createRateLimiter({
      limit: 1,
      windowMs: 60_000,
      maxKeys: 2,
      now: () => 0,
    });
    check("a");
    check("b");
    check("c");
    expect(check("a").allowed).toBe(true);
  });
});

describe("fallback", () => {
  it("speaks in character, in the visitor's language", () => {
    expect(fallbackMessage("en", "offline")).toBe("The neural link appears to be offline, sir. Try help.");
    expect(fallbackMessage("it", "offline")).toMatch(/collegamento neurale/);
    expect(fallbackMessage("en", "too_long")).toContain(String(limits.maxInputChars));
    expect(fallbackMessage("it", "rate_limited")).toMatch(/troppe richieste/);
  });

  it("maps HTTP statuses to reasons", () => {
    expect(reasonFromStatus(429)).toBe("rate_limited");
    expect(reasonFromStatus(413)).toBe("too_long");
    expect(reasonFromStatus(503)).toBe("offline");
    expect(reasonFromStatus(404)).toBe("offline");
  });
});

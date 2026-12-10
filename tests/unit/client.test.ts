import { describe, expect, it, vi } from "vitest";
import { ask } from "../../src/lib/assistant/client";
import { linkify } from "../../src/lib/assistant/linkify";

const messages = [{ role: "user" as const, content: "Who is he?" }];

function streaming(chunks: string[], status = 200): typeof fetch {
  return vi.fn(async () => {
    const encoder = new TextEncoder();
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        chunks.forEach((chunk) => controller.enqueue(encoder.encode(chunk)));
        controller.close();
      },
    });
    return new Response(body, { status });
  }) as unknown as typeof fetch;
}

describe("ask", () => {
  it("streams chunks and returns the full answer", async () => {
    const seen: string[] = [];
    const fetchImpl = streaming(["Good ", "evening."]);
    const outcome = await ask({
      locale: "en",
      messages,
      fetchImpl,
      onText: (c) => seen.push(c),
    });
    expect(outcome).toEqual({ ok: true, text: "Good evening." });
    expect(seen).toEqual(["Good ", "evening."]);
    const [url, init] = vi.mocked(fetchImpl).mock.calls[0];
    expect(url).toBe("/api/assistant");
    expect(JSON.parse(String(init?.body))).toEqual({ locale: "en", messages });
  });

  it("decodes multi-byte characters split across chunks", async () => {
    const bytes = new TextEncoder().encode("perché");
    const fetchImpl = vi.fn(
      async () =>
        new Response(
          new ReadableStream({
            start(c) {
              c.enqueue(bytes.slice(0, 5));
              c.enqueue(bytes.slice(5));
              c.close();
            },
          }),
        ),
    ) as unknown as typeof fetch;
    expect(await ask({ locale: "it", messages, fetchImpl })).toEqual({
      ok: true,
      text: "perché",
    });
  });

  it("maps HTTP errors to fallback reasons", async () => {
    expect(await ask({ locale: "en", messages, fetchImpl: streaming([], 429) })).toMatchObject({
      ok: false,
      reason: "rate_limited",
    });
    expect(await ask({ locale: "en", messages, fetchImpl: streaming([], 503) })).toMatchObject({
      ok: false,
      reason: "offline",
    });
  });

  it("treats network failures and empty answers as offline", async () => {
    const failing = vi.fn(async () => {
      throw new TypeError("network down");
    }) as unknown as typeof fetch;
    expect(await ask({ locale: "en", messages, fetchImpl: failing })).toEqual({
      ok: false,
      reason: "offline",
      text: "",
    });
    expect(await ask({ locale: "en", messages, fetchImpl: streaming(["  "]) })).toMatchObject({
      ok: false,
      reason: "offline",
    });
  });

  it("refuses over-long questions without calling the network", async () => {
    const fetchImpl = streaming(["x"]);
    const long = [{ role: "user" as const, content: "x".repeat(501) }];
    expect(await ask({ locale: "en", messages: long, fetchImpl })).toMatchObject({ ok: false, reason: "too_long" });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("gives up when the server does not answer in time", async () => {
    const hanging = vi.fn(
      (_url: unknown, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) =>
          init?.signal?.addEventListener("abort", () => reject(new Error("aborted"))),
        ),
    ) as unknown as typeof fetch;
    expect(await ask({ locale: "en", messages, fetchImpl: hanging, timeoutMs: 10 })).toMatchObject({
      ok: false,
      reason: "offline",
    });
  });
});

describe("linkify", () => {
  it("links URLs and emails, leaving trailing punctuation outside", () => {
    expect(linkify("See https://example.test/a. Or write to a.b@example.test!")).toEqual([
      { text: "See " },
      { text: "https://example.test/a", href: "https://example.test/a" },
      { text: ". Or write to " },
      { text: "a.b@example.test", href: "mailto:a.b@example.test" },
      { text: "!" },
    ]);
  });

  it("never links other schemes", () => {
    expect(linkify("javascript:alert(1)")).toEqual([{ text: "javascript:alert(1)" }]);
  });
});

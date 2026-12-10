export interface RateLimitDecision {
  allowed: boolean;
  /** Seconds until the next request would be allowed (0 when allowed). */
  retryAfter: number;
}

/**
 * Sliding-window limiter kept in memory. On serverless platforms each warm
 * instance has its own copy, so this is a best-effort second line behind the
 * platform's own rate limiting (see netlify/functions/assistant.mts).
 */
export function createRateLimiter(options: { limit: number; windowMs: number; now?: () => number; maxKeys?: number }) {
  const { limit, windowMs, now = Date.now, maxKeys = 5000 } = options;
  const hits = new Map<string, number[]>();

  return function check(key: string): RateLimitDecision {
    const time = now();
    const recent = (hits.get(key) ?? []).filter((stamp) => time - stamp < windowMs);
    if (recent.length >= limit) {
      hits.set(key, recent);
      return {
        allowed: false,
        retryAfter: Math.max(1, Math.ceil((recent[0] + windowMs - time) / 1000)),
      };
    }
    recent.push(time);
    hits.delete(key);
    hits.set(key, recent);
    // Forget the least recently seen visitors when the map grows too large.
    while (hits.size > maxKeys) {
      const oldest = hits.keys().next().value;
      if (oldest === undefined) break;
      hits.delete(oldest);
    }
    return { allowed: true, retryAfter: 0 };
  };
}

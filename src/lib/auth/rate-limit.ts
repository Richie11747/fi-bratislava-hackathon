/**
 * Fixed-window rate limiter kept in server memory.
 * Good enough to stop someone hammering the sign-in form from one browser; it is per server instance,
 * so on several instances (Vercel) it is a speed bump, not a guarantee. Supabase Auth has its own limits behind it.
 */
type Window = { start: number; count: number };

export function createRateLimiter({ limit, windowMs }: { limit: number; windowMs: number }) {
  const windows = new Map<string, Window>();

  return function hit(key: string, now = Date.now()): { ok: true } | { ok: false; retryAfterSec: number } {
    // drop expired entries now and then so the map cannot grow forever
    if (windows.size > 5_000) for (const [k, w] of windows) if (now - w.start >= windowMs) windows.delete(k);

    const w = windows.get(key);
    if (!w || now - w.start >= windowMs) {
      windows.set(key, { start: now, count: 1 });
      return { ok: true };
    }
    if (w.count >= limit) return { ok: false, retryAfterSec: Math.ceil((w.start + windowMs - now) / 1000) };
    w.count += 1;
    return { ok: true };
  };
}

export type LimitResult = { ok: true } | { ok: false; retryAfterSec: number };

/**
 * Verdict for a counter that was just incremented (the stored window start and count after the hit).
 * Shared by the memory limiter's semantics and the DB-backed one.
 */
export function windowVerdict(
  { windowStart, count }: { windowStart: number; count: number },
  { limit, windowMs }: { limit: number; windowMs: number },
  now: number,
): LimitResult {
  if (count <= limit) return { ok: true };
  return { ok: false, retryAfterSec: Math.max(1, Math.ceil((windowStart + windowMs - now) / 1000)) };
}

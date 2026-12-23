import "server-only";
import { createHash } from "node:crypto";
import { lt, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { isDatabaseConfigured } from "@/lib/env";
import { createRateLimiter, windowVerdict, type LimitResult } from "./rate-limit";

const { rateLimits } = schema;

/** The stored key: a hash, so the table never holds an e-mail or IP address. */
export function rateKey(name: string, raw: string): string {
  return `${name}:${createHash("sha256").update(raw.toLowerCase()).digest("hex")}`;
}

/**
 * Fixed-window limiter stored in Postgres, so the limit holds across server instances.
 * One atomic upsert per hit: a new window resets the counter, otherwise it increments.
 * If the database is unavailable it falls back to a per-instance memory limiter (fail-open to the
 * weaker limit, never to no limit, and never blocks sign-in because of a DB hiccup).
 */
export function createDbRateLimiter(
  name: string,
  opts: { limit: number; windowMs: number },
  /** Tests pass an in-memory database; the app uses the shared one. */
  database: () => Pick<ReturnType<typeof db>, "insert" | "delete"> = db,
  enabled: () => boolean = isDatabaseConfigured,
) {
  const memory = createRateLimiter(opts);
  const seconds = opts.windowMs / 1000;

  return async function hit(raw: string, now = new Date()): Promise<LimitResult> {
    if (!enabled()) return memory(raw, now.getTime());
    const key = rateKey(name, raw);
    try {
      const expired = sql`${rateLimits.windowStart} <= ${now.toISOString()}::timestamptz - make_interval(secs => ${seconds})`;
      const [row] = await database()
        .insert(rateLimits)
        .values({ key, windowStart: now, count: 1 })
        .onConflictDoUpdate({
          target: rateLimits.key,
          set: {
            windowStart: sql`case when ${expired} then ${now.toISOString()}::timestamptz else ${rateLimits.windowStart} end`,
            count: sql`case when ${expired} then 1 else ${rateLimits.count} + 1 end`,
          },
        })
        .returning({ windowStart: rateLimits.windowStart, count: rateLimits.count });
      // keep the table small: now and then drop windows that ended a day ago
      if (Math.random() < 0.02)
        void database()
          .delete(rateLimits)
          .where(lt(rateLimits.windowStart, new Date(now.getTime() - 86_400_000)))
          .catch(() => {});
      if (!row) return { ok: true };
      return windowVerdict({ windowStart: new Date(row.windowStart).getTime(), count: row.count }, opts, now.getTime());
    } catch (err) {
      console.error("[rate-limit] DB nedostupná, používam limit v pamäti", err);
      return memory(raw, now.getTime());
    }
  };
}

import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { beforeAll, describe, expect, it, vi } from "vitest";
import * as schema from "@/lib/db/schema";

vi.mock("server-only", () => ({}));

const { createDbRateLimiter, rateKey } = await import("./db-rate-limit");

// The real migration on a throwaway in-memory Postgres: tests the actual upsert SQL.
const client = new PGlite();
const testDb = drizzle(client, { schema });
beforeAll(async () => {
  const sqlText = fs.readFileSync(path.join(process.cwd(), "drizzle", "0005_rate_limits.sql"), "utf8");
  await client.exec(sqlText.replaceAll("--> statement-breakpoint", ""));
});

const limiter = (name: string) =>
  createDbRateLimiter(
    name,
    { limit: 2, windowMs: 60_000 },
    () => testDb as never,
    () => true,
  );

describe("createDbRateLimiter (PGlite)", () => {
  it("counts per key in the database and resets with a new window", async () => {
    const hit = limiter("t1");
    const t0 = new Date("2026-12-14T10:00:00Z");
    expect(await hit("a@b.sk", t0)).toEqual({ ok: true });
    expect(await hit("A@B.sk", new Date(t0.getTime() + 1_000))).toEqual({ ok: true }); // case-insensitive key
    expect(await hit("a@b.sk", new Date(t0.getTime() + 2_000))).toEqual({ ok: false, retryAfterSec: 58 });
    expect(await hit("other@b.sk", t0)).toEqual({ ok: true });
    expect(await hit("a@b.sk", new Date(t0.getTime() + 60_000))).toEqual({ ok: true }); // new window
  });

  it("is shared by two limiter instances (like two servers)", async () => {
    const t0 = new Date("2026-12-14T11:00:00Z");
    const serverA = limiter("t2");
    const serverB = limiter("t2");
    await serverA("x", t0);
    await serverB("x", t0);
    expect((await serverA("x", t0)).ok).toBe(false);
  });

  it("stores only hashes", async () => {
    await limiter("t3")("secret@mail.sk");
    const { rows } = await client.query<{ key: string }>("select key from rate_limits");
    expect(rows.some((r) => r.key.includes("secret"))).toBe(false);
    expect(rows.map((r) => r.key)).toContain(rateKey("t3", "secret@mail.sk"));
  });

  it("falls back to memory when the database fails", async () => {
    const broken = createDbRateLimiter(
      "t4",
      { limit: 1, windowMs: 60_000 },
      () =>
        ({
          insert: () => {
            throw new Error("down");
          },
        }) as never,
      () => true,
    );
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await broken("k")).ok).toBe(true);
    expect((await broken("k")).ok).toBe(false);
    err.mockRestore();
  });
});

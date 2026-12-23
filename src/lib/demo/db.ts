import "server-only";
import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import * as schema from "@/lib/db/schema";
import { demoSeedSql } from "./seed";

/**
 * Demo database: real Postgres (PGlite, WASM) running inside the Next.js server process.
 * Used only when DATABASE_URL is empty, so the whole app can be clicked through before Supabase exists.
 * Data lives in .demo-data/ (gitignored); `npm run demo:reset` deletes it and the next request re-seeds.
 */
// DEMO_DATA_DIR lets e2e tests run on their own throwaway copy instead of the one you click through.
export const DEMO_DIR = process.env.DEMO_DATA_DIR
  ? path.resolve(process.env.DEMO_DATA_DIR)
  : path.join(process.cwd(), ".demo-data");
const PG_DIR = path.join(DEMO_DIR, "pg");
const READY_FILE = path.join(DEMO_DIR, "ready");

/**
 * Later table migrations, written to be idempotent (`if not exists`): they run on a fresh demo DB after 0000
 * and again on every start, so a demo DB created before the migration catches up without `demo:reset`.
 */
const LATER_MIGRATIONS = [
  "0003_ai_summary.sql",
  "0004_discord.sql",
  "0005_rate_limits.sql",
  "0006_required_items.sql",
  "0007_legal.sql",
  "0009_profile_links.sql",
  "0011_public_people.sql",
  "0012_hosted_hackathons.sql",
];

function laterMigrationsSql() {
  return LATER_MIGRATIONS.map((f) =>
    fs.readFileSync(path.join(process.cwd(), "drizzle", f), "utf8").replaceAll("--> statement-breakpoint", ""),
  ).join("\n");
}

function initSql() {
  // Only the table migration: RLS (0001) and Storage (0002) are Supabase-specific and the server bypasses RLS anyway.
  const tables = fs.readFileSync(path.join(process.cwd(), "drizzle", "0000_init.sql"), "utf8");
  return [
    "create schema if not exists auth;",
    "create table if not exists auth.users (id uuid primary key, email text);",
    tables.replaceAll("--> statement-breakpoint", ""),
    laterMigrationsSql(),
    demoSeedSql(),
  ].join("\n");
}

/** Drops everything and seeds again, for a running demo server (lib/demo/guide-actions.ts). */
export function resetSql() {
  return ["drop schema public cascade;", "create schema public;", "drop schema auth cascade;", initSql()].join("\n");
}

export function createDemoDb() {
  // `next build` runs several workers at once: keep their throwaway DB in memory instead of sharing the folder.
  const inMemory = process.env.NEXT_PHASE === "phase-production-build";
  const fresh = inMemory || !fs.existsSync(READY_FILE);
  if (!inMemory) {
    if (fresh) fs.rmSync(PG_DIR, { recursive: true, force: true }); // half-initialized leftovers
    fs.mkdirSync(PG_DIR, { recursive: true });
  }
  const client = new PGlite(inMemory ? undefined : PG_DIR);

  if (fresh) {
    // Queued before any request query (PGlite runs queries one at a time, in order).
    client
      .exec(initSql())
      .then(() => {
        if (!inMemory) fs.writeFileSync(READY_FILE, new Date().toISOString());
        console.info("[demo] databáza pripravená");
      })
      .catch((err: unknown) => console.error("[demo] inicializácia databázy zlyhala", err));
  } else {
    client.exec(laterMigrationsSql()).catch((err: unknown) => console.error("[demo] migrácia zlyhala", err));
  }
  return drizzle(client, { schema });
}

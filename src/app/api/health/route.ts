import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isDatabaseConfigured, isDemoMode } from "@/lib/env";

export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };

/**
 * Uptime check for monitoring (Vercel, UptimeRobot…): 200 when the app can reach its database,
 * 503 when it can't. Says nothing about users or configuration values.
 */
export async function GET() {
  const mode = isDemoMode() ? "demo" : "supabase";
  if (!isDatabaseConfigured())
    return NextResponse.json({ ok: false, mode, db: "not-configured" }, { status: 503, headers: noStore });

  const started = Date.now();
  try {
    await Promise.race([
      db().execute(sql`select 1`),
      new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 5_000)),
    ]);
    return NextResponse.json({ ok: true, mode, db: "ok", latencyMs: Date.now() - started }, { headers: noStore });
  } catch {
    return NextResponse.json({ ok: false, mode, db: "down" }, { status: 503, headers: noStore });
  }
}

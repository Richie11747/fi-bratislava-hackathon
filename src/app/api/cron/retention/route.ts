import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { audit } from "@/lib/audit";
import { isDatabaseConfigured } from "@/lib/env";
import { applyRetention } from "@/lib/retention";

export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };
const digest = (s: string) => createHash("sha256").update(s).digest();

/**
 * Daily retention run (vercel.json → crons). Vercel sends `Authorization: Bearer $CRON_SECRET`;
 * without CRON_SECRET set the endpoint does not exist, so nobody can trigger deletions from outside.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !isDatabaseConfigured()) return new NextResponse(null, { status: 404, headers: noStore });
  const given = request.headers.get("authorization") ?? "";
  if (!timingSafeEqual(digest(given), digest(`Bearer ${secret}`)))
    return NextResponse.json({ ok: false }, { status: 401, headers: noStore });

  const done = await applyRetention();
  const registrations = done.items.reduce((n, i) => n + i.registrations, 0);
  const teams = done.items.reduce((n, i) => n + i.teams, 0);
  if (registrations + teams + done.auditEntries + done.applications > 0)
    await audit({
      actorId: null,
      action: "retention.cron",
      entity: "hackathon",
      metadata: {
        registrations,
        teams,
        auditEntries: done.auditEntries,
        applications: done.applications,
        hackathons: done.items.length,
      },
    });
  return NextResponse.json(
    {
      ok: true,
      hackathons: done.items.length,
      registrations,
      teams,
      auditEntries: done.auditEntries,
      applications: done.applications,
    },
    { headers: noStore },
  );
}

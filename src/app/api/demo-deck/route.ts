import { and, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { hasRole } from "@/lib/auth/roles";
import { db, schema } from "@/lib/db";
import { isDemoMode } from "@/lib/env";
import { parseDeckPath, readDemoDeck } from "@/lib/demo/files";

/** Demo mode only: serves an uploaded pitch deck to its team members and to staff. */
export async function GET(request: NextRequest) {
  if (!isDemoMode()) return new NextResponse(null, { status: 404 });
  const p = request.nextUrl.searchParams.get("path") ?? "";
  const parsed = parseDeckPath(p);
  const user = await getSessionUser();
  if (!parsed || !user) return new NextResponse(null, { status: 404 });

  if (!hasRole(user.profile?.role, "judge")) {
    const [member] = await db()
      .select({ id: schema.teamMembers.id })
      .from(schema.teamMembers)
      .where(and(eq(schema.teamMembers.teamId, parsed.teamId), eq(schema.teamMembers.userId, user.id)));
    if (!member) return new NextResponse(null, { status: 404 });
  }

  const file = await readDemoDeck(p);
  if (!file) return new NextResponse(null, { status: 404 });
  return new NextResponse(new Uint8Array(file), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": 'inline; filename="pitch-deck.pdf"' },
  });
}

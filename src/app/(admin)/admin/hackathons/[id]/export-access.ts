import { NextResponse } from "next/server";
import { canManageHackathon } from "@/lib/auth/hackathon-access";
import { getSessionUser } from "@/lib/auth/session";
import { getHackathonById } from "@/lib/db/queries/hackathons";
import type { Hackathon } from "@/lib/db/schema";
import { isUuid } from "@/lib/utils";

/** CSV exports are for the host of the hackathon and organizers: the hackathon to export, or the response that refuses it. */
export async function hackathonForExport(id: string): Promise<Hackathon | NextResponse> {
  const user = await getSessionUser();
  if (!user || !isUuid(id) || !(await canManageHackathon(user, id)))
    return new NextResponse("Forbidden", { status: 403 });
  const h = await getHackathonById(id);
  return h ?? new NextResponse("Not found", { status: 404 });
}

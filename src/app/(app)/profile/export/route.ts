import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/session";
import { exportMyData } from "@/lib/db/queries/my-data";

export const dynamic = "force-dynamic";

/** "Download my data": the signed-in user's own records as a JSON file (GDPR art. 15 and 20). */
export async function GET() {
  const user = await requireUser("/profile");
  const data = await exportMyData(user.id, user.email);
  const day = new Date().toISOString().slice(0, 10);
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="moje-data-fi-hackathon-${day}.json"`,
      "Cache-Control": "private, no-store",
    },
  });
}

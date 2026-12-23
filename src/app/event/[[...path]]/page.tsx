import { redirect } from "next/navigation";
import { getCurrentHackathon } from "@/lib/db/queries/event";
import { isDatabaseConfigured } from "@/lib/env";
import { eventPath } from "@/lib/hackathon/event-path";

/** The short address /event (and old links below it) leads to the event hub of the current main event. */
export default async function EventRedirect({ params }: { params: Promise<{ path?: string[] }> }) {
  const { path = [] } = await params;
  const h = isDatabaseConfigured() ? await getCurrentHackathon() : null;
  redirect(h ? eventPath(h.slug, path.map((p) => `/${encodeURIComponent(decodeURIComponent(p))}`).join("")) : "/");
}

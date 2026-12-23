import "server-only";
import { notFound, redirect } from "next/navigation";
import { getSessionUser, requireUser } from "@/lib/auth/session";
import { canManageHackathon } from "@/lib/auth/hackathon-access";
import { hasRole } from "@/lib/auth/roles";
import type { SessionUser } from "@/lib/auth/session";
import { getHackathonBySlug, getRegistration } from "@/lib/db/queries/hackathons";
import { getJudgeAccess } from "@/lib/db/queries/judging";

/** Staff = the host of this hackathon or an organizer. Only they see it as a draft; everyone else gets a 404. */
async function loadForUser(slug: string, user: SessionUser | null) {
  const h = await getHackathonBySlug(slug, { includeDraft: true });
  if (!h) notFound();
  const isStaff = await canManageHackathon(user, h.id);
  if (h.status === "draft" && !isStaff) notFound();
  return { h, isStaff };
}

/** Loads a hackathon for a public page (drafts visible to staff only) or 404s. */
export async function loadPublicHackathon(slug: string) {
  const user = await getSessionUser();
  return { user, ...(await loadForUser(slug, user)) };
}

/** Judge pages: signed in + assigned to this hackathon (or organizer), else 404 / forbidden. */
export async function loadJudgeHackathon(slug: string, path: string) {
  const user = await requireUser(path);
  if (!hasRole(user.profile?.role, "judge")) redirect("/dashboard?error=forbidden");
  const h = await getHackathonBySlug(slug);
  if (!h) notFound();
  const access = await getJudgeAccess(h.id, user);
  if (!access.allowed) notFound();
  return { h, user, categoryIds: access.categoryIds };
}

/** Participant-only sub-pages: signed in + approved registration, else back to the overview. */
export async function loadParticipantHackathon(slug: string, path: string) {
  const user = await requireUser(path);
  const { h, isStaff } = await loadForUser(slug, user);
  const registration = await getRegistration(h.id, user.id);
  if (registration?.status !== "approved") redirect(`/hackathons/${slug}?needs=registration`);
  return { h, user, isStaff };
}

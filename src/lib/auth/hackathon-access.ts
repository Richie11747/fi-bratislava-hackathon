import "server-only";
import { and, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db, schema } from "@/lib/db";
import { hasRole } from "./roles";
import { requireUser, type SessionUser } from "./session";

/**
 * Who may manage a hackathon. Organizers manage all of them; a host manages only the ones they are assigned to
 * (hackathon_hosts). Being a host is not a global role: it says nothing about any other hackathon.
 */

const { hackathonHosts, judgeAssignments, mentorSlots } = schema;

type MaybeUser = Pick<SessionUser, "id" | "profile"> | null;

export const isOrganizer = (user: MaybeUser) => hasRole(user?.profile?.role, "organizer");

const hostedIds = cache(async (userId: string): Promise<string[]> => {
  const rows = await db()
    .select({ id: hackathonHosts.hackathonId })
    .from(hackathonHosts)
    .where(eq(hackathonHosts.userId, userId));
  return rows.map((r) => r.id);
});

export async function canManageHackathon(user: MaybeUser, hackathonId: string): Promise<boolean> {
  if (!user) return false;
  return isOrganizer(user) || (await hostedIds(user.id)).includes(hackathonId);
}

/** Organizers, and hosts of at least one hackathon: who sees the admin at all. */
export async function canEnterAdmin(user: MaybeUser): Promise<boolean> {
  if (!user) return false;
  return isOrganizer(user) || (await hostedIds(user.id)).length > 0;
}

/** The admin area. `hackathonIds: null` means every hackathon (organizer). */
export async function requireAdminArea(): Promise<{ user: SessionUser; hackathonIds: string[] | null }> {
  const user = await requireUser();
  if (isOrganizer(user)) return { user, hackathonIds: null };
  const hackathonIds = await hostedIds(user.id);
  if (hackathonIds.length === 0) redirect("/dashboard?error=forbidden");
  return { user, hackathonIds };
}

/** Pages and actions of one hackathon: its host or an organizer, everyone else is sent away. */
export async function requireHackathonManager(hackathonId: string): Promise<SessionUser> {
  const user = await requireUser();
  if (!(await canManageHackathon(user, hackathonId))) redirect("/dashboard?error=forbidden");
  return user;
}

/**
 * Judges, mentors and hosts must not compete in the hackathon they serve; in any other one they may.
 * Organizers see every project and every score, so they don't compete anywhere.
 */
export async function mayCompete(user: SessionUser, hackathonId: string): Promise<boolean> {
  if (await canManageHackathon(user, hackathonId)) return false;
  const [judging, mentoring] = await Promise.all([
    db().$count(
      judgeAssignments,
      and(eq(judgeAssignments.hackathonId, hackathonId), eq(judgeAssignments.judgeId, user.id)),
    ),
    db().$count(mentorSlots, and(eq(mentorSlots.hackathonId, hackathonId), eq(mentorSlots.mentorId, user.id))),
  ]);
  return judging + mentoring === 0;
}

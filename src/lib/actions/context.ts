import "server-only";
import { revalidatePath } from "next/cache";
import { and, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import type { Hackathon } from "@/lib/db/schema";
import { getHackathonById, getRegistration } from "@/lib/db/queries/hackathons";
import { getTeam } from "@/lib/db/queries/teams";
import { isOrganizer, requireHackathonManager } from "@/lib/auth/hackathon-access";
import { requireRole } from "@/lib/auth/session";
import { canManageTeams } from "@/lib/hackathon/rules";
import { ActionError } from "./result";

/** Shared guards and helpers for server actions (not an action module itself). */

const { teams, teamMembers, joinRequests, registrations } = schema;

type Tx = Parameters<Parameters<ReturnType<typeof db>["transaction"]>[0]>[0];

export function absoluteUrl(path: string) {
  return new URL(path, process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").toString();
}

export async function loadHackathon(id: string) {
  const h = await getHackathonById(id);
  if (!h || h.status === "draft") throw new ActionError("Hackathon neexistuje.");
  return h;
}

export async function loadTeamContext(teamId: string, userId: string) {
  const team = await getTeam(teamId);
  if (!team) throw new ActionError("Tím neexistuje.");
  const h = await getHackathonById(team.hackathonId);
  if (!h) throw new ActionError("Hackathon neexistuje.");
  return { team, h, isLeader: team.leaderId === userId };
}

export function requireTeamsOpen(h: Hackathon) {
  if (!canManageTeams(h)) throw new ActionError("Zmeny v tímoch už nie sú povolené.");
}

export async function requireApprovedRegistration(hackathonId: string, userId: string) {
  const r = await getRegistration(hackathonId, userId);
  if (r?.status !== "approved") throw new ActionError("Najprv sa zaregistruj na hackathon.");
}

/** Locks the team row (serializes concurrent joins) and returns its member count. Call inside a transaction. */
export async function lockTeamAndCount(tx: Tx, teamId: string) {
  await tx.select({ id: teams.id }).from(teams).where(eq(teams.id, teamId)).for("update");
  return tx.$count(teamMembers, eq(teamMembers.teamId, teamId));
}

/** Voids the user's pending join requests in a hackathon: they joined a team or withdrew. */
export async function revokePendingRequests(tx: Tx, hackathonId: string, userId: string) {
  await tx
    .update(joinRequests)
    .set({ status: "revoked" })
    .where(
      and(
        eq(joinRequests.userId, userId),
        eq(joinRequests.status, "pending"),
        inArray(joinRequests.teamId, tx.select({ id: teams.id }).from(teams).where(eq(teams.hackathonId, hackathonId))),
      ),
    );
}

export function revalidateHackathon(slug: string) {
  revalidatePath(`/hackathons/${slug}`, "layout");
  revalidatePath("/");
  revalidatePath("/dashboard");
}

/** Admin actions of one hackathon: its host or an organizer. What hosts can't do uses organizerContext instead. */
export async function adminContext(hackathonId: string) {
  const user = await requireHackathonManager(hackathonId);
  const h = await getHackathonById(hackathonId);
  if (!h) throw new ActionError("Hackathon neexistuje.");
  return { user, h, organizer: isOrganizer(user) };
}

/** Admin actions a host may not do even on their own hackathon. */
export async function organizerContext(hackathonId: string) {
  const user = await requireRole("organizer");
  const h = await getHackathonById(hackathonId);
  if (!h) throw new ActionError("Hackathon neexistuje.");
  return { user, h };
}

/** Judges, mentors and hosts must not compete in the hackathon they serve (registration checks the other way round). */
export async function requireNotCompeting(hackathonId: string, userId: string, message: string) {
  const competing = await db().$count(
    registrations,
    and(
      eq(registrations.hackathonId, hackathonId),
      eq(registrations.userId, userId),
      eq(registrations.status, "approved"),
    ),
  );
  if (competing > 0) throw new ActionError(message);
}

/** After an admin change: the hackathon's public pages and every admin tab. */
export function revalidateAdmin(h: { slug: string }) {
  revalidateHackathon(h.slug);
  revalidatePath("/admin", "layout");
}

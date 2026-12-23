"use server";

import { redirect } from "next/navigation";
import { and, asc, eq, inArray, isNotNull, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { planAccountDeletion } from "@/lib/auth/account-deletion";
import { requireUser } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { clearDemoSession } from "@/lib/demo/auth";
import { isDemoMode } from "@/lib/env";
import { removePitchDecks } from "@/lib/storage";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { formObject } from "@/lib/validations/common";
import { ActionError, runAction, type ActionState } from "./result";

const { profiles, teamMembers, teams, hackathons, hackathonHosts, submissions } = schema;

const CONFIRM_WORD = "ZMAZAŤ";
const deleteSchema = z.object({
  confirm: z
    .string()
    .trim()
    .refine((v) => v.toUpperCase() === CONFIRM_WORD, `Pre potvrdenie napíš ${CONFIRM_WORD}.`),
});

/**
 * The signed-in participant deletes their account (GDPR art. 17). Teams they lead pass to the oldest
 * other member; teams they were alone in are removed with their project. Refused while one of their
 * hackathons is still running, and for judges/organizers (their scores are part of published results).
 */
export async function deleteAccount(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const user = await requireUser();
    deleteSchema.parse(formObject(fd));

    const mine = await db()
      .select({ teamId: teamMembers.teamId, hackathonStatus: hackathons.status, leaderId: teams.leaderId })
      .from(teamMembers)
      .innerJoin(teams, eq(teams.id, teamMembers.teamId))
      .innerJoin(hackathons, eq(hackathons.id, teamMembers.hackathonId))
      .where(eq(teamMembers.userId, user.id));
    const teamIds = mine.map((m) => m.teamId);
    const others = teamIds.length
      ? await db()
          .select({ teamId: teamMembers.teamId, userId: teamMembers.userId })
          .from(teamMembers)
          .where(and(inArray(teamMembers.teamId, teamIds), ne(teamMembers.userId, user.id)))
          .orderBy(asc(teamMembers.joinedAt))
      : [];

    const hosted = await db()
      .select({ status: hackathons.status })
      .from(hackathonHosts)
      .innerJoin(hackathons, eq(hackathons.id, hackathonHosts.hackathonId))
      .where(eq(hackathonHosts.userId, user.id));

    const plan = planAccountDeletion(
      user.profile?.role ?? "participant",
      mine.map((m) => ({
        teamId: m.teamId,
        hackathonStatus: m.hackathonStatus,
        isLeader: m.leaderId === user.id,
        otherMemberIds: others.filter((o) => o.teamId === m.teamId).map((o) => o.userId),
      })),
      hosted.map((x) => x.status),
    );
    if (!plan.ok) throw new ActionError(plan.reason);

    const decks = plan.deleteTeams.length
      ? await db()
          .select({ path: submissions.pitchDeckPath })
          .from(submissions)
          .where(and(inArray(submissions.teamId, plan.deleteTeams), isNotNull(submissions.pitchDeckPath)))
      : [];

    await db().transaction(async (tx) => {
      for (const t of plan.transfer) {
        await tx.update(teams).set({ leaderId: t.newLeaderId }).where(eq(teams.id, t.teamId));
        await tx
          .update(teamMembers)
          .set({ role: "leader" })
          .where(and(eq(teamMembers.teamId, t.teamId), eq(teamMembers.userId, t.newLeaderId)));
      }
      if (plan.deleteTeams.length) await tx.delete(teams).where(inArray(teams.id, plan.deleteTeams));
      if (isDemoMode()) await tx.execute(sql`delete from auth.users where id = ${user.id}`);
    });

    await removePitchDecks(decks.map((d) => d.path).filter((p): p is string => Boolean(p)));

    // The profile goes with the sign-in account (foreign key, on delete cascade), and with the profile the
    // registrations, memberships and join requests; audit entries stay with actor = null. In this order a failure
    // leaves an account that still works, so the person can try again.
    if (isDemoMode()) await clearDemoSession();
    else {
      const { error } = await createServiceClient().auth.admin.deleteUser(user.id);
      if (error && error.status !== 404) {
        console.error("[account] auth user delete failed", user.id, error.message);
        throw new ActionError("Účet sa nepodarilo zmazať celý. Skús to znova o chvíľu alebo nám napíš.");
      }
      await db().delete(profiles).where(eq(profiles.id, user.id)); // already gone, unless the sign-in account was
      await (await createClient()).auth.signOut();
    }
    redirect("/ucet-zmazany");
  });
}

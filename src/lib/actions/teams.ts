"use server";

import { redirect } from "next/navigation";
import { and, asc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { canManageHackathon } from "@/lib/auth/hackathon-access";
import { getRegistration } from "@/lib/db/queries/hackathons";
import { getMembership, getSubmission, getTeamByInviteCode } from "@/lib/db/queries/teams";
import { emails, sendEmail } from "@/lib/email";
import { generateInviteCode, teamHasRoom } from "@/lib/hackathon/rules";
import { isDemoMode } from "@/lib/env";
import { removePitchDecks } from "@/lib/storage";
import { formObject } from "@/lib/validations/common";
import {
  createTeamSchema,
  inviteByEmailSchema,
  inviteCodeSchema,
  joinRequestSchema,
  lookingForMembersSchema,
  removeMemberSchema,
  respondJoinRequestSchema,
  teamIdSchema,
  updateTeamSchema,
} from "@/lib/validations/team";
import {
  absoluteUrl,
  loadHackathon,
  loadTeamContext,
  lockTeamAndCount,
  requireApprovedRegistration,
  requireTeamsOpen,
  revalidateHackathon,
  revokePendingRequests,
} from "./context";
import { enforceLimit } from "./limits";
import { ActionError, runAction, success, type ActionState } from "./result";

const { teams, teamMembers, categories, teamInvites, joinRequests, profiles, submissions } = schema;

async function assertCategory(hackathonId: string, categoryId: string | null) {
  if (!categoryId) return;
  const [c] = await db()
    .select({ id: categories.id })
    .from(categories)
    .where(and(eq(categories.id, categoryId), eq(categories.hackathonId, hackathonId)))
    .limit(1);
  if (!c) throw new ActionError("Neplatná kategória.");
}

const teamPage = (slug: string) => `/hackathons/${slug}/team`;

export async function createTeam(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const user = await requireUser();
    const input = createTeamSchema.parse(formObject(fd));
    const h = await loadHackathon(input.hackathonId);
    requireTeamsOpen(h);
    await requireApprovedRegistration(h.id, user.id);
    await assertCategory(h.id, input.categoryId);
    if (await getMembership(h.id, user.id)) throw new ActionError("Už si v tíme. Najprv ho opusti.");

    await db().transaction(async (tx) => {
      const [team] = await tx
        .insert(teams)
        .values({
          hackathonId: h.id,
          name: input.name,
          description: input.description,
          categoryId: input.categoryId,
          inviteCode: generateInviteCode(),
          leaderId: user.id,
        })
        .returning({ id: teams.id });
      await tx.insert(teamMembers).values({ teamId: team.id, hackathonId: h.id, userId: user.id, role: "leader" });
      await revokePendingRequests(tx, h.id, user.id);
    });
    revalidateHackathon(h.slug);
    return success("Tím je vytvorený. Pozvi spoluhráčov!");
  });
}

export async function updateTeam(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const user = await requireUser();
    const input = updateTeamSchema.parse(formObject(fd));
    const { team, h, isLeader } = await loadTeamContext(input.teamId, user.id);
    const manager = await canManageHackathon(user, h.id);
    if (!isLeader && !manager) throw new ActionError("Tím môže upravovať iba líder.");
    requireTeamsOpen(h);
    if (!manager) await requireApprovedRegistration(h.id, user.id);
    await assertCategory(h.id, input.categoryId);
    await db()
      .update(teams)
      .set({
        name: input.name,
        description: input.description,
        categoryId: input.categoryId,
        lookingForMembers: input.lookingForMembers,
      })
      .where(eq(teams.id, team.id));
    revalidateHackathon(h.slug);
    return success("Tím je uložený.");
  });
}

/** The "Hľadáme ľudí" switch in the lobby: toggles team visibility in the team finder. */
export async function setLookingForMembers(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const user = await requireUser();
    const input = lookingForMembersSchema.parse(formObject(fd));
    const { team, h, isLeader } = await loadTeamContext(input.teamId, user.id);
    if (!isLeader && !(await canManageHackathon(user, h.id))) throw new ActionError("Toto môže meniť iba líder tímu.");
    requireTeamsOpen(h);
    await db().update(teams).set({ lookingForMembers: input.lookingForMembers }).where(eq(teams.id, team.id));
    revalidateHackathon(h.slug);
    return success(input.lookingForMembers ? "Tím sa zobrazuje ako hľadajúci ľudí." : "Tím je skrytý z hľadania.");
  });
}

export async function joinTeamByCode(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const user = await requireUser();
    const { code } = inviteCodeSchema.parse(formObject(fd));
    const row = await getTeamByInviteCode(code);
    if (!row || row.hackathon.status === "draft") throw new ActionError("Pozvánka neplatí.");
    const { team, hackathon: h } = row;
    requireTeamsOpen(h);
    await requireApprovedRegistration(h.id, user.id);
    if (await getMembership(h.id, user.id)) throw new ActionError("Už si v tíme. Najprv ho opusti.");

    await db().transaction(async (tx) => {
      const count = await lockTeamAndCount(tx, team.id);
      if (!teamHasRoom(count, h.maxTeamSize)) throw new ActionError("Tím je už plný.");
      await tx.insert(teamMembers).values({ teamId: team.id, hackathonId: h.id, userId: user.id, role: "member" });
      await revokePendingRequests(tx, h.id, user.id);
      await tx
        .update(teamInvites)
        .set({ status: "accepted" })
        .where(
          and(
            eq(teamInvites.teamId, team.id),
            eq(teamInvites.status, "pending"),
            sql`lower(${teamInvites.email}) = ${user.email.toLowerCase()}`,
          ),
        );
    });
    revalidateHackathon(h.slug);
    redirect(teamPage(h.slug));
  });
}

export async function leaveTeam(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const user = await requireUser();
    const { teamId } = teamIdSchema.parse(formObject(fd));
    const { team, h } = await loadTeamContext(teamId, user.id);
    requireTeamsOpen(h);
    const submission = await getSubmission(team.id);

    const teamDeleted = await db().transaction(async (tx) => {
      await lockTeamAndCount(tx, team.id);
      // read under the lock: two people leaving at once must not leave the team without a leader
      const [now] = await tx.select({ leaderId: teams.leaderId }).from(teams).where(eq(teams.id, team.id));
      if (!now) throw new ActionError("Tím neexistuje.");
      if (await tx.$count(submissions, and(eq(submissions.teamId, team.id), eq(submissions.locked, true))))
        throw new ActionError("Odovzdanie je uzamknuté, tím už nemožno opustiť.");
      const members = await tx
        .select({ userId: teamMembers.userId })
        .from(teamMembers)
        .where(eq(teamMembers.teamId, team.id))
        .orderBy(asc(teamMembers.joinedAt));
      if (!members.some((m) => m.userId === user.id)) throw new ActionError("Nie si členom tohto tímu.");
      const others = members.filter((m) => m.userId !== user.id);

      if (others.length === 0) {
        await tx.delete(teams).where(eq(teams.id, team.id)); // last member: the team disappears
        return true;
      }
      await tx.delete(teamMembers).where(and(eq(teamMembers.teamId, team.id), eq(teamMembers.userId, user.id)));
      if (now.leaderId === user.id) {
        const next = others[0].userId; // longest-standing member becomes leader
        await tx.update(teams).set({ leaderId: next }).where(eq(teams.id, team.id));
        await tx
          .update(teamMembers)
          .set({ role: "leader" })
          .where(and(eq(teamMembers.teamId, team.id), eq(teamMembers.userId, next)));
      }
      return false;
    });
    if (teamDeleted && submission?.pitchDeckPath) await removePitchDecks([submission.pitchDeckPath]);
    revalidateHackathon(h.slug);
    redirect(teamPage(h.slug));
  });
}

export async function removeMember(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const user = await requireUser();
    const input = removeMemberSchema.parse(formObject(fd));
    const { team, h, isLeader } = await loadTeamContext(input.teamId, user.id);
    if (!isLeader && !(await canManageHackathon(user, h.id))) throw new ActionError("Členov môže odobrať iba líder.");
    if (input.userId === team.leaderId) throw new ActionError("Lídra nemožno odobrať. Líder môže tím opustiť.");
    requireTeamsOpen(h);
    const deleted = await db()
      .delete(teamMembers)
      .where(and(eq(teamMembers.teamId, team.id), eq(teamMembers.userId, input.userId)))
      .returning({ id: teamMembers.id });
    if (deleted.length === 0) throw new ActionError("Tento člen v tíme nie je.");
    revalidateHackathon(h.slug);
    return success("Člen bol odobratý.");
  });
}

export async function regenerateInviteCode(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const user = await requireUser();
    const { teamId } = teamIdSchema.parse(formObject(fd));
    const { team, h, isLeader } = await loadTeamContext(teamId, user.id);
    if (!isLeader) throw new ActionError("Kód môže zmeniť iba líder.");
    await db().update(teams).set({ inviteCode: generateInviteCode() }).where(eq(teams.id, team.id));
    revalidateHackathon(h.slug);
    return success("Nový kód je vygenerovaný. Starý už neplatí.");
  });
}

export async function inviteByEmail(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const user = await requireUser();
    const input = inviteByEmailSchema.parse(formObject(fd));
    const { team, h, isLeader } = await loadTeamContext(input.teamId, user.id);
    if (!isLeader) throw new ActionError("Pozývať môže iba líder.");
    requireTeamsOpen(h);
    await requireApprovedRegistration(h.id, user.id);
    const count = await db().$count(teamMembers, eq(teamMembers.teamId, team.id));
    if (!teamHasRoom(count, h.maxTeamSize)) throw new ActionError("Tím je už plný.");
    await enforceLimit("teamInvite", user.id);

    const [invite] = await db()
      .insert(teamInvites)
      .values({
        teamId: team.id,
        email: input.email,
        invitedBy: user.id,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      })
      .returning({ id: teamInvites.id });
    const sent = await sendEmail({
      to: input.email,
      ...emails.teamInvite({
        teamName: team.name,
        hackathonTitle: h.title,
        inviterName: user.profile?.fullName || user.email,
        joinUrl: absoluteUrl(`/join/${team.inviteCode}`),
      }),
    });
    if (!sent && !isDemoMode()) {
      await db().delete(teamInvites).where(eq(teamInvites.id, invite.id));
      throw new ActionError("E-mail sa nepodarilo odoslať. Pošli spoluhráčovi kód tímu alebo to skús neskôr.");
    }
    return success(`Pozvánka odoslaná na ${input.email}.`);
  });
}

export async function requestToJoin(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const user = await requireUser();
    const input = joinRequestSchema.parse(formObject(fd));
    const { team, h } = await loadTeamContext(input.teamId, user.id);
    requireTeamsOpen(h);
    await requireApprovedRegistration(h.id, user.id);
    if (await getMembership(h.id, user.id)) throw new ActionError("Už si v tíme.");
    if (!team.lookingForMembers) throw new ActionError("Tento tím momentálne nehľadá nových členov.");
    const count = await db().$count(teamMembers, eq(teamMembers.teamId, team.id));
    if (!teamHasRoom(count, h.maxTeamSize)) throw new ActionError("Tím je už plný.");
    await enforceLimit("joinRequest", user.id);

    const inserted = await db()
      .insert(joinRequests)
      .values({ teamId: team.id, userId: user.id, message: input.message })
      .onConflictDoUpdate({
        target: [joinRequests.teamId, joinRequests.userId],
        set: { status: "pending", message: input.message, createdAt: new Date() },
        setWhere: sql`${joinRequests.status} <> 'pending'`,
      })
      .returning({ id: joinRequests.id });
    if (inserted.length === 0) return success("Žiadosť už čaká na odpoveď lídra.");

    const [leader] = await db().select({ email: profiles.email }).from(profiles).where(eq(profiles.id, team.leaderId));
    if (leader?.email) {
      await sendEmail({
        to: leader.email,
        ...emails.joinRequest({
          teamName: team.name,
          requesterName: user.profile?.fullName || "Nový účastník",
          url: absoluteUrl(teamPage(h.slug)),
        }),
      });
    }
    revalidateHackathon(h.slug);
    return success("Žiadosť odoslaná. Líder ju uvidí na stránke tímu.");
  });
}

export async function respondToJoinRequest(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const user = await requireUser();
    const input = respondJoinRequestSchema.parse(formObject(fd));
    const [req] = await db().select().from(joinRequests).where(eq(joinRequests.id, input.requestId)).limit(1);
    if (!req || req.status !== "pending") throw new ActionError("Žiadosť už nie je aktívna.");
    const { team, h, isLeader } = await loadTeamContext(req.teamId, user.id);
    if (!isLeader) throw new ActionError("Na žiadosti odpovedá iba líder.");

    if (input.decision === "accept") {
      requireTeamsOpen(h);
      await requireApprovedRegistration(h.id, user.id);
      // since asking, the person may have withdrawn or been rejected by the organizers
      if ((await getRegistration(h.id, req.userId))?.status !== "approved")
        throw new ActionError("Tento účastník už nemá platnú registráciu.");
      await db().transaction(async (tx) => {
        const count = await lockTeamAndCount(tx, team.id);
        if (!teamHasRoom(count, h.maxTeamSize)) throw new ActionError("Tím je už plný.");
        const [other] = await tx
          .select({ id: teamMembers.id })
          .from(teamMembers)
          .where(and(eq(teamMembers.hackathonId, h.id), eq(teamMembers.userId, req.userId)))
          .limit(1);
        if (other) throw new ActionError("Tento účastník je už v inom tíme.");
        await tx.insert(teamMembers).values({ teamId: team.id, hackathonId: h.id, userId: req.userId, role: "member" });
        await tx.update(joinRequests).set({ status: "accepted" }).where(eq(joinRequests.id, req.id));
        await revokePendingRequests(tx, h.id, req.userId);
      });
    } else {
      await db().update(joinRequests).set({ status: "declined" }).where(eq(joinRequests.id, req.id));
    }

    const [requester] = await db().select({ email: profiles.email }).from(profiles).where(eq(profiles.id, req.userId));
    if (requester?.email) {
      await sendEmail({
        to: requester.email,
        ...emails.joinDecision({
          teamName: team.name,
          accepted: input.decision === "accept",
          url: absoluteUrl(`/hackathons/${h.slug}`),
        }),
      });
    }
    revalidateHackathon(h.slug);
    return success(input.decision === "accept" ? "Člen pridaný do tímu." : "Žiadosť zamietnutá.");
  });
}

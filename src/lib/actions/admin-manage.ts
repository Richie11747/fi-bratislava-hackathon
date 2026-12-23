"use server";

import { redirect } from "next/navigation";
import { and, asc, eq, max, type AnyColumn } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { audit } from "@/lib/audit";
import { getSubmission } from "@/lib/db/queries/teams";
import { editionShift, moveInList, nextEditionDates, shiftDate, uniqueSlug } from "@/lib/hackathon/edition";
import { slugify } from "@/lib/hackathon/rules";
import { removePitchDecks } from "@/lib/storage";
import { formObject } from "@/lib/validations/common";
import {
  adminRemoveMemberSchema,
  adminRenameTeamSchema,
  adminTeamSchema,
  duplicateHackathonSchema,
  moveChildSchema,
  updateAnnouncementSchema,
  updateCategorySchema,
  updateScheduleItemSchema,
} from "@/lib/validations/hackathon";
import { updateCriterionSchema } from "@/lib/validations/judging";
import { updateMentorSlotSchema } from "@/lib/validations/mentoring";
import { adminContext, lockTeamAndCount, organizerContext, revalidateAdmin } from "./context";
import { ActionError, runAction, success, type ActionState } from "./result";

/**
 * Admin edits beyond add/delete (admin.ts): change an item in place, reorder lists, manage any team,
 * and start next year's edition (organizers only). Every action checks who manages the hackathon (adminContext).
 */

const {
  hackathons,
  hackathonHosts,
  categories,
  scheduleItems,
  mentorSlots,
  announcements,
  judgingCriteria,
  teams,
  teamMembers,
  scores,
} = schema;

// ---------- edit in place ----------

export async function updateCategory(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const { id, hackathonId, ...values } = updateCategorySchema.parse(formObject(fd));
    const { user, h } = await adminContext(hackathonId);
    const done = await db()
      .update(categories)
      .set(values)
      .where(and(eq(categories.id, id), eq(categories.hackathonId, h.id)))
      .returning({ id: categories.id });
    if (done.length === 0) throw new ActionError("Kategória neexistuje.");
    await audit({ actorId: user.id, hackathonId: h.id, action: "update", entity: "category", entityId: id });
    revalidateAdmin(h);
    return success("Kategória uložená.");
  });
}

export async function updateScheduleItem(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const { id, hackathonId, ...values } = updateScheduleItemSchema.parse(formObject(fd));
    const { user, h } = await adminContext(hackathonId);
    const done = await db()
      .update(scheduleItems)
      .set({ ...values, startsAt: values.startsAt! })
      .where(and(eq(scheduleItems.id, id), eq(scheduleItems.hackathonId, h.id)))
      .returning({ id: scheduleItems.id });
    if (done.length === 0) throw new ActionError("Bod agendy neexistuje.");
    await audit({ actorId: user.id, hackathonId: h.id, action: "update", entity: "schedule_item", entityId: id });
    revalidateAdmin(h);
    return success("Bod agendy uložený.");
  });
}

export async function updateMentorSlot(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const { id, hackathonId, startsAt, endsAt, meetingUrl } = updateMentorSlotSchema.parse(formObject(fd));
    const { user, h } = await adminContext(hackathonId);
    const done = await db()
      .update(mentorSlots)
      .set({ startsAt: startsAt!, endsAt: endsAt!, meetingUrl })
      .where(and(eq(mentorSlots.id, id), eq(mentorSlots.hackathonId, h.id)))
      .returning({ id: mentorSlots.id });
    if (done.length === 0) throw new ActionError("Termín neexistuje.");
    await audit({ actorId: user.id, hackathonId: h.id, action: "update", entity: "mentor_slot", entityId: id });
    revalidateAdmin(h);
    return success("Termín uložený.");
  });
}

export async function updateAnnouncement(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const { id, hackathonId, body, pinned } = updateAnnouncementSchema.parse(formObject(fd));
    const { user, h } = await adminContext(hackathonId);
    const done = await db()
      .update(announcements)
      .set({ body, pinned })
      .where(and(eq(announcements.id, id), eq(announcements.hackathonId, h.id)))
      .returning({ id: announcements.id });
    if (done.length === 0) throw new ActionError("Oznam neexistuje.");
    await audit({ actorId: user.id, hackathonId: h.id, action: "update", entity: "announcement", entityId: id });
    revalidateAdmin(h);
    return success("Oznam uložený.");
  });
}

export async function updateCriterion(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const { id, hackathonId, ...values } = updateCriterionSchema.parse(formObject(fd));
    const { user, h } = await adminContext(hackathonId);
    // a maximum below a given score would push totals over 100 points
    const [top] = await db()
      .select({ value: max(scores.value) })
      .from(scores)
      .where(eq(scores.criterionId, id));
    if (top?.value != null && values.maxScore < top.value)
      throw new ActionError(`Porota už dala ${top.value} b., maximum nemôže byť nižšie.`);
    const done = await db()
      .update(judgingCriteria)
      .set(values)
      .where(and(eq(judgingCriteria.id, id), eq(judgingCriteria.hackathonId, h.id)))
      .returning({ id: judgingCriteria.id });
    if (done.length === 0) throw new ActionError("Kritérium neexistuje.");
    await audit({ actorId: user.id, hackathonId: h.id, action: "update", entity: "criterion", entityId: id });
    revalidateAdmin(h);
    return success("Kritérium uložené.");
  });
}

// ---------- order ----------

/** `tiebreak` must match the order the lists are shown in (categories by age, criteria by name). */
async function reorder(table: typeof categories | typeof judgingCriteria, tiebreak: AnyColumn, fd: FormData) {
  const { hackathonId, id, direction } = moveChildSchema.parse(formObject(fd));
  const { h } = await adminContext(hackathonId);
  await db().transaction(async (tx) => {
    const rows = await tx
      .select({ id: table.id })
      .from(table)
      .where(eq(table.hackathonId, h.id))
      .orderBy(asc(table.sortOrder), asc(tiebreak));
    const order = moveInList(
      rows.map((r) => r.id),
      id,
      direction,
    );
    for (const [i, rowId] of order.entries()) await tx.update(table).set({ sortOrder: i }).where(eq(table.id, rowId));
  });
  revalidateAdmin(h);
}

export async function moveCategory(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    await reorder(categories, categories.createdAt, fd);
    return success("Poradie zmenené.");
  });
}

export async function moveCriterion(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    await reorder(judgingCriteria, judgingCriteria.name, fd);
    return success("Poradie zmenené.");
  });
}

// ---------- teams ----------

async function loadAdminTeam(hackathonId: string, teamId: string) {
  const ctx = await adminContext(hackathonId);
  const [team] = await db()
    .select()
    .from(teams)
    .where(and(eq(teams.id, teamId), eq(teams.hackathonId, ctx.h.id)));
  if (!team) throw new ActionError("Tím neexistuje.");
  return { ...ctx, team };
}

async function dropDeck(pitchDeckPath: string | null | undefined) {
  if (pitchDeckPath) await removePitchDecks([pitchDeckPath]);
}

export async function adminRenameTeam(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const input = adminRenameTeamSchema.parse(formObject(fd));
    const { user, h, team } = await loadAdminTeam(input.hackathonId, input.teamId);
    const [clash] = await db()
      .select({ id: teams.id })
      .from(teams)
      .where(and(eq(teams.hackathonId, h.id), eq(teams.name, input.name)));
    if (clash && clash.id !== team.id) throw new ActionError("Tím s týmto názvom už existuje.");
    await db().update(teams).set({ name: input.name }).where(eq(teams.id, team.id));
    await audit({ actorId: user.id, hackathonId: h.id, action: "update", entity: "team", entityId: team.id });
    revalidateAdmin(h);
    return success("Tím premenovaný.");
  });
}

/** Removes anyone, the leader too: the longest-standing member takes over, and a team left empty is deleted. */
export async function adminRemoveMember(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const input = adminRemoveMemberSchema.parse(formObject(fd));
    const { user, h, team } = await loadAdminTeam(input.hackathonId, input.teamId);
    const submission = await getSubmission(team.id);
    const teamDeleted = await db().transaction(async (tx) => {
      await lockTeamAndCount(tx, team.id);
      const [now] = await tx.select({ leaderId: teams.leaderId }).from(teams).where(eq(teams.id, team.id));
      if (!now) throw new ActionError("Tím neexistuje.");
      const members = await tx
        .select({ userId: teamMembers.userId })
        .from(teamMembers)
        .where(eq(teamMembers.teamId, team.id))
        .orderBy(asc(teamMembers.joinedAt));
      if (!members.some((m) => m.userId === input.userId)) throw new ActionError("Tento človek v tíme nie je.");
      const others = members.filter((m) => m.userId !== input.userId);
      if (others.length === 0) {
        await tx.delete(teams).where(eq(teams.id, team.id));
        return true;
      }
      await tx.delete(teamMembers).where(and(eq(teamMembers.teamId, team.id), eq(teamMembers.userId, input.userId)));
      if (now.leaderId === input.userId) {
        const next = others[0]!.userId;
        await tx.update(teams).set({ leaderId: next }).where(eq(teams.id, team.id));
        await tx
          .update(teamMembers)
          .set({ role: "leader" })
          .where(and(eq(teamMembers.teamId, team.id), eq(teamMembers.userId, next)));
      }
      return false;
    });
    if (teamDeleted) await dropDeck(submission?.pitchDeckPath);
    await audit({
      actorId: user.id,
      hackathonId: h.id,
      action: "delete",
      entity: "team_member",
      entityId: team.id,
      metadata: { userId: input.userId, teamDeleted },
    });
    revalidateAdmin(h);
    return success(teamDeleted ? "Člen odobratý, prázdny tím zrušený." : "Člen odobratý.");
  });
}

export async function adminDeleteTeam(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const input = adminTeamSchema.parse(formObject(fd));
    const { user, h, team } = await loadAdminTeam(input.hackathonId, input.teamId);
    const submission = await getSubmission(team.id);
    await db().delete(teams).where(eq(teams.id, team.id));
    await dropDeck(submission?.pitchDeckPath);
    await audit({
      actorId: user.id,
      hackathonId: h.id,
      action: "delete",
      entity: "team",
      entityId: team.id,
      metadata: { name: team.name },
    });
    revalidateAdmin(h);
    return success(`Tím ${team.name} zrušený.`);
  });
}

// ---------- next edition ----------

/**
 * Next year's edition as a draft: settings, categories, criteria and the agenda are copied, every date moves so
 * the event starts at the chosen time. People, teams, projects, scores and announcements stay with the old one.
 */
export async function duplicateHackathon(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const input = duplicateHackathonSchema.parse(formObject(fd));
    const { user, h } = await organizerContext(input.hackathonId);
    const base = slugify(input.title);
    if (!base) throw new ActionError("Z názvu sa nedá vytvoriť adresa, použi písmená alebo čísla.");
    const taken = new Set((await db().select({ slug: hackathons.slug }).from(hackathons)).map((r) => r.slug));
    const newStart = input.startsAt!;
    const shift = editionShift(h.startsAt, newStart);

    const newId = await db().transaction(async (tx) => {
      const [created] = await tx
        .insert(hackathons)
        .values({
          slug: uniqueSlug(base, taken),
          title: input.title,
          tagline: h.tagline,
          description: h.description,
          rules: h.rules,
          coverUrl: h.coverUrl,
          kind: h.kind,
          hostName: h.hostName,
          hostBio: h.hostBio,
          hostUrl: h.hostUrl,
          hostImageUrl: h.hostImageUrl,
          mainPrize: h.mainPrize,
          mainPrizeNote: h.mainPrizeNote,
          organizerName: h.organizerName,
          organizerSeat: h.organizerSeat,
          organizerIco: h.organizerIco,
          organizerRegister: h.organizerRegister,
          organizerEmail: h.organizerEmail,
          prizeTerms: h.prizeTerms,
          minTeamSize: h.minTeamSize,
          maxTeamSize: h.maxTeamSize,
          requiredItems: h.requiredItems,
          status: "draft",
          createdBy: user.id,
          ...nextEditionDates(h, newStart),
        })
        .returning({ id: hackathons.id });
      const id = created!.id;
      // the same hosts run the next edition
      const hosts = await tx.select().from(hackathonHosts).where(eq(hackathonHosts.hackathonId, h.id));
      if (hosts.length > 0)
        await tx.insert(hackathonHosts).values(hosts.map((x) => ({ hackathonId: id, userId: x.userId })));
      const cats = await tx.select().from(categories).where(eq(categories.hackathonId, h.id));
      if (cats.length > 0)
        await tx.insert(categories).values(
          cats.map((c) => ({
            hackathonId: id,
            name: c.name,
            description: c.description,
            icon: c.icon,
            prize: c.prize,
            sortOrder: c.sortOrder,
          })),
        );
      const crit = await tx.select().from(judgingCriteria).where(eq(judgingCriteria.hackathonId, h.id));
      if (crit.length > 0)
        await tx.insert(judgingCriteria).values(
          crit.map((c) => ({
            hackathonId: id,
            name: c.name,
            description: c.description,
            weight: c.weight,
            maxScore: c.maxScore,
            sortOrder: c.sortOrder,
          })),
        );
      // Agenda times only make sense relative to the old start; without one there is nothing to move them by.
      const items =
        shift === null ? [] : await tx.select().from(scheduleItems).where(eq(scheduleItems.hackathonId, h.id));
      if (items.length > 0)
        await tx.insert(scheduleItems).values(
          items.map((s) => ({
            hackathonId: id,
            title: s.title,
            description: s.description,
            startsAt: shiftDate(s.startsAt, shift)!,
            endsAt: shiftDate(s.endsAt, shift),
          })),
        );
      return id;
    });
    await audit({
      actorId: user.id,
      hackathonId: newId,
      action: "create",
      entity: "hackathon",
      entityId: newId,
      metadata: { copiedFrom: h.id },
    });
    revalidateAdmin(h);
    redirect(`/admin/hackathons/${newId}/settings`);
  });
}

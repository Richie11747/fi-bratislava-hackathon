"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { and, eq, inArray, isNull, ne } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { requireRole } from "@/lib/auth/session";
import { hasRole } from "@/lib/auth/roles";
import { audit } from "@/lib/audit";
import { FI_APPROVED } from "@/lib/brand";
import { isDemoMode } from "@/lib/env";
import { getRankingPreview } from "@/lib/db/queries/judging";
import { slugify } from "@/lib/hackathon/rules";
import { rankWithinGroups } from "@/lib/hackathon/scoring";
import { checkbox, formObject, uuid } from "@/lib/validations/common";
import {
  announcementSchema,
  categorySchema,
  createHackathonSchema,
  deleteChildSchema,
  hackathonStatusSchema,
  scheduleItemSchema,
  updateHackathonSchema,
} from "@/lib/validations/hackathon";
import { assignJudgeSchema, criterionSchema } from "@/lib/validations/judging";
import { mentorSlotSchema } from "@/lib/validations/mentoring";
import { absoluteUrl, adminContext, requireNotCompeting, revalidateAdmin } from "./context";
import { enforceLimit } from "./limits";
import { emails, sendEmail, sendEmailBatch } from "@/lib/email";
import { listParticipants } from "@/lib/db/queries/admin";
import { ActionError, runAction, success, type ActionState } from "./result";
import { summarizeProject, SummaryUnavailableError } from "@/lib/ai/project-summary";
import { loadSummaryInputs } from "@/lib/ai/submission-summary";
import { applyRetention } from "@/lib/retention";
import { statusChangeNeedsOrganizer } from "@/lib/hackathon/host";
import { listHosts } from "@/lib/db/queries/hosting";
import { missingHackathonFacts } from "@/lib/legal";
import { announcementPayload, postToDiscord } from "@/lib/discord";

const {
  hackathons,
  categories,
  scheduleItems,
  announcements,
  submissions,
  judgingCriteria,
  judgeAssignments,
  profiles,
  results,
  registrations,
  mentorSlots,
  scores,
  teams,
} = schema;

const revalidateAll = revalidateAdmin;

export async function createHackathon(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const user = await requireRole("organizer");
    const input = createHackathonSchema.parse(formObject(fd));
    const slug = input.slug ?? slugify(input.title);
    if (!slug) throw new ActionError("Nepodarilo sa vytvoriť URL adresu, zadaj ju ručne.");
    const [h] = await db()
      .insert(hackathons)
      .values({ title: input.title, slug, createdBy: user.id })
      .returning({ id: hackathons.id });
    await audit({ actorId: user.id, hackathonId: h.id, action: "create", entity: "hackathon", entityId: h.id });
    revalidatePath("/admin");
    redirect(`/admin/hackathons/${h.id}`);
  });
}

export async function updateHackathon(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const input = updateHackathonSchema.parse({ ...formObject(fd), requiredItems: fd.getAll("requiredItems") });
    const { user, h } = await adminContext(input.hackathonId);
    const { hackathonId, ...values } = input;
    if (h.status !== "draft") {
      const missing = missingHackathonFacts({ ...h, ...values });
      if (missing.length > 0) throw new ActionError(`Zverejnený hackathon musí mať: ${missing.join(", ")}.`);
    }
    if (h.status === "finished" && !values.endsAt) throw new ActionError("Ukončený hackathon musí mať dátum konca.");
    await db().update(hackathons).set(values).where(eq(hackathons.id, hackathonId));
    await audit({ actorId: user.id, hackathonId: h.id, action: "update", entity: "hackathon", entityId: h.id });
    revalidateAll(h);
    return success("Uložené.");
  });
}

/**
 * The phase (draft → registration → live → judging → finished). Leaving "live" closes every submission.
 * A host moves their hackathon through the public phases; publishing it (or hiding it again) is up to an organizer.
 */
export async function setHackathonStatus(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const input = hackathonStatusSchema.parse(formObject(fd));
    const { user, h, organizer } = await adminContext(input.hackathonId);
    if (!organizer && statusChangeNeedsOrganizer(h.status, input.status))
      throw new ActionError("Zverejnenie hackathonu schvaľuje organizátor. Pošli ho na schválenie.");
    // personal data is deleted a set time after the end, so there has to be one
    if (input.status === "finished" && !h.endsAt) throw new ActionError("Najprv doplň v Nastavení koniec hackathonu.");
    const publishing = h.status === "draft" && input.status !== "draft";
    if (publishing) {
      if (!FI_APPROVED && !isDemoMode())
        throw new ActionError(
          "Founder Institute ešte nepotvrdil názov a cenu. Potom zmeň FI_APPROVED v src/lib/brand.ts.",
        );
      const missing = missingHackathonFacts(h);
      if (missing.length > 0) throw new ActionError(`Pred zverejnením doplň v Nastavení: ${missing.join(", ")}.`);
    }
    await db()
      .update(hackathons)
      .set({ status: input.status, reviewRequestedAt: input.status === "draft" ? h.reviewRequestedAt : null })
      .where(eq(hackathons.id, h.id));
    if (h.status === "live" && (input.status === "judging" || input.status === "finished")) {
      await db().update(submissions).set({ locked: true }).where(eq(submissions.hackathonId, h.id));
    }
    await audit({
      actorId: user.id,
      hackathonId: h.id,
      action: "update",
      entity: "hackathon",
      entityId: h.id,
      metadata: { statusFrom: h.status, statusTo: input.status },
    });
    if (publishing && h.kind === "hosted")
      after(async () => {
        const url = absoluteUrl(`/hackathons/${h.slug}`);
        const hosts = await listHosts(h.id);
        await sendEmailBatch(hosts.map((x) => ({ to: x.email, ...emails.hostPublished({ title: h.title, url }) })));
      });
    revalidateAll(h);
    return success("Stav zmenený.");
  });
}

export async function addCategory(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const input = categorySchema.parse(formObject(fd));
    const { user, h } = await adminContext(input.hackathonId);
    const count = await db().$count(categories, eq(categories.hackathonId, h.id));
    const [c] = await db()
      .insert(categories)
      .values({ ...input, sortOrder: count })
      .returning({ id: categories.id });
    await audit({ actorId: user.id, hackathonId: h.id, action: "create", entity: "category", entityId: c.id });
    revalidateAll(h);
    return success("Kategória pridaná.");
  });
}

export async function deleteCategory(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const input = deleteChildSchema.parse(formObject(fd));
    const { user, h } = await adminContext(input.hackathonId);
    await db()
      .delete(categories)
      .where(and(eq(categories.id, input.id), eq(categories.hackathonId, h.id)));
    await audit({ actorId: user.id, hackathonId: h.id, action: "delete", entity: "category", entityId: input.id });
    revalidateAll(h);
    return success("Kategória odstránená.");
  });
}

export async function addScheduleItem(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const input = scheduleItemSchema.parse(formObject(fd));
    const { user, h } = await adminContext(input.hackathonId);
    if (!input.startsAt) throw new ActionError("Zadaj začiatok.");
    const [s] = await db()
      .insert(scheduleItems)
      .values({ ...input, startsAt: input.startsAt })
      .returning({ id: scheduleItems.id });
    await audit({ actorId: user.id, hackathonId: h.id, action: "create", entity: "schedule_item", entityId: s.id });
    revalidateAll(h);
    return success("Bod agendy pridaný.");
  });
}

/** A mentor slot teams can book in the lobby. The mentor needs an account (signed in once), like judges. */
export async function addMentorSlot(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const input = mentorSlotSchema.parse(formObject(fd));
    const { user, h, organizer } = await adminContext(input.hackathonId);
    if (!organizer) await enforceLimit("judgeLookup", user.id);
    const [mentor] = await db()
      .select({ id: profiles.id, role: profiles.role })
      .from(profiles)
      .where(eq(profiles.email, input.email))
      .limit(1);
    if (!mentor) throw new ActionError("Účet s týmto e-mailom neexistuje. Mentor sa musí najprv raz prihlásiť.");
    await requireNotCompeting(h.id, mentor.id, "Tento človek v hackathone súťaží, nemôže byť mentorom.");
    const [slot] = await db().transaction(async (tx) => {
      if (!hasRole(mentor.role, "mentor"))
        await tx.update(profiles).set({ role: "mentor" }).where(eq(profiles.id, mentor.id));
      return tx
        .insert(mentorSlots)
        .values({
          hackathonId: h.id,
          mentorId: mentor.id,
          startsAt: input.startsAt!,
          endsAt: input.endsAt!,
          meetingUrl: input.meetingUrl,
        })
        .returning({ id: mentorSlots.id });
    });
    await audit({ actorId: user.id, hackathonId: h.id, action: "create", entity: "mentor_slot", entityId: slot.id });
    revalidateAll(h);
    return success("Termín mentoringu pridaný.");
  });
}

export async function deleteMentorSlot(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const input = deleteChildSchema.parse(formObject(fd));
    const { user, h } = await adminContext(input.hackathonId);
    await db()
      .delete(mentorSlots)
      .where(and(eq(mentorSlots.id, input.id), eq(mentorSlots.hackathonId, h.id)));
    await audit({ actorId: user.id, hackathonId: h.id, action: "delete", entity: "mentor_slot", entityId: input.id });
    revalidateAll(h);
    return success("Termín odstránený.");
  });
}

export async function deleteScheduleItem(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const input = deleteChildSchema.parse(formObject(fd));
    const { user, h } = await adminContext(input.hackathonId);
    await db()
      .delete(scheduleItems)
      .where(and(eq(scheduleItems.id, input.id), eq(scheduleItems.hackathonId, h.id)));
    await audit({ actorId: user.id, hackathonId: h.id, action: "delete", entity: "schedule_item", entityId: input.id });
    revalidateAll(h);
    return success("Bod agendy odstránený.");
  });
}

export async function postAnnouncement(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const input = announcementSchema.parse(formObject(fd));
    const { user, h } = await adminContext(input.hackathonId);
    // The insert is broadcast to open hackathon pages via Supabase Realtime.
    const [a] = await db()
      .insert(announcements)
      .values({ hackathonId: h.id, authorId: user.id, body: input.body, pinned: input.pinned })
      .returning({ id: announcements.id });
    await audit({ actorId: user.id, hackathonId: h.id, action: "create", entity: "announcement", entityId: a.id });
    revalidateAll(h);
    // the webhook leads to our own Discord: announcements of hosted hackathons don't belong there
    if (h.status !== "draft" && h.kind === "main")
      after(() =>
        postToDiscord(
          announcementPayload({
            hackathonTitle: h.title,
            body: input.body,
            pinned: input.pinned,
            url: absoluteUrl(`/hackathons/${h.slug}/lobby`),
          }),
        ),
      );
    return success("Oznam zverejnený.");
  });
}

export async function deleteAnnouncement(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const input = deleteChildSchema.parse(formObject(fd));
    const { user, h } = await adminContext(input.hackathonId);
    await db()
      .delete(announcements)
      .where(and(eq(announcements.id, input.id), eq(announcements.hackathonId, h.id)));
    await audit({ actorId: user.id, hackathonId: h.id, action: "delete", entity: "announcement", entityId: input.id });
    revalidateAll(h);
    return success("Oznam odstránený.");
  });
}

// ---------- judging: criteria, judges, results ----------

export async function addCriterion(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const input = criterionSchema.parse(formObject(fd));
    const { user, h } = await adminContext(input.hackathonId);
    const count = await db().$count(judgingCriteria, eq(judgingCriteria.hackathonId, h.id));
    const [c] = await db()
      .insert(judgingCriteria)
      .values({ ...input, sortOrder: count })
      .returning({ id: judgingCriteria.id });
    await audit({ actorId: user.id, hackathonId: h.id, action: "create", entity: "criterion", entityId: c.id });
    revalidateAll(h);
    return success("Kritérium pridané.");
  });
}

export async function deleteCriterion(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const input = deleteChildSchema.parse(formObject(fd));
    const { user, h } = await adminContext(input.hackathonId);
    // its scores would go with it (foreign key), so scored criteria stay
    const scored = await db().$count(scores, eq(scores.criterionId, input.id));
    if (scored > 0) throw new ActionError("Porota už podľa tohto kritéria hodnotila, preto sa nedá zmazať.");
    await db()
      .delete(judgingCriteria)
      .where(and(eq(judgingCriteria.id, input.id), eq(judgingCriteria.hackathonId, h.id)));
    await audit({ actorId: user.id, hackathonId: h.id, action: "delete", entity: "criterion", entityId: input.id });
    revalidateAll(h);
    return success("Kritérium odstránené.");
  });
}

/** Assigns an existing account as a judge. Participants and mentors are promoted to the judge role. */
export async function assignJudge(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const input = assignJudgeSchema.parse(formObject(fd));
    const { user, h, organizer } = await adminContext(input.hackathonId);
    // the answer tells whether an account exists: a host must not be able to try out a list of e-mails
    if (!organizer) await enforceLimit("judgeLookup", user.id);
    const [profile] = await db()
      .select({ id: profiles.id, role: profiles.role })
      .from(profiles)
      .where(eq(profiles.email, input.email))
      .limit(1);
    if (!profile) throw new ActionError("Účet s týmto e-mailom neexistuje. Porotca sa musí najprv raz prihlásiť.");
    await requireNotCompeting(h.id, profile.id, "Tento človek v hackathone súťaží, nemôže byť v porote.");
    if (input.categoryId) {
      const [cat] = await db()
        .select({ id: categories.id })
        .from(categories)
        .where(and(eq(categories.id, input.categoryId), eq(categories.hackathonId, h.id)))
        .limit(1);
      if (!cat) throw new ActionError("Kategória nepatrí k tomuto hackathonu.");
    }
    await db().transaction(async (tx) => {
      if (!hasRole(profile.role, "judge"))
        await tx.update(profiles).set({ role: "judge" }).where(eq(profiles.id, profile.id));
      await tx
        .insert(judgeAssignments)
        .values({ hackathonId: h.id, judgeId: profile.id, categoryId: input.categoryId })
        .onConflictDoNothing();
    });
    await audit({ actorId: user.id, hackathonId: h.id, action: "assign", entity: "judge", entityId: profile.id });
    after(() =>
      sendEmail({
        to: input.email,
        ...emails.judgeAssigned({ hackathonTitle: h.title, url: absoluteUrl(`/judge/${h.slug}`) }),
      }),
    );
    revalidateAll(h);
    return success("Porotca priradený.");
  });
}

export async function removeJudge(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const input = deleteChildSchema.parse(formObject(fd));
    const { user, h } = await adminContext(input.hackathonId);
    if (h.status === "finished") throw new ActionError("Hackathon sa skončil, porota sa už nemení.");
    const removedScores = await db().transaction(async (tx) => {
      const [gone] = await tx
        .delete(judgeAssignments)
        .where(and(eq(judgeAssignments.id, input.id), eq(judgeAssignments.hackathonId, h.id)))
        .returning({ judgeId: judgeAssignments.judgeId });
      if (!gone) throw new ActionError("Porotca už nie je priradený.");
      const left = await tx
        .select({ categoryId: judgeAssignments.categoryId })
        .from(judgeAssignments)
        .where(and(eq(judgeAssignments.hackathonId, h.id), eq(judgeAssignments.judgeId, gone.judgeId)));
      // the scores go too, except for projects another assignment of the same judge still covers
      const subs = await tx
        .select({ id: submissions.id, categoryId: teams.categoryId })
        .from(submissions)
        .innerJoin(teams, eq(teams.id, submissions.teamId))
        .where(eq(submissions.hackathonId, h.id));
      const uncovered = subs
        .filter((s) => !left.some((a) => a.categoryId === null || a.categoryId === s.categoryId))
        .map((s) => s.id);
      if (uncovered.length === 0) return 0;
      const rows = await tx
        .delete(scores)
        .where(and(eq(scores.judgeId, gone.judgeId), inArray(scores.submissionId, uncovered)))
        .returning({ id: scores.id });
      return rows.length;
    });
    await audit({
      actorId: user.id,
      hackathonId: h.id,
      action: "unassign",
      entity: "judge",
      entityId: input.id,
      metadata: { removedScores },
    });
    revalidateAll(h);
    return success(removedScores > 0 ? "Porotca odobratý aj so svojimi bodmi." : "Porotca odobratý.");
  });
}

/**
 * Freezes the current ranking into `results` and makes it public. Rank 1 carries the main prize.
 * Re-publishing replaces the previous ranking. A hackathon still in "judging" moves to "finished".
 */
export async function publishResults(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const input = z.object({ hackathonId: uuid }).parse(formObject(fd));
    const { user, h } = await adminContext(input.hackathonId);
    if (h.status !== "judging" && h.status !== "finished")
      throw new ActionError("Výsledky sa dajú zverejniť až vo fáze „Hodnotí sa“ alebo po skončení.");
    const { rows } = await getRankingPreview(h.id);
    if (rows.length === 0) throw new ActionError("Nie je čo zverejniť: žiadny odovzdaný projekt.");
    if (rows.every((r) => r.judgeCount === 0))
      throw new ActionError("Porota ešte nič neohodnotila, výsledky sa zatiaľ nedajú zverejniť.");
    const now = new Date();
    // Each category also gets its own ranking (results.category_id set); its winner carries the category prize.
    // Only scored projects compete there: an unscored project alone in its category must not "win" it.
    const scoredRows = rows.filter((r) => r.judgeCount > 0);
    const byCategory = [...rankWithinGroups(scoredRows, (r) => r.categoryId).entries()].flatMap(
      ([categoryId, ranked]) =>
        ranked.map((r) => ({
          hackathonId: h.id,
          categoryId,
          submissionId: r.submissionId,
          rank: r.rank,
          prizeLabel: r.rank === 1 ? r.categoryPrize : null,
          publishedAt: now,
        })),
    );
    await db().transaction(async (tx) => {
      await tx.delete(results).where(eq(results.hackathonId, h.id));
      await tx.insert(results).values([
        ...rows.map((r) => ({
          hackathonId: h.id,
          submissionId: r.submissionId,
          rank: r.rank,
          prizeLabel: r.rank === 1 && r.judgeCount > 0 ? h.mainPrize : null,
          publishedAt: now,
        })),
        ...byCategory,
      ]);
      if (h.status === "judging")
        // the end date starts the clock for deleting personal data (lib/hackathon/retention.ts)
        await tx
          .update(hackathons)
          .set({ status: "finished", endsAt: h.endsAt ?? now })
          .where(eq(hackathons.id, h.id));
    });
    await audit({
      actorId: user.id,
      hackathonId: h.id,
      action: "publish",
      entity: "results",
      metadata: { count: rows.length },
    });
    // Notify every approved participant after the response; teams with a ranked project get their feedback link.
    after(async () => {
      const rankedTeams = new Set(rows.map((r) => r.teamName));
      const people = (await listParticipants(h.id)).filter((p) => p.status === "approved");
      await sendEmailBatch(
        people.map((p) => ({
          to: p.email,
          ...emails.resultsPublished({
            hackathonTitle: h.title,
            url: absoluteUrl(`/hackathons/${h.slug}/results`),
            feedbackUrl: p.teamName && rankedTeams.has(p.teamName) ? absoluteUrl(`/hackathons/${h.slug}/submit`) : null,
          }),
        })),
      );
    });
    revalidateAll(h);
    return success("Výsledky sú zverejnené.");
  });
}

export async function unpublishResults(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const input = z.object({ hackathonId: uuid }).parse(formObject(fd));
    const { user, h } = await adminContext(input.hackathonId);
    await db().delete(results).where(eq(results.hackathonId, h.id));
    await audit({ actorId: user.id, hackathonId: h.id, action: "unpublish", entity: "results" });
    revalidateAll(h);
    return success("Výsledky sú skryté.");
  });
}

const registrationStatusSchema = z.object({
  hackathonId: uuid,
  id: uuid,
  status: z.enum(["approved", "rejected"]),
});

/** Rejecting a registration blocks the person from team and submission pages of this hackathon. */
export async function setRegistrationStatus(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const input = registrationStatusSchema.parse(formObject(fd));
    const { user, h } = await adminContext(input.hackathonId);
    const updated = await db()
      .update(registrations)
      .set({ status: input.status })
      .where(
        and(
          eq(registrations.id, input.id),
          eq(registrations.hackathonId, h.id),
          ne(registrations.status, "withdrawn"), // who left on their own has to sign up (and agree) again
        ),
      )
      .returning({ id: registrations.id });
    if (updated.length === 0) throw new ActionError("Registrácia neexistuje alebo sa človek sám odhlásil.");
    await audit({
      actorId: user.id,
      hackathonId: h.id,
      action: input.status === "rejected" ? "reject" : "approve",
      entity: "registration",
      entityId: input.id,
    });
    revalidateAll(h);
    return success(input.status === "rejected" ? "Registrácia zamietnutá." : "Registrácia obnovená.");
  });
}

const lockSchema = z.object({ hackathonId: uuid, locked: checkbox });

export async function setSubmissionsLocked(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const input = lockSchema.parse(formObject(fd));
    const { user, h } = await adminContext(input.hackathonId);
    await db().update(submissions).set({ locked: input.locked }).where(eq(submissions.hackathonId, h.id));
    await audit({
      actorId: user.id,
      hackathonId: h.id,
      action: input.locked ? "lock" : "unlock",
      entity: "submissions",
    });
    revalidateAll(h);
    return success(input.locked ? "Odovzdania sú uzamknuté." : "Odovzdania sú odomknuté.");
  });
}

const aiSummarySchema = z.object({ hackathonId: uuid, mode: z.enum(["missing", "all"]).default("missing") });

/**
 * Writes an AI overview for every submitted project (or only those without one).
 * Runs a few requests at a time; one failing project doesn't stop the rest.
 */
export async function generateAiSummaries(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const input = aiSummarySchema.parse(formObject(fd));
    const { user, h, organizer } = await adminContext(input.hackathonId);
    if (!organizer) await enforceLimit("aiSummaries", user.id);

    const rows = await loadSummaryInputs(
      and(eq(submissions.hackathonId, h.id), input.mode === "missing" ? isNull(submissions.aiSummary) : undefined),
    );
    if (rows.length === 0)
      return success(
        input.mode === "missing" ? "Všetky odovzdané projekty už zhrnutie majú." : "Zatiaľ žiadne odovzdané projekty.",
      );

    let done = 0;
    let failed = 0;
    let unavailable: string | null = null;
    const queue = [...rows];
    async function worker() {
      for (let row = queue.shift(); row && !unavailable; row = queue.shift()) {
        try {
          const { text } = await summarizeProject(row);
          await db()
            .update(submissions)
            .set({ aiSummary: text, aiSummaryAt: new Date() })
            .where(eq(submissions.id, row.id));
          done++;
        } catch (err) {
          if (err instanceof SummaryUnavailableError && /ANTHROPIC_API_KEY/.test(err.message))
            unavailable = err.message;
          else {
            failed++;
            console.error("[ai-summary]", row.id, err);
          }
        }
      }
    }
    await Promise.all(Array.from({ length: Math.min(3, rows.length) }, worker));
    if (unavailable) throw new ActionError(unavailable);

    await audit({
      actorId: user.id,
      hackathonId: h.id,
      action: "ai_summary",
      entity: "submissions",
      metadata: { done, failed },
    });
    revalidateAll(h);
    revalidatePath("/judge", "layout");
    if (failed > 0) return { ok: done > 0, message: `Hotovo ${done}, nepodarilo sa ${failed}. Skús to znova neskôr.` };
    return success(`Vygenerované zhrnutia: ${done}.`);
  });
}

// ---------- data retention ----------

/** Deletes registrations and teams past their retention period (privacy policy), across all hackathons. */
export async function runRetention(): Promise<ActionState> {
  return runAction(async () => {
    const user = await requireRole("organizer");
    const done = await applyRetention();
    const regs = done.items.reduce((n, i) => n + i.registrations, 0);
    const tms = done.items.reduce((n, i) => n + i.teams, 0);
    await audit({
      actorId: user.id,
      action: "retention.run",
      entity: "hackathon",
      metadata: {
        registrations: regs,
        teams: tms,
        auditEntries: done.auditEntries,
        applications: done.applications,
        hackathons: done.items.length,
      },
    });
    revalidatePath("/admin", "layout");
    if (regs + tms + done.auditEntries + done.applications === 0) return success("Nebolo čo mazať.");
    return success(
      `Zmazané: registrácie ${regs}, tímy ${tms}, staré záznamy zásahov ${done.auditEntries}, žiadosti hostiteľov ${done.applications}.`,
    );
  });
}

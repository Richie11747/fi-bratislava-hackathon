"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { eq } from "drizzle-orm";
import { refreshSubmissionSummary } from "@/lib/ai/submission-summary";
import { db, schema } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { getMembership, getSubmission, listTeamMembers } from "@/lib/db/queries/teams";
import { emails, sendEmailBatch } from "@/lib/email";
import { canEditSubmission, submissionBlocker } from "@/lib/hackathon/rules";
import { missingItems, submissionChecklist, submissionValues } from "@/lib/hackathon/submission-checklist";
import { acceptUploadedDeck, createDeckUpload, removeOldDecks, saveDeckFile } from "@/lib/storage";
import { formObject, uuid } from "@/lib/validations/common";
import { submissionSchema } from "@/lib/validations/team";
import { absoluteUrl, loadTeamContext, requireApprovedRegistration } from "./context";
import { enforceLimit } from "./limits";
import { ActionError, runAction, success, type ActionState } from "./result";
import { formatDateTime, TZ_LABEL } from "@/lib/time";

const { submissions, teamMembers, categories } = schema;

/** The caller's team and project, when they may change it now. */
async function editableSubmission(teamId: string) {
  const user = await requireUser();
  const { team, h } = await loadTeamContext(teamId, user.id);
  const membership = await getMembership(h.id, user.id);
  if (membership?.teamId !== team.id) throw new ActionError("Nie si členom tohto tímu.");
  await requireApprovedRegistration(h.id, user.id);
  const existing = await getSubmission(team.id);
  if (!canEditSubmission(h, existing?.locked ?? false)) throw new ActionError("Odovzdávanie je zatvorené.");
  return { user, team, h, existing };
}

export type DeckUpload = { bucket: string; path: string; token: string };

/** Step one of a pitch deck upload: a one-time link the browser sends the PDF to (see lib/storage.ts). */
export async function prepareDeckUpload(teamId: string): Promise<ActionState & { upload?: DeckUpload }> {
  let upload: DeckUpload | undefined;
  const state = await runAction(async () => {
    const { user, team, h } = await editableSubmission(uuid.parse(teamId));
    await enforceLimit("deckUpload", user.id);
    upload = await createDeckUpload(h.id, team.id);
    return success();
  });
  return { ...state, upload };
}

export async function saveSubmission(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const input = submissionSchema.parse(formObject(fd));
    const { team, h, existing } = await editableSubmission(input.teamId);

    // a file in demo mode, otherwise the path of what the browser already uploaded
    const deck = fd.get("pitchDeck");
    const hasNewDeck = deck instanceof File ? deck.size > 0 : Boolean(deck) && deck !== existing?.pitchDeckPath;

    if (input.intent === "submit") {
      const [count, categoryCount] = await Promise.all([
        db().$count(teamMembers, eq(teamMembers.teamId, team.id)),
        db().$count(categories, eq(categories.hackathonId, h.id)),
      ]);
      const blocker = submissionBlocker({
        memberCount: count,
        minTeamSize: h.minTeamSize,
        hackathonHasCategories: categoryCount > 0,
        teamHasCategory: !!team.categoryId,
      });
      if (blocker) throw new ActionError(blocker);
      const values = submissionValues({ ...input, pitchDeckPath: existing?.pitchDeckPath });
      const missing = missingItems(
        submissionChecklist(h.requiredItems, { ...values, pitchDeck: values.pitchDeck || hasNewDeck }),
      );
      if (missing.length > 0) {
        return {
          ok: false,
          message: `Do odovzdania chýba: ${missing.map((i) => i.label).join(", ")}.`,
          errors: Object.fromEntries(missing.map((i) => [i.key, "Toto treba na odovzdanie doplniť."])),
        };
      }
      if (!input.confirmRules) {
        return {
          ok: false,
          message: "Skontroluj zvýraznené polia.",
          errors: { confirmRules: "Pred odoslaním potvrď pravidlá." },
        };
      }
    }

    let pitchDeckPath = existing?.pitchDeckPath ?? null;
    if (deck && hasNewDeck)
      pitchDeckPath =
        deck instanceof File ? await saveDeckFile(h.id, team.id, deck) : await acceptUploadedDeck(h.id, team.id, deck);

    const submittedAt =
      input.intent === "submit" ? new Date() : input.intent === "unsubmit" ? null : (existing?.submittedAt ?? null);

    const values = {
      title: input.title,
      summary: input.summary,
      description: input.description,
      repoUrl: input.repoUrl,
      demoUrl: input.demoUrl,
      videoUrl: input.videoUrl,
      techStack: input.techStack,
      pitchDeckPath,
      submittedAt,
    };
    const [saved] = await db()
      .insert(submissions)
      .values({ teamId: team.id, hackathonId: h.id, ...values })
      .onConflictDoUpdate({
        target: submissions.teamId,
        // a withdrawn project loses its summary; a new one is written on the next submit
        set: submittedAt ? values : { ...values, aiSummary: null, aiSummaryAt: null },
        setWhere: eq(submissions.locked, false), // locked by the organizer while this was being saved
      })
      .returning({ id: submissions.id });
    if (!saved) throw new ActionError("Odovzdávanie je zatvorené.");

    if (hasNewDeck && pitchDeckPath) {
      const current = pitchDeckPath;
      after(() => removeOldDecks(current, existing?.pitchDeckPath ?? null));
    }

    // Judges and the gallery get a fresh overview whenever a submitted project is submitted or edited.
    if (submittedAt) after(() => refreshSubmissionSummary(saved.id));

    if (input.intent === "submit" && !existing?.submittedAt) {
      // First submission only (re-saving an already submitted project does not spam the team).
      after(async () => {
        const members = await listTeamMembers(team.id);
        const mail = emails.submitted({
          teamName: team.name,
          projectTitle: input.title,
          hackathonTitle: h.title,
          receivedAt: `${formatDateTime(submittedAt)}, ${TZ_LABEL}`,
          url: absoluteUrl(`/hackathons/${h.slug}/submit`),
        });
        await sendEmailBatch(members.map((m) => ({ to: m.email, ...mail })));
      });
    }

    revalidatePath(`/hackathons/${h.slug}/submit`);
    revalidatePath("/dashboard");
    const messages = {
      save: "Koncept uložený.",
      submit: "Projekt odovzdaný! Do deadlinu ho môžeš ešte upravovať.",
      unsubmit: "Odovzdanie stiahnuté, projekt je znova koncept.",
    } as const;
    return success(messages[input.intent]);
  });
}

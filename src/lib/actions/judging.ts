"use server";

import { revalidatePath } from "next/cache";
import { and, eq, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { audit } from "@/lib/audit";
import { requireUser, type SessionUser } from "@/lib/auth/session";
import { getHackathonById } from "@/lib/db/queries/hackathons";
import { getJudgeAccess, getSubmissionForJudging, hasJudgeConflict } from "@/lib/db/queries/judging";
import { listCriteria } from "@/lib/db/queries/results";
import { formObject, uuid } from "@/lib/validations/common";
import { parseScoreForm } from "@/lib/validations/judging";
import { ActionError, runAction, success, type ActionState } from "./result";

const { scores, judgeConflicts } = schema;

/** The project, its hackathon and the proof that this user may judge it; otherwise throws. */
async function loadForJudging(submissionId: string, user: SessionUser) {
  const row = await getSubmissionForJudging(submissionId);
  if (!row || !row.submission.submittedAt) throw new ActionError("Projekt neexistuje alebo nebol odovzdaný.");
  const h = await getHackathonById(row.submission.hackathonId);
  if (!h) throw new ActionError("Hackathon neexistuje.");
  if (h.status !== "judging") throw new ActionError("Hodnotenie je otvorené iba vo fáze „Hodnotí sa“.");

  const access = await getJudgeAccess(h.id, user);
  if (!access.allowed) throw new ActionError("Na hodnotenie tohto hackathonu nemáš oprávnenie.");
  if (access.categoryIds && (!row.categoryId || !access.categoryIds.includes(row.categoryId)))
    throw new ActionError("Tento projekt nie je v tvojej kategórii.");
  return h;
}

/**
 * A judge declares (or takes back) that they are close to the team: family, shared company, investment.
 * Their scores for the project are removed and they can't score it any more.
 */
export async function setJudgeConflict(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const user = await requireUser();
    const form = formObject(fd);
    const submissionId = uuid.parse(form.submissionId);
    const declared = form.conflict === "1";
    const h = await loadForJudging(submissionId, user);

    await db().transaction(async (tx) => {
      if (declared) {
        await tx.insert(judgeConflicts).values({ submissionId, judgeId: user.id }).onConflictDoNothing();
        await tx.delete(scores).where(and(eq(scores.submissionId, submissionId), eq(scores.judgeId, user.id)));
      } else {
        await tx
          .delete(judgeConflicts)
          .where(and(eq(judgeConflicts.submissionId, submissionId), eq(judgeConflicts.judgeId, user.id)));
      }
    });
    await audit({
      actorId: user.id,
      hackathonId: h.id,
      action: declared ? "declare" : "withdraw",
      entity: "judge_conflict",
      entityId: submissionId,
    });
    revalidatePath(`/judge/${h.slug}`, "layout");
    revalidatePath("/admin", "layout");
    return success(
      declared ? "Konflikt záujmov zapísaný, projekt nehodnotíš." : "Konflikt zrušený, projekt môžeš hodnotiť.",
    );
  });
}

/** A judge saves (or updates) their scores for one submitted project. Only while the hackathon is "judging". */
export async function saveScores(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const user = await requireUser();
    const form = formObject(fd);
    const submissionId = uuid.parse(form.submissionId);

    const h = await loadForJudging(submissionId, user);
    if (await hasJudgeConflict(submissionId, user.id))
      throw new ActionError("Pri tomto projekte máš zapísaný konflikt záujmov, nehodnotíš ho.");

    const criteria = await listCriteria(h.id);
    if (criteria.length === 0) throw new ActionError("Organizátor ešte nenastavil kritériá.");
    const { values, errors } = parseScoreForm(form, criteria);
    if (Object.keys(errors).length > 0) return { ok: false, message: "Ohodnoť všetky kritériá.", errors };

    await db()
      .insert(scores)
      .values(values.map((v) => ({ ...v, submissionId, judgeId: user.id })))
      .onConflictDoUpdate({
        target: [scores.submissionId, scores.judgeId, scores.criterionId],
        set: { value: sql`excluded.value`, comment: sql`excluded.comment`, updatedAt: new Date() },
      });

    revalidatePath(`/judge/${h.slug}`, "layout");
    revalidatePath("/admin", "layout");
    return success("Hodnotenie uložené.");
  });
}

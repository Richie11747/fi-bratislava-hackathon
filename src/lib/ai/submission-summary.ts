import "server-only";
import { and, eq, isNotNull, type SQL } from "drizzle-orm";
import { createDbRateLimiter } from "@/lib/auth/db-rate-limit";
import { db, schema } from "@/lib/db";
import { aiSummariesAvailable, summarizeProject } from "./project-summary";
import { summaryInputKey } from "./summary-prompt";

const { submissions, teams, categories } = schema;

const perProject = createDbRateLimiter("ai-summary", { limit: 10, windowMs: 60 * 60_000 });

/** Submitted projects with everything the summary prompt needs. */
export function loadSummaryInputs(where: SQL | undefined) {
  return db()
    .select({
      id: submissions.id,
      title: submissions.title,
      summary: submissions.summary,
      description: submissions.description,
      techStack: submissions.techStack,
      repoUrl: submissions.repoUrl,
      demoUrl: submissions.demoUrl,
      teamName: teams.name,
      categoryName: categories.name,
    })
    .from(submissions)
    .innerJoin(teams, eq(teams.id, submissions.teamId))
    .leftJoin(categories, eq(categories.id, teams.categoryId))
    .where(and(isNotNull(submissions.submittedAt), where));
}

/**
 * Writes a fresh AI summary for one submitted project, in the background after a submit or an edit.
 * Does nothing when summaries are off. The result is stored only if the project content did not change
 * while the model was answering, so two quick saves can't leave the summary of the older version.
 * Each run is a paid call, so a team that keeps re-saving runs into a limit: the outdated summary is then removed
 * and an organizer can write the missing ones in the admin.
 * Never throws: a failed summary must not affect the team's submission.
 */
export async function refreshSubmissionSummary(submissionId: string): Promise<void> {
  const { ai, demo } = aiSummariesAvailable();
  if (!ai && !demo) return;
  try {
    const [before] = await loadSummaryInputs(eq(submissions.id, submissionId));
    if (!before) return;
    if (!(await perProject(submissionId)).ok) {
      await db()
        .update(submissions)
        .set({ aiSummary: null, aiSummaryAt: null })
        .where(eq(submissions.id, submissionId));
      return;
    }
    const { text } = await summarizeProject(before);
    const [now] = await loadSummaryInputs(eq(submissions.id, submissionId));
    if (!now || summaryInputKey(now) !== summaryInputKey(before)) return;
    await db()
      .update(submissions)
      .set({ aiSummary: text, aiSummaryAt: new Date() })
      .where(eq(submissions.id, submissionId));
  } catch (err) {
    console.error("[ai-summary] auto", submissionId, err);
  }
}

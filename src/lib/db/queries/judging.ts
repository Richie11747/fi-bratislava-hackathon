import "server-only";
import { and, asc, desc, eq, inArray, isNotNull, ne } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { hasRole } from "@/lib/auth/roles";
import type { SessionUser } from "@/lib/auth/session";
import { rankByTotal, scoreSubmissions } from "@/lib/hackathon/scoring";
import { listCriteria, listScores } from "./results";

const { hackathons, judgeAssignments, submissions, teams, categories, scores, profiles, results, judgeConflicts } =
  schema;

/**
 * Who may judge what. Organizers can judge every submitted project;
 * judges only hackathons they are assigned to (all categories, or the assigned ones).
 * `categoryIds: null` means every category.
 */
type JudgeAccess = { allowed: false } | { allowed: true; categoryIds: string[] | null };

export async function getJudgeAccess(hackathonId: string, user: SessionUser): Promise<JudgeAccess> {
  if (hasRole(user.profile?.role, "organizer")) return { allowed: true, categoryIds: null };
  if (!hasRole(user.profile?.role, "judge")) return { allowed: false };
  const rows = await db()
    .select({ categoryId: judgeAssignments.categoryId })
    .from(judgeAssignments)
    .where(and(eq(judgeAssignments.hackathonId, hackathonId), eq(judgeAssignments.judgeId, user.id)));
  if (rows.length === 0) return { allowed: false };
  if (rows.some((r) => r.categoryId === null)) return { allowed: true, categoryIds: null };
  return { allowed: true, categoryIds: rows.map((r) => r.categoryId!) };
}

/** Hackathons shown on /judge. */
export async function listJudgeHackathons(user: SessionUser) {
  if (hasRole(user.profile?.role, "organizer"))
    return db().select().from(hackathons).where(ne(hackathons.status, "draft")).orderBy(desc(hackathons.startsAt));
  const rows = await db()
    .selectDistinct({ h: hackathons })
    .from(judgeAssignments)
    .innerJoin(hackathons, eq(hackathons.id, judgeAssignments.hackathonId))
    .where(and(eq(judgeAssignments.judgeId, user.id), ne(hackathons.status, "draft")));
  return rows.map((r) => r.h).sort((a, b) => (b.startsAt?.getTime() ?? 0) - (a.startsAt?.getTime() ?? 0));
}

/** Submitted projects a judge can see, with how many criteria this judge has scored on each. */
export async function listSubmissionsForJudging(hackathonId: string, judgeId: string, categoryIds: string[] | null) {
  if (categoryIds && categoryIds.length === 0) return [];
  const conds = [eq(submissions.hackathonId, hackathonId), isNotNull(submissions.submittedAt)];
  if (categoryIds) conds.push(inArray(teams.categoryId, categoryIds));
  const rows = await db()
    .select({
      id: submissions.id,
      title: submissions.title,
      summary: submissions.summary,
      teamName: teams.name,
      categoryName: categories.name,
      categoryIcon: categories.icon,
      submittedAt: submissions.submittedAt,
    })
    .from(submissions)
    .innerJoin(teams, eq(teams.id, submissions.teamId))
    .leftJoin(categories, eq(categories.id, teams.categoryId))
    .where(and(...conds))
    .orderBy(asc(teams.name));
  if (rows.length === 0) return [];

  const conflicts = new Set(
    (
      await db()
        .select({ submissionId: judgeConflicts.submissionId })
        .from(judgeConflicts)
        .where(eq(judgeConflicts.judgeId, judgeId))
    ).map((c) => c.submissionId),
  );
  const mine = await db()
    .select({ submissionId: scores.submissionId })
    .from(scores)
    .where(
      and(
        eq(scores.judgeId, judgeId),
        inArray(
          scores.submissionId,
          rows.map((r) => r.id),
        ),
      ),
    );
  const counts = new Map<string, number>();
  for (const m of mine) counts.set(m.submissionId, (counts.get(m.submissionId) ?? 0) + 1);
  return rows.map((r) => ({ ...r, scoredCriteria: counts.get(r.id) ?? 0, conflict: conflicts.has(r.id) }));
}

export async function getSubmissionForJudging(submissionId: string) {
  const [row] = await db()
    .select({
      submission: submissions,
      teamName: teams.name,
      teamDescription: teams.description,
      categoryId: teams.categoryId,
      categoryName: categories.name,
      categoryIcon: categories.icon,
    })
    .from(submissions)
    .innerJoin(teams, eq(teams.id, submissions.teamId))
    .leftJoin(categories, eq(categories.id, teams.categoryId))
    .where(eq(submissions.id, submissionId))
    .limit(1);
  return row ?? null;
}

export async function hasJudgeConflict(submissionId: string, judgeId: string) {
  const n = await db().$count(
    judgeConflicts,
    and(eq(judgeConflicts.submissionId, submissionId), eq(judgeConflicts.judgeId, judgeId)),
  );
  return n > 0;
}

export function listJudgeScores(submissionId: string, judgeId: string) {
  return db()
    .select({ criterionId: scores.criterionId, value: scores.value, comment: scores.comment })
    .from(scores)
    .where(and(eq(scores.submissionId, submissionId), eq(scores.judgeId, judgeId)));
}

/** Live ranking of every submitted project from all scores so far (admin preview, publish, CSV). */
export async function getRankingPreview(hackathonId: string) {
  const [criteria, subs, scoreRows] = await Promise.all([
    listCriteria(hackathonId),
    db()
      .select({
        submissionId: submissions.id,
        projectTitle: submissions.title,
        teamName: teams.name,
        categoryId: categories.id,
        categoryName: categories.name,
        categoryPrize: categories.prize,
      })
      .from(submissions)
      .innerJoin(teams, eq(teams.id, submissions.teamId))
      .leftJoin(categories, eq(categories.id, teams.categoryId))
      .where(and(eq(submissions.hackathonId, hackathonId), isNotNull(submissions.submittedAt))),
    listScores(hackathonId),
  ]);
  const scored = scoreSubmissions(
    criteria,
    scoreRows,
    subs.map((s) => s.submissionId),
  );
  const rows = rankByTotal(subs.map((s, i) => ({ ...s, ...scored[i] })));
  return { criteria, rows };
}

/** Judges of a hackathon with how many projects each has fully scored. */
export async function listJudgeAssignments(hackathonId: string) {
  const [assignments, criteria, scoreRows, conflictRows] = await Promise.all([
    db()
      .select({
        id: judgeAssignments.id,
        judgeId: judgeAssignments.judgeId,
        fullName: profiles.fullName,
        email: profiles.email,
        categoryName: categories.name,
      })
      .from(judgeAssignments)
      .innerJoin(profiles, eq(profiles.id, judgeAssignments.judgeId))
      .leftJoin(categories, eq(categories.id, judgeAssignments.categoryId))
      .where(eq(judgeAssignments.hackathonId, hackathonId))
      .orderBy(asc(profiles.fullName)),
    listCriteria(hackathonId),
    db()
      .select({ judgeId: scores.judgeId, submissionId: scores.submissionId })
      .from(scores)
      .innerJoin(submissions, eq(submissions.id, scores.submissionId))
      .where(eq(submissions.hackathonId, hackathonId)),
    db()
      .select({ judgeId: judgeConflicts.judgeId, teamName: teams.name })
      .from(judgeConflicts)
      .innerJoin(submissions, eq(submissions.id, judgeConflicts.submissionId))
      .innerJoin(teams, eq(teams.id, submissions.teamId))
      .where(eq(submissions.hackathonId, hackathonId)),
  ]);
  const perPair = new Map<string, number>();
  for (const s of scoreRows) {
    const key = `${s.judgeId}:${s.submissionId}`;
    perPair.set(key, (perPair.get(key) ?? 0) + 1);
  }
  const done = new Map<string, number>();
  for (const [key, n] of perPair) {
    if (criteria.length === 0 || n < criteria.length) continue;
    const judgeId = key.split(":")[0];
    done.set(judgeId, (done.get(judgeId) ?? 0) + 1);
  }
  return assignments.map((a) => ({
    ...a,
    scoredProjects: done.get(a.judgeId) ?? 0,
    conflictTeams: conflictRows.filter((c) => c.judgeId === a.judgeId).map((c) => c.teamName),
  }));
}

export async function areResultsPublished(hackathonId: string) {
  const n = await db().$count(results, and(eq(results.hackathonId, hackathonId), isNotNull(results.publishedAt)));
  return n > 0;
}

import "server-only";
import { and, asc, eq, isNotNull, isNull } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { scoreSubmissions } from "@/lib/hackathon/scoring";

const { teamMembers, profiles, judgingCriteria, results, submissions, teams, categories, scores } = schema;

/** Members of every team in a hackathon, reduced to initials (no names or e-mails leave the server). */
export async function listTeamMemberInitials(hackathonId: string, toInitials: (name: string | null) => string) {
  const rows = await db()
    .select({ teamId: teamMembers.teamId, userId: teamMembers.userId, fullName: profiles.fullName })
    .from(teamMembers)
    .innerJoin(profiles, eq(profiles.id, teamMembers.userId))
    .where(eq(teamMembers.hackathonId, hackathonId))
    .orderBy(asc(teamMembers.joinedAt));
  const byTeam = new Map<string, { userId: string; initials: string }[]>();
  for (const r of rows) {
    const list = byTeam.get(r.teamId) ?? [];
    list.push({ userId: r.userId, initials: toInitials(r.fullName) });
    byTeam.set(r.teamId, list);
  }
  return byTeam;
}

export function listCriteria(hackathonId: string) {
  return db()
    .select()
    .from(judgingCriteria)
    .where(eq(judgingCriteria.hackathonId, hackathonId))
    .orderBy(asc(judgingCriteria.sortOrder), asc(judgingCriteria.name));
}

/** Every score of a hackathon, the input of scoreSubmissions(). Judges' notes stay out. */
export function listScores(hackathonId: string) {
  return db()
    .select({
      submissionId: scores.submissionId,
      judgeId: scores.judgeId,
      criterionId: scores.criterionId,
      value: scores.value,
    })
    .from(scores)
    .innerJoin(submissions, eq(submissions.id, scores.submissionId))
    .where(eq(submissions.hackathonId, hackathonId));
}

type LeaderboardRow = {
  rank: number;
  submissionId: string;
  teamName: string;
  projectTitle: string;
  summary: string | null;
  categoryName: string | null;
  prizeLabel: string | null;
  /** Average score per criterion id, on the criterion's own scale. */
  byCriterion: Record<string, number>;
  /** Weighted total normalized to 0–100. */
  total: number;
};

/**
 * Published overall results (results.category_id is null) with the per-criterion averages behind them.
 * Returns an empty list until organizers publish results.
 */
export async function getLeaderboard(hackathonId: string) {
  const [criteria, ranked] = await Promise.all([
    listCriteria(hackathonId),
    db()
      .select({
        rank: results.rank,
        prizeLabel: results.prizeLabel,
        submissionId: submissions.id,
        projectTitle: submissions.title,
        summary: submissions.summary,
        teamName: teams.name,
        categoryName: categories.name,
      })
      .from(results)
      .innerJoin(submissions, eq(submissions.id, results.submissionId))
      .innerJoin(teams, eq(teams.id, submissions.teamId))
      .leftJoin(categories, eq(categories.id, teams.categoryId))
      .where(and(eq(results.hackathonId, hackathonId), isNull(results.categoryId), isNotNull(results.publishedAt)))
      .orderBy(asc(results.rank)),
  ]);
  if (ranked.length === 0) return { criteria, rows: [] as LeaderboardRow[] };

  const scoreRows = await listScores(hackathonId);

  const scored = new Map(
    scoreSubmissions(
      criteria,
      scoreRows,
      ranked.map((r) => r.submissionId),
    ).map((s) => [s.submissionId, s]),
  );
  const rows: LeaderboardRow[] = ranked.map((r) => {
    const s = scored.get(r.submissionId);
    return { ...r, byCriterion: s?.byCriterion ?? {}, total: s?.total ?? 0 };
  });
  return { criteria, rows };
}

/**
 * Feedback a team sees about its own project once results are published:
 * rank, total, per-criterion averages and the judges' notes (without judge names).
 */
export async function getTeamFeedback(hackathonId: string, submissionId: string) {
  const [placed] = await db()
    .select({ rank: results.rank })
    .from(results)
    .where(
      and(
        eq(results.hackathonId, hackathonId),
        eq(results.submissionId, submissionId),
        isNull(results.categoryId),
        isNotNull(results.publishedAt),
      ),
    )
    .limit(1);
  if (!placed) return null;
  const [criteria, rows, ranked] = await Promise.all([
    listCriteria(hackathonId),
    db()
      .select({
        submissionId: scores.submissionId,
        judgeId: scores.judgeId,
        criterionId: scores.criterionId,
        value: scores.value,
        comment: scores.comment,
      })
      .from(scores)
      .where(eq(scores.submissionId, submissionId)),
    db().$count(
      results,
      and(eq(results.hackathonId, hackathonId), isNull(results.categoryId), isNotNull(results.publishedAt)),
    ),
  ]);
  const [score] = scoreSubmissions(criteria, rows, [submissionId]);
  const comments = criteria.flatMap((c) =>
    rows.filter((r) => r.criterionId === c.id && r.comment).map((r) => ({ criterion: c.name, text: r.comment! })),
  );
  return { rank: placed.rank, of: ranked, total: score.total, criteria, byCriterion: score.byCriterion, comments };
}

/** Published winners of each category (category ranking, rank 1; ties can give a category two winners). */
export function getCategoryWinners(hackathonId: string) {
  return db()
    .select({
      categoryId: categories.id,
      categoryName: categories.name,
      prizeLabel: results.prizeLabel,
      submissionId: submissions.id,
      projectTitle: submissions.title,
      teamName: teams.name,
    })
    .from(results)
    .innerJoin(categories, eq(categories.id, results.categoryId))
    .innerJoin(submissions, eq(submissions.id, results.submissionId))
    .innerJoin(teams, eq(teams.id, submissions.teamId))
    .where(and(eq(results.hackathonId, hackathonId), eq(results.rank, 1), isNotNull(results.publishedAt)))
    .orderBy(asc(categories.sortOrder), asc(categories.name));
}

/**
 * Public project gallery: every submitted project with its links and overall rank.
 * Empty until results are published, so nobody sees the competition's projects mid-event.
 */
export async function listPublicProjects(hackathonId: string) {
  const published = await db().$count(
    results,
    and(eq(results.hackathonId, hackathonId), isNotNull(results.publishedAt)),
  );
  if (published === 0) return null;
  const [projects, ranks] = await Promise.all([
    db()
      .select({
        submissionId: submissions.id,
        title: submissions.title,
        summary: submissions.summary,
        aiSummary: submissions.aiSummary,
        techStack: submissions.techStack,
        repoUrl: submissions.repoUrl,
        demoUrl: submissions.demoUrl,
        videoUrl: submissions.videoUrl,
        teamName: teams.name,
        categoryId: categories.id,
        categoryName: categories.name,
      })
      .from(submissions)
      .innerJoin(teams, eq(teams.id, submissions.teamId))
      .leftJoin(categories, eq(categories.id, teams.categoryId))
      .where(and(eq(submissions.hackathonId, hackathonId), isNotNull(submissions.submittedAt)))
      .orderBy(asc(submissions.title)),
    db()
      .select({ submissionId: results.submissionId, rank: results.rank })
      .from(results)
      .where(and(eq(results.hackathonId, hackathonId), isNull(results.categoryId), isNotNull(results.publishedAt))),
  ]);
  const rankOf = new Map(ranks.map((r) => [r.submissionId, r.rank]));
  return projects
    .map((p) => ({ ...p, rank: rankOf.get(p.submissionId) ?? null }))
    .sort((a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity));
}

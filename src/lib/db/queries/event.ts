import "server-only";
import { and, asc, desc, eq, inArray, isNotNull, ne } from "drizzle-orm";
import { cache } from "react";
import { db, schema } from "@/lib/db";
import { listCriteria, listScores } from "@/lib/db/queries/results";
import { rankByTotal, scoreSubmissions } from "@/lib/hackathon/scoring";

const { hackathons, teams, teamMembers, profiles, submissions, judgeAssignments, categories, registrations } = schema;

/**
 * Public reads for the event hub (/hackathons/[slug]/event). Everything here is safe to show to anonymous visitors:
 * names, skills and aggregated scores only, never e-mails, single judges' scores or judges' notes.
 */

const STATUS_PRIORITY = ["judging", "live", "registration"] as const;

/** Where the short address /event leads: our running main event (judging > live > registration), else the last one. */
export const getCurrentHackathon = cache(async () => {
  const rows = await db()
    .select()
    .from(hackathons)
    .where(and(eq(hackathons.kind, "main"), ne(hackathons.status, "draft")))
    .orderBy(desc(hackathons.startsAt));
  for (const status of STATUS_PRIORITY) {
    const h = rows.find((r) => r.status === status);
    if (h) return h;
  }
  return rows.find((r) => r.status === "finished") ?? null;
});

/** How many judges cover a project: an assignment without a category covers every project. */
function expectedJudges(assignments: { judgeId: string; categoryId: string | null }[], categoryId: string | null) {
  const judges = new Set<string>();
  for (const a of assignments) if (a.categoryId === null || a.categoryId === categoryId) judges.add(a.judgeId);
  return judges.size;
}

function assignmentsOf(hackathonId: string) {
  return db()
    .select({ judgeId: judgeAssignments.judgeId, categoryId: judgeAssignments.categoryId })
    .from(judgeAssignments)
    .where(eq(judgeAssignments.hackathonId, hackathonId));
}

export async function getEventStats(hackathonId: string) {
  const [registered, teamCount, subs, assignments, criteria, scoreRows] = await Promise.all([
    db().$count(registrations, and(eq(registrations.hackathonId, hackathonId), eq(registrations.status, "approved"))),
    db().$count(teams, eq(teams.hackathonId, hackathonId)),
    db()
      .select({ id: submissions.id, submittedAt: submissions.submittedAt, categoryId: teams.categoryId })
      .from(submissions)
      .innerJoin(teams, eq(teams.id, submissions.teamId))
      .where(eq(submissions.hackathonId, hackathonId)),
    assignmentsOf(hackathonId),
    listCriteria(hackathonId),
    listScores(hackathonId),
  ]);
  const submitted = subs.filter((s) => s.submittedAt);
  const scored = scoreSubmissions(
    criteria,
    scoreRows,
    submitted.map((s) => s.id),
  );
  return {
    registered,
    teamCount,
    drafts: subs.length - submitted.length,
    submitted: submitted.length,
    judges: new Set(assignments.map((a) => a.judgeId)).size,
    reviewsDone: scored.reduce((a, s) => a + s.judgeCount, 0),
    // organizers may score without an assignment, so never expect fewer reviews than there are
    reviewsExpected: submitted.reduce(
      (a, s, i) => a + Math.max(expectedJudges(assignments, s.categoryId), scored[i]?.judgeCount ?? 0),
      0,
    ),
  };
}

type EventMember = {
  userId: string;
  role: "leader" | "member";
  fullName: string | null;
  bio: string | null;
  skills: string[];
  githubUrl: string | null;
  githubVerifiedAt: Date | null;
  linkedinUrl: string | null;
  websiteUrl: string | null;
};

async function membersOf(teamIds: string[]) {
  const byTeam = new Map<string, EventMember[]>();
  if (teamIds.length === 0) return byTeam;
  const rows = await db()
    .select({
      teamId: teamMembers.teamId,
      userId: teamMembers.userId,
      role: teamMembers.role,
      fullName: profiles.fullName,
      bio: profiles.bio,
      skills: profiles.skills,
      githubUrl: profiles.githubUrl,
      githubVerifiedAt: profiles.githubVerifiedAt,
      linkedinUrl: profiles.linkedinUrl,
      websiteUrl: profiles.websiteUrl,
    })
    .from(teamMembers)
    .innerJoin(profiles, eq(profiles.id, teamMembers.userId))
    .where(inArray(teamMembers.teamId, teamIds))
    .orderBy(asc(teamMembers.joinedAt));
  for (const { teamId, ...m } of rows) byTeam.set(teamId, [...(byTeam.get(teamId) ?? []), m]);
  return byTeam;
}

export type ProjectState = "none" | "draft" | "submitted";

/**
 * Every team of the event with members, category and how far its project is. The result goes to the browser,
 * so project titles are left out until the projects are public (projectsArePublic).
 */
export async function listEventTeams(hackathonId: string, { withTitles }: { withTitles: boolean }) {
  const rows = await db()
    .select({
      id: teams.id,
      name: teams.name,
      description: teams.description,
      lookingForMembers: teams.lookingForMembers,
      categoryId: categories.id,
      categoryName: categories.name,
      projectTitle: submissions.title,
      submittedAt: submissions.submittedAt,
    })
    .from(teams)
    .leftJoin(categories, eq(categories.id, teams.categoryId))
    .leftJoin(submissions, eq(submissions.teamId, teams.id))
    .where(eq(teams.hackathonId, hackathonId))
    .orderBy(asc(teams.createdAt));
  const members = await membersOf(rows.map((r) => r.id));
  return rows.map((r) => ({
    ...r,
    projectTitle: withTitles ? r.projectTitle : null,
    members: members.get(r.id) ?? [],
    project: (r.submittedAt ? "submitted" : r.projectTitle ? "draft" : "none") as ProjectState,
  }));
}

export type EventTeam = Awaited<ReturnType<typeof listEventTeams>>[number];

/** One team for its public page. The page decides when project links go public. */
export async function getEventTeam(hackathonId: string, teamId: string) {
  const [t] = await db()
    .select({
      id: teams.id,
      name: teams.name,
      description: teams.description,
      lookingForMembers: teams.lookingForMembers,
      categoryId: categories.id,
      categoryName: categories.name,
    })
    .from(teams)
    .leftJoin(categories, eq(categories.id, teams.categoryId))
    .where(and(eq(teams.id, teamId), eq(teams.hackathonId, hackathonId)))
    .limit(1);
  if (!t) return null;
  const [members, [submission]] = await Promise.all([
    membersOf([t.id]),
    db().select().from(submissions).where(eq(submissions.teamId, t.id)).limit(1),
  ]);
  return { ...t, members: members.get(t.id) ?? [], submission: submission ?? null };
}

/**
 * Live ranking of every submitted project from the scores entered so far: per-criterion averages,
 * weighted total and how many of the assigned judges have scored it. Aggregates only.
 */
export async function getLiveLeaderboard(hackathonId: string) {
  const [criteria, subs, scoreRows, assignments] = await Promise.all([
    listCriteria(hackathonId),
    db()
      .select({
        submissionId: submissions.id,
        projectTitle: submissions.title,
        teamId: teams.id,
        teamName: teams.name,
        categoryId: categories.id,
        categoryName: categories.name,
      })
      .from(submissions)
      .innerJoin(teams, eq(teams.id, submissions.teamId))
      .leftJoin(categories, eq(categories.id, teams.categoryId))
      .where(and(eq(submissions.hackathonId, hackathonId), isNotNull(submissions.submittedAt))),
    listScores(hackathonId),
    assignmentsOf(hackathonId),
  ]);
  const scored = scoreSubmissions(
    criteria,
    scoreRows,
    subs.map((s) => s.submissionId),
  );
  const rows = rankByTotal(
    subs.map((s, i) => ({
      ...s,
      ...scored[i],
      judgesExpected: Math.max(expectedJudges(assignments, s.categoryId), scored[i]?.judgeCount ?? 0),
    })),
  );
  return { criteria, rows };
}

/** Submitted projects with their public fields. The page decides whether they are public yet. */
export async function listEventProjects(hackathonId: string) {
  return db()
    .select({
      submissionId: submissions.id,
      title: submissions.title,
      summary: submissions.summary,
      aiSummary: submissions.aiSummary,
      description: submissions.description,
      techStack: submissions.techStack,
      repoUrl: submissions.repoUrl,
      demoUrl: submissions.demoUrl,
      videoUrl: submissions.videoUrl,
      submittedAt: submissions.submittedAt,
      teamId: teams.id,
      teamName: teams.name,
      categoryId: categories.id,
      categoryName: categories.name,
    })
    .from(submissions)
    .innerJoin(teams, eq(teams.id, submissions.teamId))
    .leftJoin(categories, eq(categories.id, teams.categoryId))
    .where(and(eq(submissions.hackathonId, hackathonId), isNotNull(submissions.submittedAt)))
    .orderBy(asc(submissions.submittedAt));
}

export type EventProject = Awaited<ReturnType<typeof listEventProjects>>[number];

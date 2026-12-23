import "server-only";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";

const { teams, teamMembers, profiles, categories, submissions, joinRequests, teamInvites, hackathons, registrations } =
  schema;

export async function getMembership(hackathonId: string, userId: string) {
  const [m] = await db()
    .select()
    .from(teamMembers)
    .where(and(eq(teamMembers.hackathonId, hackathonId), eq(teamMembers.userId, userId)))
    .limit(1);
  return m ?? null;
}

export function listTeamMembers(teamId: string) {
  return db()
    .select({
      userId: teamMembers.userId,
      role: teamMembers.role,
      joinedAt: teamMembers.joinedAt,
      fullName: profiles.fullName,
      email: profiles.email,
      avatarUrl: profiles.avatarUrl,
      githubUrl: profiles.githubUrl,
      githubVerifiedAt: profiles.githubVerifiedAt,
      linkedinUrl: profiles.linkedinUrl,
      websiteUrl: profiles.websiteUrl,
      skills: profiles.skills,
    })
    .from(teamMembers)
    .innerJoin(profiles, eq(profiles.id, teamMembers.userId))
    .where(eq(teamMembers.teamId, teamId))
    .orderBy(asc(teamMembers.joinedAt));
}

export async function getTeam(teamId: string) {
  const [t] = await db().select().from(teams).where(eq(teams.id, teamId)).limit(1);
  return t ?? null;
}

export async function getSubmission(teamId: string) {
  const [s] = await db().select().from(submissions).where(eq(submissions.teamId, teamId)).limit(1);
  return s ?? null;
}

/** The user's team in a hackathon, with members and submission, or null. */
export async function getUserTeam(hackathonId: string, userId: string) {
  const membership = await getMembership(hackathonId, userId);
  if (!membership) return null;
  const [team, members, submission] = await Promise.all([
    getTeam(membership.teamId),
    listTeamMembers(membership.teamId),
    getSubmission(membership.teamId),
  ]);
  if (!team) return null;
  return { team, members, submission, isLeader: team.leaderId === userId };
}

/** Teams for the team finder (no invite codes). */
export function listTeams(hackathonId: string) {
  return db()
    .select({
      id: teams.id,
      name: teams.name,
      description: teams.description,
      lookingForMembers: teams.lookingForMembers,
      categoryName: categories.name,
      memberCount: sql<number>`(select count(*)::int from ${teamMembers} where ${teamMembers.teamId} = ${teams.id})`,
    })
    .from(teams)
    .leftJoin(categories, eq(categories.id, teams.categoryId))
    .where(eq(teams.hackathonId, hackathonId))
    .orderBy(desc(teams.lookingForMembers), asc(teams.name));
}

export async function getTeamByInviteCode(code: string) {
  const [row] = await db()
    .select({ team: teams, hackathon: hackathons })
    .from(teams)
    .innerJoin(hackathons, eq(hackathons.id, teams.hackathonId))
    .where(eq(teams.inviteCode, code))
    .limit(1);
  return row ?? null;
}

export function listPendingJoinRequests(teamId: string) {
  return db()
    .select({
      id: joinRequests.id,
      message: joinRequests.message,
      createdAt: joinRequests.createdAt,
      userId: profiles.id,
      fullName: profiles.fullName,
      skills: profiles.skills,
      githubUrl: profiles.githubUrl,
      githubVerifiedAt: profiles.githubVerifiedAt,
      linkedinUrl: profiles.linkedinUrl,
      websiteUrl: profiles.websiteUrl,
    })
    .from(joinRequests)
    .innerJoin(profiles, eq(profiles.id, joinRequests.userId))
    .where(and(eq(joinRequests.teamId, teamId), eq(joinRequests.status, "pending")))
    .orderBy(asc(joinRequests.createdAt));
}

export async function listMyPendingRequestTeamIds(userId: string) {
  const rows = await db()
    .select({ teamId: joinRequests.teamId })
    .from(joinRequests)
    .where(and(eq(joinRequests.userId, userId), eq(joinRequests.status, "pending")));
  return new Set(rows.map((r) => r.teamId));
}

/** Pending e-mail invites for this user in a hackathon (shown on the team page). */
export function listInvitesForEmail(hackathonId: string, email: string) {
  return db()
    .select({ id: teamInvites.id, teamName: teams.name, inviteCode: teams.inviteCode })
    .from(teamInvites)
    .innerJoin(teams, eq(teams.id, teamInvites.teamId))
    .where(
      and(
        eq(teams.hackathonId, hackathonId),
        sql`lower(${teamInvites.email}) = ${email.toLowerCase()}`,
        eq(teamInvites.status, "pending"),
        sql`${teamInvites.expiresAt} > now()`,
      ),
    );
}

/** Everything the dashboard needs for one user, one row per registered hackathon. */
export function listDashboard(userId: string) {
  return db()
    .select({
      hackathon: hackathons,
      registrationStatus: registrations.status,
      teamId: teams.id,
      teamName: teams.name,
      submissionTitle: submissions.title,
      submittedAt: submissions.submittedAt,
    })
    .from(registrations)
    .innerJoin(hackathons, eq(hackathons.id, registrations.hackathonId))
    .leftJoin(teamMembers, and(eq(teamMembers.hackathonId, hackathons.id), eq(teamMembers.userId, userId)))
    .leftJoin(teams, eq(teams.id, teamMembers.teamId))
    .leftJoin(submissions, eq(submissions.teamId, teams.id))
    .where(and(eq(registrations.userId, userId), sql`${registrations.status} <> 'withdrawn'`))
    .orderBy(desc(hackathons.startsAt));
}

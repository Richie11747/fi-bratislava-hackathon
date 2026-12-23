import "server-only";
import { and, asc, eq, isNotNull, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";

const {
  registrations,
  profiles,
  teamMembers,
  teams,
  categories,
  submissions,
  judgingCriteria,
  judgeAssignments,
  scheduleItems,
  mentorSlots,
} = schema;

/** Everyone who registered (any status), with their team in this hackathon. Organizer pages only. */
export function listParticipants(hackathonId: string) {
  return db()
    .select({
      registrationId: registrations.id,
      userId: profiles.id,
      fullName: profiles.fullName,
      email: profiles.email,
      skills: profiles.skills,
      githubUrl: profiles.githubUrl,
      githubVerifiedAt: profiles.githubVerifiedAt,
      linkedinUrl: profiles.linkedinUrl,
      websiteUrl: profiles.websiteUrl,
      status: registrations.status,
      registeredAt: registrations.createdAt,
      confirmedAdultAt: registrations.confirmedAdultAt,
      newsletterConsentAt: registrations.newsletterConsentAt,
      mediaConsentAt: registrations.mediaConsentAt,
      partnersConsentAt: registrations.partnersConsentAt,
      teamName: teams.name,
      teamRole: teamMembers.role,
    })
    .from(registrations)
    .innerJoin(profiles, eq(profiles.id, registrations.userId))
    .leftJoin(teamMembers, and(eq(teamMembers.userId, registrations.userId), eq(teamMembers.hackathonId, hackathonId)))
    .leftJoin(teams, eq(teams.id, teamMembers.teamId))
    .where(eq(registrations.hackathonId, hackathonId))
    .orderBy(asc(profiles.fullName), asc(profiles.email));
}

/** Every team with its submission state (none / draft / submitted / locked). */
export function listTeamSubmissions(hackathonId: string) {
  return db()
    .select({
      teamId: teams.id,
      teamName: teams.name,
      categoryName: categories.name,
      memberCount: sql<number>`(select count(*)::int from ${teamMembers} where ${teamMembers.teamId} = ${teams.id})`,
      submissionId: submissions.id,
      title: submissions.title,
      repoUrl: submissions.repoUrl,
      demoUrl: submissions.demoUrl,
      videoUrl: submissions.videoUrl,
      pitchDeckPath: submissions.pitchDeckPath,
      submittedAt: submissions.submittedAt,
      locked: submissions.locked,
      updatedAt: submissions.updatedAt,
    })
    .from(teams)
    .leftJoin(categories, eq(categories.id, teams.categoryId))
    .leftJoin(submissions, eq(submissions.teamId, teams.id))
    .where(eq(teams.hackathonId, hackathonId))
    .orderBy(asc(teams.name));
}

/** How many submitted projects already have an AI summary. */
export async function getAiSummaryStatus(hackathonId: string) {
  const [row] = await db()
    .select({
      submitted: sql<number>`count(*)::int`,
      withSummary: sql<number>`count(${submissions.aiSummary})::int`,
    })
    .from(submissions)
    .where(and(eq(submissions.hackathonId, hackathonId), isNotNull(submissions.submittedAt)));
  return row ?? { submitted: 0, withSummary: 0 };
}

/** Members of every team of the hackathon, leaders first (Admin → Tímy). */
export function listAllTeamMembers(hackathonId: string) {
  return db()
    .select({
      teamId: teamMembers.teamId,
      userId: teamMembers.userId,
      role: teamMembers.role,
      fullName: profiles.fullName,
      email: profiles.email,
    })
    .from(teamMembers)
    .innerJoin(profiles, eq(profiles.id, teamMembers.userId))
    .where(eq(teamMembers.hackathonId, hackathonId))
    .orderBy(asc(teamMembers.role), asc(teamMembers.joinedAt));
}

/** How far the setup is (Admin → Prehľad checklist). */
export async function getSetupCounts(hackathonId: string) {
  const [categoryCount, criterionCount, judgeCount, agendaCount, slotCount] = await Promise.all([
    db().$count(categories, eq(categories.hackathonId, hackathonId)),
    db().$count(judgingCriteria, eq(judgingCriteria.hackathonId, hackathonId)),
    db().$count(judgeAssignments, eq(judgeAssignments.hackathonId, hackathonId)),
    db().$count(scheduleItems, eq(scheduleItems.hackathonId, hackathonId)),
    db().$count(mentorSlots, eq(mentorSlots.hackathonId, hackathonId)),
  ]);
  return { categoryCount, criterionCount, judgeCount, agendaCount, slotCount };
}

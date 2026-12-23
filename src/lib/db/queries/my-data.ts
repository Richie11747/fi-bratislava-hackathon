import "server-only";
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";

const {
  profiles,
  registrations,
  hackathons,
  hackathonHosts,
  hostApplications,
  teamMembers,
  teams,
  submissions,
  joinRequests,
  teamInvites,
  judgeAssignments,
  judgeConflicts,
  judgingCriteria,
  scores,
  mentorSlots,
} = schema;

/**
 * Everything the platform stores about one user, for the "download my data" button (GDPR art. 15/20).
 * Only the user's own records and their teams' projects; never other people's e-mails.
 */
export async function exportMyData(userId: string, email: string) {
  const [
    profile,
    regs,
    memberships,
    requests,
    invites,
    hosting,
    applications,
    judging,
    myScores,
    conflicts,
    mentoring,
  ] = await Promise.all([
    db()
      .select({
        email: profiles.email,
        fullName: profiles.fullName,
        bio: profiles.bio,
        skills: profiles.skills,
        linkedinUrl: profiles.linkedinUrl,
        githubUrl: profiles.githubUrl,
        githubVerifiedAt: profiles.githubVerifiedAt,
        websiteUrl: profiles.websiteUrl,
        role: profiles.role,
        createdAt: profiles.createdAt,
        updatedAt: profiles.updatedAt,
      })
      .from(profiles)
      .where(eq(profiles.id, userId)),
    db()
      .select({
        hackathon: hackathons.title,
        status: registrations.status,
        acceptedRulesAt: registrations.acceptedRulesAt,
        acceptedPrivacyAt: registrations.acceptedPrivacyAt,
        confirmedAdultAt: registrations.confirmedAdultAt,
        termsVersion: registrations.termsVersion,
        newsletterConsentAt: registrations.newsletterConsentAt,
        mediaConsentAt: registrations.mediaConsentAt,
        partnersConsentAt: registrations.partnersConsentAt,
        createdAt: registrations.createdAt,
      })
      .from(registrations)
      .innerJoin(hackathons, eq(hackathons.id, registrations.hackathonId))
      .where(eq(registrations.userId, userId))
      .orderBy(asc(registrations.createdAt)),
    db()
      .select({
        hackathon: hackathons.title,
        team: teams.name,
        role: teamMembers.role,
        joinedAt: teamMembers.joinedAt,
        project: submissions.title,
        projectSummary: submissions.summary,
        projectDescription: submissions.description,
        techStack: submissions.techStack,
        aiSummary: submissions.aiSummary,
        repoUrl: submissions.repoUrl,
        demoUrl: submissions.demoUrl,
        videoUrl: submissions.videoUrl,
        submittedAt: submissions.submittedAt,
      })
      .from(teamMembers)
      .innerJoin(teams, eq(teams.id, teamMembers.teamId))
      .innerJoin(hackathons, eq(hackathons.id, teamMembers.hackathonId))
      .leftJoin(submissions, eq(submissions.teamId, teams.id))
      .where(eq(teamMembers.userId, userId))
      .orderBy(asc(teamMembers.joinedAt)),
    db()
      .select({
        team: teams.name,
        message: joinRequests.message,
        status: joinRequests.status,
        createdAt: joinRequests.createdAt,
      })
      .from(joinRequests)
      .innerJoin(teams, eq(teams.id, joinRequests.teamId))
      .where(eq(joinRequests.userId, userId)),
    db()
      .select({ team: teams.name, status: teamInvites.status, createdAt: teamInvites.createdAt })
      .from(teamInvites)
      .innerJoin(teams, eq(teams.id, teamInvites.teamId))
      .where(eq(teamInvites.email, email.toLowerCase())),
    db()
      .select({ hackathon: hackathons.title, since: hackathonHosts.createdAt })
      .from(hackathonHosts)
      .innerJoin(hackathons, eq(hackathons.id, hackathonHosts.hackathonId))
      .where(eq(hackathonHosts.userId, userId)),
    db()
      .select({
        hostName: hostApplications.hostName,
        hostType: hostApplications.hostType,
        profileUrl: hostApplications.profileUrl,
        audience: hostApplications.audience,
        title: hostApplications.title,
        idea: hostApplications.idea,
        preferredDate: hostApplications.preferredDate,
        status: hostApplications.status,
        decisionNote: hostApplications.decisionNote,
        decidedAt: hostApplications.decidedAt,
        createdAt: hostApplications.createdAt,
      })
      .from(hostApplications)
      .where(eq(hostApplications.userId, userId))
      .orderBy(asc(hostApplications.createdAt)),
    db()
      .select({ hackathon: hackathons.title, since: judgeAssignments.createdAt })
      .from(judgeAssignments)
      .innerJoin(hackathons, eq(hackathons.id, judgeAssignments.hackathonId))
      .where(eq(judgeAssignments.judgeId, userId)),
    db()
      .select({
        project: submissions.title,
        criterion: judgingCriteria.name,
        value: scores.value,
        comment: scores.comment,
        createdAt: scores.createdAt,
      })
      .from(scores)
      .innerJoin(submissions, eq(submissions.id, scores.submissionId))
      .innerJoin(judgingCriteria, eq(judgingCriteria.id, scores.criterionId))
      .where(eq(scores.judgeId, userId))
      .orderBy(asc(scores.createdAt)),
    db()
      .select({ project: submissions.title })
      .from(judgeConflicts)
      .innerJoin(submissions, eq(submissions.id, judgeConflicts.submissionId))
      .where(eq(judgeConflicts.judgeId, userId)),
    db()
      .select({
        hackathon: hackathons.title,
        startsAt: mentorSlots.startsAt,
        endsAt: mentorSlots.endsAt,
        meetingUrl: mentorSlots.meetingUrl,
      })
      .from(mentorSlots)
      .innerJoin(hackathons, eq(hackathons.id, mentorSlots.hackathonId))
      .where(eq(mentorSlots.mentorId, userId))
      .orderBy(asc(mentorSlots.startsAt)),
  ]);

  return {
    exportedAt: new Date().toISOString(),
    profile: profile[0] ?? null,
    registrations: regs,
    teams: memberships,
    joinRequests: requests,
    teamInvites: invites,
    hosting,
    hostApplications: applications,
    judging: { assignments: judging, scores: myScores, conflicts },
    mentoring,
  };
}

import "server-only";
import { and, eq, isNotNull } from "drizzle-orm";
import { BRAND } from "@/lib/brand";
import { db, schema } from "@/lib/db";
import { certificateAward, isCertificateId } from "@/lib/hackathon/certificate";

const { registrations, profiles, hackathons, teamMembers, teams, submissions, results, categories } = schema;

/**
 * Everything printed on one certificate. The id is the registration id: unguessable, so the link
 * can be shared as proof without exposing other participants. Returns null when no certificate exists.
 */
export async function getCertificate(id: string) {
  if (!isCertificateId(id)) return null;
  const [row] = await db()
    .select({
      registrationId: registrations.id,
      registrationStatus: registrations.status,
      fullName: profiles.fullName,
      hackathonId: hackathons.id,
      hackathonTitle: hackathons.title,
      hackathonSlug: hackathons.slug,
      hackathonStatus: hackathons.status,
      startsAt: hackathons.startsAt,
      endsAt: hackathons.endsAt,
      hostName: hackathons.hostName,
      organizerName: hackathons.organizerName,
      teamName: teams.name,
      submissionId: submissions.id,
      projectTitle: submissions.title,
      submittedAt: submissions.submittedAt,
    })
    .from(registrations)
    .innerJoin(profiles, eq(profiles.id, registrations.userId))
    .innerJoin(hackathons, eq(hackathons.id, registrations.hackathonId))
    .leftJoin(
      teamMembers,
      and(eq(teamMembers.hackathonId, registrations.hackathonId), eq(teamMembers.userId, registrations.userId)),
    )
    .leftJoin(teams, eq(teams.id, teamMembers.teamId))
    .leftJoin(submissions, eq(submissions.teamId, teams.id))
    .where(eq(registrations.id, id))
    .limit(1);
  if (!row) return null;

  let rank: number | null = null;
  let categoryWin: string | null = null;
  if (row.submissionId) {
    const placed = await db()
      .select({ rank: results.rank, categoryId: results.categoryId, categoryName: categories.name })
      .from(results)
      .leftJoin(categories, eq(categories.id, results.categoryId))
      .where(and(eq(results.submissionId, row.submissionId), isNotNull(results.publishedAt)));
    rank = placed.find((p) => p.categoryId === null)?.rank ?? null;
    categoryWin = placed.find((p) => p.categoryId !== null && p.rank === 1)?.categoryName ?? null;
  }

  const award = certificateAward({
    hackathonStatus: row.hackathonStatus,
    registrationStatus: row.registrationStatus,
    submittedAt: row.submittedAt,
    rank,
    categoryWin,
  });
  if (!award) return null;
  return { ...row, award, organizer: row.organizerName ?? row.hostName ?? BRAND.name };
}

/** Registration ids of the user's certificates, keyed by hackathon id (for links on the dashboard). */
export async function listMyCertificateIds(userId: string) {
  const rows = await db()
    .select({ hackathonId: registrations.hackathonId, registrationId: registrations.id })
    .from(registrations)
    .innerJoin(hackathons, eq(hackathons.id, registrations.hackathonId))
    .innerJoin(
      teamMembers,
      and(eq(teamMembers.hackathonId, registrations.hackathonId), eq(teamMembers.userId, registrations.userId)),
    )
    .innerJoin(submissions, eq(submissions.teamId, teamMembers.teamId))
    .where(
      and(
        eq(registrations.userId, userId),
        eq(registrations.status, "approved"),
        eq(hackathons.status, "finished"),
        isNotNull(submissions.submittedAt),
      ),
    );
  return new Map(rows.map((r) => [r.hackathonId, r.registrationId]));
}

import "server-only";
import { and, count, eq, exists, inArray, isNotNull, isNull, lt, lte, not, or, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { applicationCutoff, auditLogCutoff, retentionStage, type RetentionStage } from "@/lib/hackathon/retention";
import { removePitchDecks } from "@/lib/storage";

const { hackathons, registrations, teams, submissions, results, auditLog, hostApplications } = schema;

export type RetentionItem = {
  hackathonId: string;
  title: string;
  stage: Exclude<RetentionStage, "keep">;
  registrations: number;
  teams: number;
};
export type RetentionPlan = { items: RetentionItem[]; auditEntries: number; applications: number };

/**
 * Teams of the hackathon that go at this stage; at "registrations" the winners stay: a published overall 1st to 3rd
 * place or a won category. Every submitted project has a published rank, so having one is not enough.
 */
function teamsToDelete(hackathonId: string, stage: RetentionItem["stage"]) {
  if (stage === "all") return eq(teams.hackathonId, hackathonId);
  const isWinner = exists(
    db()
      .select({ one: sql`1` })
      .from(submissions)
      .innerJoin(results, eq(results.submissionId, submissions.id))
      .where(
        and(
          eq(submissions.teamId, teams.id),
          isNotNull(results.publishedAt),
          or(
            and(isNull(results.categoryId), lte(results.rank, 3)),
            and(isNotNull(results.categoryId), eq(results.rank, 1)),
          ),
        ),
      ),
  );
  return and(eq(teams.hackathonId, hackathonId), not(isWinner));
}

/** What a retention run would delete now (admin preview, and the input of applyRetention). */
export async function planRetention(now = new Date()): Promise<RetentionPlan> {
  const finished = await db()
    .select({ id: hackathons.id, title: hackathons.title, status: hackathons.status, endsAt: hackathons.endsAt })
    .from(hackathons)
    .where(eq(hackathons.status, "finished"));

  const items: RetentionItem[] = [];
  for (const h of finished) {
    const stage = retentionStage(h, now);
    if (stage === "keep") continue;
    const [[regs], [tms]] = await Promise.all([
      db().select({ n: count() }).from(registrations).where(eq(registrations.hackathonId, h.id)),
      db().select({ n: count() }).from(teams).where(teamsToDelete(h.id, stage)),
    ]);
    if (regs.n === 0 && tms.n === 0) continue;
    items.push({ hackathonId: h.id, title: h.title, stage, registrations: regs.n, teams: tms.n });
  }
  const [audit] = await db()
    .select({ n: count() })
    .from(auditLog)
    .where(lt(auditLog.createdAt, auditLogCutoff(now)));
  const applications = await db().$count(hostApplications, lt(hostApplications.decidedAt, applicationCutoff(now)));
  return { items, auditEntries: audit.n, applications };
}

/**
 * Deletes what the privacy policy promises to delete (rules in lib/hackathon/retention.ts). Idempotent:
 * a second run finds nothing. Run by an organizer in the admin and daily by the cron (/api/cron/retention).
 */
export async function applyRetention(now = new Date()): Promise<RetentionPlan> {
  const plan = await planRetention(now);
  const decks: string[] = [];

  await db().transaction(async (tx) => {
    for (const item of plan.items) {
      const doomed = tx.select({ id: teams.id }).from(teams).where(teamsToDelete(item.hackathonId, item.stage));
      const files = await tx
        .select({ path: submissions.pitchDeckPath })
        .from(submissions)
        .where(and(inArray(submissions.teamId, doomed), isNotNull(submissions.pitchDeckPath)));
      decks.push(...files.map((f) => f.path).filter((p): p is string => Boolean(p)));
      // cascades: members, invites, join requests, submissions with their scores; booked mentor slots are freed
      await tx.delete(teams).where(teamsToDelete(item.hackathonId, item.stage));
      // certificates are keyed by the registration, so they go with it
      await tx.delete(registrations).where(eq(registrations.hackathonId, item.hackathonId));
    }
    await tx.delete(auditLog).where(lt(auditLog.createdAt, auditLogCutoff(now)));
    await tx.delete(hostApplications).where(lt(hostApplications.decidedAt, applicationCutoff(now)));
  });

  await removePitchDecks(decks);
  return plan;
}

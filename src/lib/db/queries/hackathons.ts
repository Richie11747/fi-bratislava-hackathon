import "server-only";
import { and, asc, desc, eq, inArray, isNotNull, ne, sql } from "drizzle-orm";
import { cache } from "react";
import { db, schema } from "@/lib/db";

const { hackathons, categories, scheduleItems, announcements, registrations, teams, submissions } = schema;

/** Server-side reads. Callers are responsible for access checks (see lib/auth/session.ts). */

export function listPublicHackathons() {
  return db().select().from(hackathons).where(ne(hackathons.status, "draft")).orderBy(desc(hackathons.startsAt));
}

/** Admin list: every hackathon, or only the given ones (a host sees their own). */
export function listAllHackathons(ids: string[] | null) {
  return db()
    .select()
    .from(hackathons)
    .where(ids ? inArray(hackathons.id, ids) : undefined)
    .orderBy(sql`${hackathons.reviewRequestedAt} is null`, desc(hackathons.createdAt));
}

/** One read per request: the layout, the page and its metadata ask for the same hackathon. */
const bySlug = cache(async (slug: string) => {
  const [h] = await db().select().from(hackathons).where(eq(hackathons.slug, slug)).limit(1);
  return h;
});

/** Draft hackathons are hidden unless `includeDraft` (staff). */
export async function getHackathonBySlug(slug: string, { includeDraft = false } = {}) {
  const h = await bySlug(slug);
  if (!h || (h.status === "draft" && !includeDraft)) return null;
  return h;
}

export async function getHackathonById(id: string) {
  const [h] = await db().select().from(hackathons).where(eq(hackathons.id, id)).limit(1);
  return h ?? null;
}

export async function getHackathonContent(hackathonId: string) {
  const [cats, schedule, news] = await Promise.all([
    db()
      .select()
      .from(categories)
      .where(eq(categories.hackathonId, hackathonId))
      .orderBy(asc(categories.sortOrder), asc(categories.createdAt)),
    db()
      .select()
      .from(scheduleItems)
      .where(eq(scheduleItems.hackathonId, hackathonId))
      .orderBy(asc(scheduleItems.startsAt)),
    db()
      .select()
      .from(announcements)
      .where(eq(announcements.hackathonId, hackathonId))
      .orderBy(desc(announcements.pinned), desc(announcements.createdAt))
      .limit(50),
  ]);
  return { categories: cats, schedule, announcements: news };
}

/** Projects count only once submitted: drafts are the team's own business. */
export async function getHackathonStats(hackathonId: string) {
  const [registered, teamCount, submitted] = await Promise.all([
    db().$count(registrations, and(eq(registrations.hackathonId, hackathonId), eq(registrations.status, "approved"))),
    db().$count(teams, eq(teams.hackathonId, hackathonId)),
    db().$count(submissions, and(eq(submissions.hackathonId, hackathonId), isNotNull(submissions.submittedAt))),
  ]);
  return { registered, teamCount, submitted };
}

/** The user's registrations with their voluntary consents, newest first (profile). */
export function listMyConsents(userId: string) {
  return db()
    .select({
      id: registrations.id,
      hackathon: hackathons.title,
      newsletterConsentAt: registrations.newsletterConsentAt,
      mediaConsentAt: registrations.mediaConsentAt,
      partnersConsentAt: registrations.partnersConsentAt,
    })
    .from(registrations)
    .innerJoin(hackathons, eq(hackathons.id, registrations.hackathonId))
    .where(eq(registrations.userId, userId))
    .orderBy(desc(registrations.createdAt));
}

export async function getRegistration(hackathonId: string, userId: string) {
  const [r] = await db()
    .select()
    .from(registrations)
    .where(and(eq(registrations.hackathonId, hackathonId), eq(registrations.userId, userId)))
    .limit(1);
  return r ?? null;
}

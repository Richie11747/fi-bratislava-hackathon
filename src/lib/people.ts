import "server-only";
import { asc, ilike, or, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";

/**
 * Judges and mentors named on /porota: organizers add them in Admin → Ľudia (only with their consent to be named
 * on the web). A judge or mentor who also gets an account in the app is set up separately (role and assignment).
 */

const { publicPeople, profiles } = schema;

export type PublicPerson = {
  id: string;
  kind: string;
  name: string;
  /** What they do, e.g. "Partner", "Zakladateľka", "CTO". */
  role: string;
  company: string | null;
  linkedinUrl: string | null;
};

const PERSON_COLUMNS = {
  id: publicPeople.id,
  kind: publicPeople.kind,
  name: publicPeople.name,
  role: publicPeople.role,
  company: publicPeople.company,
  linkedinUrl: publicPeople.linkedinUrl,
};

export async function listPublicPeople(): Promise<{ judges: PublicPerson[]; mentors: PublicPerson[] }> {
  const rows = await db()
    .select(PERSON_COLUMNS)
    .from(publicPeople)
    .orderBy(asc(publicPeople.sortOrder), asc(publicPeople.createdAt));
  return { judges: rows.filter((p) => p.kind === "judge"), mentors: rows.filter((p) => p.kind === "mentor") };
}

const ACCOUNT_PAGE = 100;

/** Accounts for Admin → Ľudia: staff first, then by name. A search matches name or e-mail. Organizer pages only. */
export async function listAccounts(query: string | undefined) {
  const q = query?.trim().slice(0, 100);
  const pattern = q ? `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%` : null;
  const where = pattern ? or(ilike(profiles.fullName, pattern), ilike(profiles.email, pattern)) : undefined;
  const [rows, total] = await Promise.all([
    db()
      .select({
        id: profiles.id,
        fullName: profiles.fullName,
        email: profiles.email,
        role: profiles.role,
        createdAt: profiles.createdAt,
      })
      .from(profiles)
      .where(where)
      .orderBy(sql`case when ${profiles.role} = 'participant' then 1 else 0 end`, asc(profiles.fullName))
      .limit(ACCOUNT_PAGE),
    db().$count(profiles, where),
  ]);
  return { rows, total, shown: Math.min(total, ACCOUNT_PAGE) };
}

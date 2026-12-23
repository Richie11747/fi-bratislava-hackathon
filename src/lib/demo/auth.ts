import "server-only";
import { cookies } from "next/headers";
import { eq, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { isUuid } from "@/lib/utils";

/**
 * Demo sign-in (demo mode only, see lib/env.ts): the session is just a cookie with a profile id.
 * No passwords and no real accounts: the demo database holds only made-up people.
 */
export const DEMO_COOKIE = "fi_demo_user";

export async function getDemoUser() {
  const value = (await cookies()).get(DEMO_COOKIE)?.value;
  if (!value || !isUuid(value)) return null;
  const [profile] = await db().select().from(schema.profiles).where(eq(schema.profiles.id, value));
  return profile ? { id: profile.id, email: profile.email, profile } : null;
}

export async function setDemoSession(profileId: string) {
  (await cookies()).set(DEMO_COOKIE, profileId, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function clearDemoSession() {
  (await cookies()).delete(DEMO_COOKIE);
}

/** Finds a demo profile by e-mail or creates a participant. */
export async function findOrCreateDemoProfile(email: string, fullName: string): Promise<string> {
  const normalized = email.trim().toLowerCase();
  const [existing] = await db()
    .select({ id: schema.profiles.id })
    .from(schema.profiles)
    .where(eq(sql`lower(${schema.profiles.email})`, normalized));
  if (existing) return existing.id;

  const id = crypto.randomUUID();
  await db().transaction(async (tx) => {
    await tx.execute(sql`insert into auth.users (id, email) values (${id}, ${normalized})`);
    await tx.insert(schema.profiles).values({ id, email: normalized, fullName: fullName.trim() || null });
  });
  return id;
}

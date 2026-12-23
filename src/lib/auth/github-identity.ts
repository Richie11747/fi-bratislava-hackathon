import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { githubLogin, normalizeGithub } from "@/lib/profile-links";

/** The part of a Supabase user identity this needs (provider + the data GitHub sent). */
export type IdentityLike = { provider: string; identity_data?: Record<string, unknown> | null };

/** The canonical GitHub URL of the user's linked GitHub account, or null when none is linked. */
export function githubUrlFromIdentities(identities: IdentityLike[] | null | undefined): string | null {
  const gh = identities?.find((i) => i.provider === "github");
  const login = gh?.identity_data?.user_name ?? gh?.identity_data?.preferred_username;
  if (typeof login !== "string") return null;
  const url = normalizeGithub(login);
  return typeof url === "string" ? url : null;
}

/**
 * After a GitHub sign-in or link: the profile gets the GitHub link, marked as verified. A link the user typed by
 * hand is replaced only when it is empty or points to the same account (then it just becomes verified).
 */
export async function syncGithubIdentity(userId: string, identities: IdentityLike[] | null | undefined) {
  const url = githubUrlFromIdentities(identities);
  if (!url) return;
  const [p] = await db()
    .select({ githubUrl: schema.profiles.githubUrl, verifiedAt: schema.profiles.githubVerifiedAt })
    .from(schema.profiles)
    .where(eq(schema.profiles.id, userId));
  if (!p) return;
  const sameAccount = githubLogin(p.githubUrl) === githubLogin(url);
  if (p.githubUrl && !sameAccount) return;
  if (sameAccount && p.verifiedAt) return;
  await db()
    .update(schema.profiles)
    .set({ githubUrl: url, githubVerifiedAt: new Date() })
    .where(eq(schema.profiles.id, userId));
}

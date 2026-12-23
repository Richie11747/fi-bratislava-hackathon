import "server-only";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { syncGithubIdentity } from "./github-identity";

/** What every way of signing in does at the end. Returns where to go; `next` must already be a safe path. */
export async function finishSignIn(supabase: SupabaseClient, user: User, next: string): Promise<string> {
  // Signed in or linked with GitHub: the profile gets that account as a verified link. Never blocks sign-in.
  await syncGithubIdentity(user.id, user.identities).catch((e) => console.error("github sync failed", e));
  // First sign-in (no name yet): let the user introduce themselves before continuing.
  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name")
    .eq("id", user.id)
    .maybeSingle<{ full_name: string | null }>();
  return profile?.full_name?.trim() ? next : `/profile?welcome=1&next=${encodeURIComponent(next)}`;
}

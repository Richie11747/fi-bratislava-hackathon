"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { safeNextPath } from "@/lib/auth/roles";
import { isDemoMode, isSupabaseConfigured } from "@/lib/env";
import { githubLogin } from "@/lib/profile-links";
import { createClient } from "@/lib/supabase/server";
import { formObject } from "@/lib/validations/common";
import { profileSchema } from "@/lib/validations/profile";
import { absoluteUrl } from "./context";
import { runAction, success, type ActionState } from "./result";

/** The signed-in user edits their own public profile (never their role or e-mail). */
export async function updateProfile(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const user = await requireUser();
    const form = formObject(fd);
    const input = profileSchema.parse(form);
    const [current] = await db()
      .select({ githubUrl: schema.profiles.githubUrl })
      .from(schema.profiles)
      .where(eq(schema.profiles.id, user.id));
    // A hand-typed GitHub of another account is no longer the verified one.
    const keepsVerified =
      githubLogin(input.githubUrl) !== null && githubLogin(input.githubUrl) === githubLogin(current?.githubUrl);
    await db()
      .update(schema.profiles)
      .set({ ...input, ...(keepsVerified ? {} : { githubVerifiedAt: null }) })
      .where(eq(schema.profiles.id, user.id));
    revalidatePath("/", "layout");
    if (form.next) redirect(safeNextPath(form.next));
    return success("Profil uložený.");
  });
}

/**
 * Links the user's GitHub account (Supabase manual identity linking). The OAuth round trip ends in /auth/callback,
 * which copies the GitHub login into the profile as a verified link.
 */
export async function connectGithub() {
  await requireUser();
  if (isDemoMode() || !isSupabaseConfigured()) redirect("/profile?github=unavailable");
  const supabase = await createClient();
  const redirectTo = new URL(absoluteUrl("/auth/callback"));
  redirectTo.searchParams.set("next", "/profile?github=linked");
  const { data, error } = await supabase.auth.linkIdentity({
    provider: "github",
    options: { redirectTo: redirectTo.toString() },
  });
  if (error || !data.url) redirect("/profile?github=error");
  redirect(data.url);
}

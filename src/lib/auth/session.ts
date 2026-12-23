import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isDemoMode, isSupabaseConfigured } from "@/lib/env";
import { getDemoUser } from "@/lib/demo/auth";
import type { Profile, UserRole } from "@/lib/db/schema";
import { hasRole } from "./roles";

export type SessionUser = { id: string; email: string; profile: Profile | null };

// email is not readable through the anon key (column grant), so it comes from the auth user instead
const PROFILE_COLUMNS =
  "id, full_name, avatar_url, bio, skills, linkedin_url, github_url, github_verified_at, website_url, role, created_at, updated_at";

type ProfileRow = {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  skills: string[];
  linkedin_url: string | null;
  github_url: string | null;
  github_verified_at: string | null;
  website_url: string | null;
  role: UserRole;
  created_at: string;
  updated_at: string;
};

function toProfile(r: ProfileRow, email: string): Profile {
  return {
    id: r.id,
    email,
    fullName: r.full_name,
    avatarUrl: r.avatar_url,
    bio: r.bio,
    skills: r.skills ?? [],
    linkedinUrl: r.linkedin_url,
    githubUrl: r.github_url,
    githubVerifiedAt: r.github_verified_at ? new Date(r.github_verified_at) : null,
    websiteUrl: r.website_url,
    role: r.role,
    createdAt: new Date(r.created_at),
    updatedAt: new Date(r.updated_at),
  };
}

/** Current user + profile, or null. Cached per request. */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  // Always read the request first so pages using the session are never statically prerendered.
  await cookies();
  if (isDemoMode()) return getDemoUser();
  if (!isSupabaseConfigured()) return null;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const email = user.email ?? "";
  const { data } = await supabase.from("profiles").select(PROFILE_COLUMNS).eq("id", user.id).maybeSingle<ProfileRow>();
  return { id: user.id, email, profile: data ? toProfile(data, email) : null };
});

/** Use at the top of protected layouts/pages/actions. */
export async function requireUser(nextPath?: string): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect(nextPath ? `/login?next=${encodeURIComponent(nextPath)}` : "/login");
  return user;
}

export async function requireRole(role: UserRole): Promise<SessionUser> {
  const user = await requireUser();
  if (!hasRole(user.profile?.role, role)) redirect("/dashboard?error=forbidden");
  return user;
}

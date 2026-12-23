-- Supabase only (not in the demo DB): the session reads the signed-in user's own profile with the anon key,
-- limited to that row by the policy "profiles: read own" (0008). The two new columns join the readable ones.
grant select (website_url, github_verified_at) on public.profiles to authenticated;

-- Custom SQL migration: the browser (Supabase anon key) gets only what it really uses.
--
-- The anon key is public, so anyone can call the Supabase API directly, past the app's own checks. Until now
-- a signed-in user could read every mentor's call link and all profiles, judges could read unsubmitted drafts,
-- and a profile could be changed without the app's validation. All of that goes through the server anyway.
-- Left for the browser: announcements (Realtime in the lobby) and reading your own profile (session.ts).

revoke all on all tables in schema public from anon, authenticated;
-- tables created by later migrations start closed too
alter default privileges in schema public revoke all on tables from anon, authenticated;

grant select on public.announcements to anon, authenticated;
grant select (id, full_name, avatar_url, bio, skills, linkedin_url, github_url, role, created_at, updated_at)
  on public.profiles to authenticated;

drop policy if exists "profiles: signed-in users can read" on public.profiles;
drop policy if exists "profiles: update own" on public.profiles;
drop policy if exists "profiles: read own" on public.profiles;
create policy "profiles: read own" on public.profiles
  for select to authenticated using (id = auth.uid());

-- sign-up metadata comes from the visitor: keep it within the limits the profile form has
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  avatar text := new.raw_user_meta_data ->> 'avatar_url';
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    coalesce(new.email, ''),
    left(trim(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name')), 80),
    case when avatar ~ '^https://' and length(avatar) <= 500 then avatar end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

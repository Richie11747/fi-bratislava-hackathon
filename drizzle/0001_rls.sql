-- Custom SQL migration: auth trigger, helper functions, grants and Row Level Security.
--
-- Access model:
--   * Server code (Drizzle, DATABASE_URL) connects as the owner and bypasses RLS; it guards every
--     mutation with lib/auth/session.ts checks. All writes go through server actions.
--   * Browser code (Supabase anon key + user JWT) is limited by the policies below: mostly read-only,
--     plus updating your own profile. This also governs Supabase Realtime.

-- ---------------------------------------------------------------- profile on sign-up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------- helpers (security definer → no RLS recursion)
create or replace function public.app_role()
returns public.user_role
language sql stable security definer set search_path = ''
as $$ select role from public.profiles where id = auth.uid() $$;

create or replace function public.is_staff()
returns boolean
language sql stable security definer set search_path = ''
as $$ select coalesce(public.app_role() in ('organizer', 'admin'), false) $$;

create or replace function public.hackathon_visible(h uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.hackathons where id = h and status <> 'draft') or public.is_staff() $$;

create or replace function public.is_team_member(t uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.team_members where team_id = t and user_id = auth.uid()) $$;

create or replace function public.is_team_leader(t uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.teams where id = t and leader_id = auth.uid()) $$;

create or replace function public.is_judge_for(h uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.is_staff()
      or exists (select 1 from public.judge_assignments where hackathon_id = h and judge_id = auth.uid())
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- ---------------------------------------------------------------- column-level grants
-- profiles: email is private; role can never be changed from the browser.
revoke select, insert, update, delete on public.profiles from anon, authenticated;
grant select (id, full_name, avatar_url, bio, skills, linkedin_url, github_url, role, created_at, updated_at)
  on public.profiles to authenticated;
grant update (full_name, avatar_url, bio, skills, linkedin_url, github_url) on public.profiles to authenticated;

-- teams: invite_code is a secret, only readable via the server.
revoke select, insert, update, delete on public.teams from anon, authenticated;
grant select (id, hackathon_id, category_id, name, description, logo_url, leader_id, looking_for_members, created_at, updated_at)
  on public.teams to anon, authenticated;

-- every other table: read-only from the browser (writes go through server actions)
revoke insert, update, delete on
  public.hackathons, public.categories, public.registrations, public.team_members, public.team_invites,
  public.join_requests, public.submissions, public.judging_criteria, public.judge_assignments, public.scores,
  public.results, public.announcements, public.schedule_items, public.mentor_slots, public.audit_log
  from anon, authenticated;

-- ---------------------------------------------------------------- enable RLS everywhere
alter table public.profiles enable row level security;
alter table public.hackathons enable row level security;
alter table public.categories enable row level security;
alter table public.registrations enable row level security;
alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.team_invites enable row level security;
alter table public.join_requests enable row level security;
alter table public.submissions enable row level security;
alter table public.judging_criteria enable row level security;
alter table public.judge_assignments enable row level security;
alter table public.scores enable row level security;
alter table public.results enable row level security;
alter table public.announcements enable row level security;
alter table public.schedule_items enable row level security;
alter table public.mentor_slots enable row level security;
alter table public.audit_log enable row level security;

-- ---------------------------------------------------------------- policies
-- profiles
create policy "profiles: signed-in users can read" on public.profiles
  for select to authenticated using (true);
create policy "profiles: update own" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- public hackathon content (anyone, once the hackathon is not a draft)
create policy "hackathons: read visible" on public.hackathons
  for select to anon, authenticated using (status <> 'draft' or public.is_staff());
create policy "categories: read visible" on public.categories
  for select to anon, authenticated using (public.hackathon_visible(hackathon_id));
create policy "judging_criteria: read visible" on public.judging_criteria
  for select to anon, authenticated using (public.hackathon_visible(hackathon_id));
create policy "schedule_items: read visible" on public.schedule_items
  for select to anon, authenticated using (public.hackathon_visible(hackathon_id));
create policy "announcements: read visible" on public.announcements
  for select to anon, authenticated using (public.hackathon_visible(hackathon_id));
create policy "results: read published" on public.results
  for select to anon, authenticated using (published_at is not null or public.is_staff());

-- teams & membership (team browsing is public)
create policy "teams: read visible" on public.teams
  for select to anon, authenticated using (public.hackathon_visible(hackathon_id));
create policy "team_members: read" on public.team_members
  for select to authenticated using (public.hackathon_visible(hackathon_id));
create policy "mentor_slots: read" on public.mentor_slots
  for select to authenticated using (public.hackathon_visible(hackathon_id));

-- private rows
create policy "registrations: own or staff" on public.registrations
  for select to authenticated using (user_id = auth.uid() or public.is_staff());
create policy "team_invites: team, invitee or staff" on public.team_invites
  for select to authenticated
  using (public.is_team_member(team_id) or lower(email) = lower(auth.jwt() ->> 'email') or public.is_staff());
create policy "join_requests: requester, leader or staff" on public.join_requests
  for select to authenticated using (user_id = auth.uid() or public.is_team_leader(team_id) or public.is_staff());
create policy "submissions: team, judges or staff" on public.submissions
  for select to authenticated using (public.is_team_member(team_id) or public.is_judge_for(hackathon_id));
create policy "judge_assignments: own or staff" on public.judge_assignments
  for select to authenticated using (judge_id = auth.uid() or public.is_staff());
create policy "scores: own judge rows or staff" on public.scores
  for select to authenticated using (judge_id = auth.uid() or public.is_staff());
create policy "audit_log: staff" on public.audit_log
  for select to authenticated using (public.is_staff());

-- ---------------------------------------------------------------- realtime
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.announcements;
  end if;
end $$;

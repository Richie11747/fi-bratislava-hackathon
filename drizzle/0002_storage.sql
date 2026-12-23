-- Custom SQL migration: private Storage bucket for pitch decks (PDF, max 20 MB).
-- No storage policies on purpose: only the server (service role) uploads and signs download URLs.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pitch-decks', 'pitch-decks', false, 20971520, array['application/pdf'])
on conflict (id) do nothing;

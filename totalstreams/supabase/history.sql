-- Every tracked song's total streams, once a day (see scripts/save-history.mjs). Run once in Supabase: SQL Editor,
-- New query, paste, Run. Nothing that's already there changes.

create table if not exists public.song_days (
  song_id text not null check (song_id ~ '^[A-Za-z0-9]{22}$'), -- Its ID on Spotify, like the two below
  day date not null,
  streams bigint not null check (streams > 0), -- All of them so far
  album_id text not null check (album_id ~ '^[A-Za-z0-9]{22}$'),
  artist_id text check (artist_id ~ '^[A-Za-z0-9]{22}$'),
  name text not null,
  artist text not null,
  checked timestamptz not null default now(),
  primary key (song_id, day)
);
create index if not exists song_days_by_day on public.song_days (day);

-- Anyone can read it. Only the daily update, with the secret key, can add to it.
alter table public.song_days enable row level security;
revoke all on public.song_days from public, anon, authenticated;
grant select on public.song_days to anon, authenticated;
grant select, insert, update on public.song_days to service_role;
drop policy if exists "Anyone can read song days" on public.song_days;
create policy "Anyone can read song days" on public.song_days for select to anon, authenticated using (true);

-- "Worth it" or "skip it" on Culture's videos. Run once in Supabase: SQL Editor, New query, paste, Run.
-- It only keeps how many people said each, never who. Nothing that's already there changes.

create table if not exists public.video_calls (
  video text primary key check (video ~ '^[A-Za-z0-9_-]{11}$'), -- Its ID on YouTube
  worth integer not null default 0,
  skip integer not null default 0,
  first_at timestamptz not null default now()
);
-- Nobody reaches the table itself, only the functions below.
alter table public.video_calls enable row level security;
revoke all on public.video_calls from public, anon, authenticated;

-- Adds one, and answers with the totals.
create or replace function public.call_video(which text, is_worth boolean) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  found_call public.video_calls;
begin
  if which is null or is_worth is null or which !~ '^[A-Za-z0-9_-]{11}$' then return null; end if;
  -- At most 200 different videos a day, so nobody can fill the database.
  if not exists (select 1 from public.video_calls where video = which) then
    if (select count(*) from public.video_calls where first_at > now() - interval '1 day') >= 200 then return null; end if;
    delete from public.video_calls where first_at < now() - interval '90 days';
    insert into public.video_calls (video) values (which) on conflict do nothing;
  end if;
  update public.video_calls set
    worth = worth + case when is_worth and worth < 1000000000 then 1 else 0 end,
    skip = skip + case when not is_worth and skip < 1000000000 then 1 else 0 end
  where video = which returning * into found_call;
  return jsonb_build_object('worth', found_call.worth, 'skip', found_call.skip);
end $$;

-- { video: { worth, skip } } for up to ten videos.
create or replace function public.see_calls(which text[]) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(video, jsonb_build_object('worth', worth, 'skip', skip)), '{}'::jsonb)
  from public.video_calls where video = any (which[1:10]);
$$;

revoke all on function public.call_video(text, boolean), public.see_calls(text[]) from public;
grant execute on function public.call_video(text, boolean), public.see_calls(text[]) to anon, authenticated;

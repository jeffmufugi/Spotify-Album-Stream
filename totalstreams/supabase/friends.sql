-- Friends for the YOU page. Run once in Supabase after setup.sql: SQL Editor, New query, paste, Run.
-- Two people become friends when one opens the other's invite link and says yes. Friends see each other's
-- name and the artists they follow, and nothing else. Emails, songs, playlists and shows are never read here.

create table public.invites (
  code text primary key default replace(gen_random_uuid()::text, '-', ''),
  user_id uuid not null unique references public.profiles (id) on delete cascade -- One link each
);

create table public.friends (
  a uuid not null references public.profiles (id) on delete cascade,
  b uuid not null references public.profiles (id) on delete cascade,
  since timestamptz not null default now(),
  primary key (a, b),
  check (a < b) -- One row for the two of them
);
create index friends_b on public.friends (b);

-- Nobody reaches the tables themselves, only the functions below.
alter table public.invites enable row level security;
alter table public.friends enable row level security;
revoke all on public.invites, public.friends from public, anon, authenticated;

-- The caller's own link. With `renew`, the old one stops working.
create function public.my_invite(renew boolean default false) returns text language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  found_code text;
begin
  if me is null then raise exception 'Sign in first'; end if;
  if renew then delete from public.invites where user_id = me; end if;
  insert into public.invites (user_id) values (me) on conflict (user_id) do nothing;
  select code into found_code from public.invites where user_id = me;
  return found_code;
end $$;

-- Whose link it is, for the page it opens. Null when the link doesn't work.
create function public.see_invite(invite text) returns text language sql stable security definer set search_path = '' as $$
  select p.name from public.invites i join public.profiles p on p.id = i.user_id where i.code = invite;
$$;

create function public.accept_invite(invite text) returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  other uuid;
begin
  if me is null then raise exception 'Sign in first'; end if;
  select user_id into other from public.invites where code = invite;
  if other is null then raise exception 'This link does not work'; end if;
  if other = me then raise exception 'This is your own link'; end if;
  if exists (select 1 from unnest(array[me, other]) person where (select count(*) from public.friends where person in (a, b)) >= 100) then
    raise exception 'Too many friends';
  end if;
  insert into public.friends (a, b) values (least(me, other), greatest(me, other)) on conflict do nothing;
end $$;

-- The caller's friends: their name and up to 60 of the artists they follow.
create function public.my_friends() returns table (id uuid, name text, artists jsonb, since timestamptz) language sql stable security definer set search_path = '' as $$
  select p.id, p.name, coalesce((
      select jsonb_agg(jsonb_build_object('id', left(artist ->> 'id', 22), 'name', left(artist ->> 'name', 100), 'image', left(artist ->> 'image', 200)) order by place)
      from jsonb_array_elements(case when jsonb_typeof(p.data -> 'artists') = 'array' then p.data -> 'artists' else '[]'::jsonb end) with ordinality as list (artist, place)
      where place <= 60
    ), '[]'::jsonb), f.since
  from public.friends f
  join public.profiles p on p.id = case when f.a = (select auth.uid()) then f.b else f.a end
  where (select auth.uid()) in (f.a, f.b)
  order by f.since desc;
$$;

-- Ends it for both. The caller's link stops working too, so the other person can't come back with it.
create function public.remove_friend(friend uuid) returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'Sign in first'; end if;
  delete from public.friends where a = least(me, friend) and b = greatest(me, friend);
  if found then delete from public.invites where user_id = me; end if;
end $$;

revoke execute on function public.my_invite(boolean), public.see_invite(text), public.accept_invite(text), public.my_friends(), public.remove_friend(uuid) from public, anon, authenticated;
grant execute on function public.my_invite(boolean), public.accept_invite(text), public.my_friends(), public.remove_friend(uuid) to authenticated;
grant execute on function public.see_invite(text) to anon, authenticated; -- The person invited may not have an account yet

-- Usage counts and the admin page. Run once in Supabase after setup.sql and friends.sql: SQL Editor, New query, paste, Run.
-- Then make yourself an admin, with the email you sign in with (don't save it in this file, which is public):
--   insert into public.admins select id from auth.users where email = 'you@example.com';

create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

-- How often each thing happened on each day. There's nothing in it about who did it.
create table public.counts (
  day date not null default (now() at time zone 'America/New_York')::date,
  kind text not null,
  item text not null,
  label text not null default '',
  n integer not null default 1,
  primary key (day, kind, item)
);

-- Nobody reaches the tables themselves, only the functions below.
alter table public.admins enable row level security;
alter table public.counts enable row level security;
revoke all on public.admins, public.counts from public, anon, authenticated;

-- Adds one to each thing on a short list from the site: [{ kind, item, label }]. Anything unexpected is skipped.
create function public.count_use(events jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'America/New_York')::date;
  event jsonb;
  k text;
  i text;
begin
  if jsonb_typeof(events) is distinct from 'array' or jsonb_array_length(events) > 10 then return; end if;
  for event in select value from jsonb_array_elements(events) loop
    k := event ->> 'kind';
    i := event ->> 'item';
    continue when k is null or i is null or not case k
      when 'visit' then i in ('all', 'new')
      when 'device' then i in ('phone', 'computer')
      when 'page' then i in ('discover', 'culture', 'you', 'versus', 'search', 'album', 'artist', 'playlists', 'match', 'friend', 'privacy', 'game')
      when 'open' then i in ('culture', 'story', 'video', 'podcast')
      when 'seen' then i in ('top', 'artists', 'game', 'lane', 'race', 'year', 'numbers', 'comebacks', 'tour', 'new', 'charts', 'talk', 'song', 'watch', 'listen', 'headlines') -- The parts of Discover and Culture (see src/Part.jsx)
      when 'used' then i in ('top', 'artists', 'game', 'lane', 'race', 'year', 'numbers', 'comebacks', 'tour', 'new', 'charts', 'talk', 'song', 'watch', 'listen', 'headlines')
      when 'source' then i ~ '^[a-z0-9.-]{3,60}$'
      when 'album' then i ~ '^[A-Za-z0-9]{22}$'
      when 'artist' then i ~ '^[A-Za-z0-9]{22}$'
      when 'play' then i ~ '^[A-Za-z0-9._:-]{1,60}$'
      else false end;
    update public.counts set n = n + 1 where day = today and kind = k and item = i and n < 1000000000;
    -- At most 1,000 different things of a kind a day, so nobody can fill the database.
    if not found and (select count(*) from public.counts where day = today and kind = k) < 1000 then
      insert into public.counts (day, kind, item, label) values (today, k, i, left(coalesce(event ->> 'label', ''), 160))
      on conflict (day, kind, item) do update set n = public.counts.n + 1;
    end if;
  end loop;
end $$;

create function public.is_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;

-- Everything on the admin page for the last `days` days, today included. Accounts are only counted here.
create function public.admin_stats(days integer default 30) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'America/New_York')::date;
  first date;
  before date;
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  days := least(greatest(coalesce(days, 30), 1), 365);
  first := today - days + 1;
  before := first - days;
  return jsonb_build_object(
    'since', (select min(day) from public.counts),
    'daily', (
      select jsonb_agg(jsonb_build_object('day', d.day::date, 'visits', coalesce(c.visits, 0), 'fresh', coalesce(c.fresh, 0), 'views', coalesce(c.views, 0), 'plays', coalesce(c.plays, 0)) order by d.day)
      from generate_series(first::timestamp, today::timestamp, interval '1 day') as d (day)
      left join (
        select day,
          sum(n) filter (where kind = 'visit' and item = 'all') as visits,
          sum(n) filter (where kind = 'visit' and item = 'new') as fresh,
          sum(n) filter (where kind = 'page') as views,
          sum(n) filter (where kind = 'play') as plays
        from public.counts where day >= first group by day
      ) c on c.day = d.day::date
    ),
    'before', (
      select jsonb_build_object(
        'visits', coalesce(sum(n) filter (where kind = 'visit' and item = 'all'), 0),
        'fresh', coalesce(sum(n) filter (where kind = 'visit' and item = 'new'), 0),
        'views', coalesce(sum(n) filter (where kind = 'page'), 0),
        'plays', coalesce(sum(n) filter (where kind = 'play'), 0))
      from public.counts where day >= before and day < first
    ),
    'top', (
      select coalesce(jsonb_object_agg(kind, list), '{}'::jsonb) from (
        select kind, jsonb_agg(jsonb_build_object('item', item, 'label', label, 'n', total) order by total desc, item) as list
        from (
          select kind, min(item) as item, max(label) as label, sum(n) as total, row_number() over (partition by kind order by sum(n) desc, min(item)) as place
          from public.counts where day >= first and kind <> 'visit'
          group by kind, case when kind = 'play' and label <> '' then label else item end -- A song can have a Spotify and an Apple ID
        ) ranked where place <= 11 group by kind
      ) kinds
    ),
    'accounts', jsonb_build_object(
      'total', (select count(*) from auth.users where email_confirmed_at is not null),
      'fresh', (select count(*) from auth.users where email_confirmed_at is not null and (created_at at time zone 'America/New_York')::date >= first),
      'active', (select count(*) from public.profiles where (updated_at at time zone 'America/New_York')::date >= first),
      'friendships', (select count(*) from public.friends)
    ),
    'followed', (
      select coalesce(jsonb_agg(jsonb_build_object('item', item, 'label', label, 'n', n) order by n desc, item), '[]'::jsonb) from (
        select left(artist ->> 'id', 22) as item, max(left(artist ->> 'name', 100)) as label, count(distinct p.id) as n
        from public.profiles p, jsonb_array_elements(case when jsonb_typeof(p.data -> 'artists') = 'array' then p.data -> 'artists' else '[]'::jsonb end) artist
        where artist ->> 'id' ~ '^[A-Za-z0-9]{22}$' group by 1 order by n desc, item limit 10
      ) popular
    ),
    'size', pg_database_size(current_database())
  );
end $$;

revoke execute on function public.count_use(jsonb), public.is_admin(), public.admin_stats(integer) from public, anon, authenticated;
grant execute on function public.count_use(jsonb) to anon, authenticated;
grant execute on function public.is_admin(), public.admin_stats(integer) to authenticated;

-- Who has an account, the newest first: their email, name, dates and how much they saved. Not what they saved.
create function public.admin_accounts() returns table (
  id uuid, email text, name text, joined timestamptz, seen timestamptz, saved timestamptz, finished boolean, artists bigint, songs bigint, playlists bigint, shows bigint, friends bigint
) language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  return query
    select u.id, u.email::text, coalesce(p.name, ''), u.created_at, u.last_sign_in_at, p.updated_at, u.email_confirmed_at is not null,
      (select count(*) from jsonb_path_query(p.data, '$.artists[*]')),
      (select count(distinct song ->> 'id') from jsonb_path_query(p.data, '$.playlists[*].songs[*]') song),
      (select count(*) from jsonb_path_query(p.data, '$.playlists[*]')),
      (select count(*) from jsonb_path_query(p.data, '$.shows[*]')),
      (select count(*) from public.friends f where u.id in (f.a, f.b))
    from auth.users u left join public.profiles p on p.id = u.id
    order by u.created_at desc limit 500;
end $$;

revoke execute on function public.admin_accounts() from public, anon, authenticated;
grant execute on function public.admin_accounts() to authenticated;

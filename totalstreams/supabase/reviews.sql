-- Album ratings and reviews. Run once in Supabase after setup.sql, friends.sql and admin.sql: SQL Editor, New query, paste, Run.
-- Reviews are public, with their writer's username. Emails and account names are never read here.
-- It only adds new tables and functions, and changes nothing that's already there.

create table public.members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  handle text not null unique check (handle ~ '^[a-z0-9_]{3,20}$'),
  banned boolean not null default false,
  hour timestamptz not null default now(), -- With `spent`, how much they did in the last hour
  spent integer not null default 0
);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.members (user_id) on delete cascade,
  album text not null check (album ~ '^[A-Za-z0-9]{22}/.' and char_length(album) <= 150), -- The artist's ID and the title, so every edition is one
  info jsonb not null, -- The album's name, artist and cover, for the writer's own page
  stars smallint not null check (stars between 1 and 10), -- In halves
  words text not null default '' check (char_length(words) <= 600),
  state text not null default 'ok' check (state in ('ok', 'hidden', 'checked')), -- Checked ones aren't hidden by reports again
  created_at timestamptz not null default now(),
  written_at timestamptz, -- When it first got words
  unique (user_id, album)
);
create index reviews_album on public.reviews (album, written_at desc);

create table public.reports (
  review_id uuid not null references public.reviews (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  why text not null check (why in ('hate', 'spam', 'other')),
  created_at timestamptz not null default now(),
  primary key (review_id, user_id)
);
create index reports_user on public.reports (user_id);

create table public.blocked_words (word text primary key check (word ~ '^[a-z0-9 ]{2,40}$'));

-- Nobody reaches the tables themselves, only the functions below.
alter table public.members enable row level security;
alter table public.reviews enable row level security;
alter table public.reports enable row level security;
alter table public.blocked_words enable row level security;
revoke all on public.members, public.reviews, public.reports, public.blocked_words from public, anon, authenticated;

-- Lowercase, with the signs people swap for letters put back.
create function public.plain_words(said text) returns text language sql immutable set search_path = '' as $$
  select translate(lower(said), '013457@$áàâäãåéèêëíìîïóòôöõúùûüñç', 'oieastasaaaaaaeeeeiiiiooooouuuunc');
$$;

-- Why something can't be posted, or null when it can.
create function public.post_problem(said text) returns text language sql stable security definer set search_path = '' as $$
  select case
    when said ~* 'https?://|www\.|[a-z0-9-]\.(com|net|org|io|co|me|ly|gg|xyz|ru|tv|app|link|shop|site)\M' then 'Links aren''t allowed in reviews.'
    when exists (select 1 from public.blocked_words where public.plain_words(said) ~ ('\m' || word || '(e?s)?\M')) then 'That has a word we don''t allow here.'
  end;
$$;

-- Counts what someone does, so nobody floods the site: 100 ratings an hour, or 20 reviews.
create function public.spend(cost integer) returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  member public.members;
begin
  select * into member from public.members where user_id = me for update;
  if member.user_id is null then raise exception 'Pick a username first.'; end if;
  if member.banned then raise exception 'You can''t post reviews anymore.'; end if;
  if member.hour < now() - interval '1 hour' then
    update public.members set hour = now(), spent = cost where user_id = me;
  elsif member.spent + cost > 100 then
    raise exception 'That''s a lot at once. Try again in a bit.';
  else
    update public.members set spent = spent + cost where user_id = me;
  end if;
end $$;

-- The caller's username, new or changed.
create function public.claim_handle(wanted text) returns text language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'Sign in first.'; end if;
  wanted := lower(trim(wanted));
  if wanted is null or wanted !~ '^[a-z0-9_]{3,20}$' then raise exception 'Use 3 to 20 letters, numbers or _.'; end if;
  if wanted ~ 'admin|euphonia|moderator|^sample_' then raise exception 'That username is taken.'; end if;
  if exists (select 1 from public.blocked_words where position(replace(word, ' ', '') in replace(public.plain_words(wanted), '_', '')) > 0) then
    raise exception 'Pick another username.';
  end if;
  if exists (select 1 from public.members where user_id = me) then perform public.spend(20); end if;
  begin
    insert into public.members (user_id, handle) values (me, wanted) on conflict (user_id) do update set handle = excluded.handle;
  exception when unique_violation then
    raise exception 'That username is taken.';
  end;
  return wanted;
end $$;

-- One album's ratings, the caller's own, and six reviews from before a time, the newest first.
create function public.see_reviews(album text, before timestamptz default null) returns jsonb language sql stable security definer set search_path = '' as $$
  with rated as (
    select r.*, m.handle from public.reviews r join public.members m on m.user_id = r.user_id
    where r.album = see_reviews.album and not m.banned
  ), counted as (
    select s.stars, count(r.id)::integer as n from generate_series(1, 10) as s (stars) left join rated r on r.stars = s.stars group by s.stars
  ), written as (
    select * from rated where words <> '' and state <> 'hidden' and user_id is distinct from (select auth.uid())
  ), page as (
    select * from written where before is null or written_at < before order by written_at desc limit 7 -- One more, to know if there are more
  ), shown as (
    select * from page order by written_at desc limit 6
  )
  select jsonb_build_object(
    'handle', (select handle from public.members where user_id = (select auth.uid())),
    'mine', (select jsonb_build_object('stars', r.stars, 'words', r.words, 'at', coalesce(r.written_at, r.created_at)) from public.reviews r where r.album = see_reviews.album and r.user_id = (select auth.uid())),
    'count', (select count(*) from rated),
    'average', (select round(avg(stars), 2) from rated),
    'spread', (select jsonb_agg(n order by stars) from counted),
    'written', (select count(*) from written),
    'reviews', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', id, 'handle', handle, 'stars', stars, 'words', words, 'at', written_at,
        'reported', exists (select 1 from public.reports p where p.review_id = shown.id and p.user_id = (select auth.uid()))
      ) order by written_at desc), '[]'::jsonb) from shown),
    'more', (select count(*) > 6 from page)
  );
$$;

create function public.save_review(album text, info jsonb, stars integer, words text default '') returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  said text := trim(regexp_replace(regexp_replace(coalesce(words, ''), '[\u0001-\u0008\u200b-\u200f\u202a-\u202e\u2066-\u2069]', '', 'g'), '\n{3,}', E'\n\n', 'g'));
  had text;
  problem text;
begin
  if me is null then raise exception 'Sign in first.'; end if;
  if stars is null or stars not between 1 and 10 then raise exception 'Pick a rating first.'; end if;
  if char_length(said) > 600 then raise exception 'Keep it under 600 letters.'; end if;
  if album is null or album !~ '^[A-Za-z0-9]{22}/.' or char_length(album) > 150 then raise exception 'That album can''t be rated.'; end if;
  select r.words into had from public.reviews r where r.user_id = me and r.album = save_review.album;
  perform public.spend(case when said <> '' and said is distinct from had then 5 else 1 end);
  problem := public.post_problem(said);
  if problem is not null then raise exception '%', problem; end if;
  insert into public.reviews as r (user_id, album, info, stars, words, written_at) values (
    me, save_review.album,
    jsonb_build_object(
      'albumId', substring(info ->> 'albumId' from '^[A-Za-z0-9]{22}$'),
      'name', left(info ->> 'name', 200),
      'artist', left(info ->> 'artist', 100),
      'artistId', substring(info ->> 'artistId' from '^[A-Za-z0-9]{22}$'),
      'image', substring(info ->> 'image' from '^https://i\.scdn\.co/image/[a-z0-9]{40}$')
    ),
    save_review.stars, said, case when said <> '' then now() end
  )
  on conflict on constraint reviews_user_id_album_key do update set
    stars = excluded.stars,
    words = excluded.words,
    info = excluded.info,
    written_at = case when excluded.words <> '' then coalesce(r.written_at, now()) end,
    state = case when r.state = 'checked' and r.words <> excluded.words then 'ok' else r.state end; -- New words can be reported again. Hidden ones stay hidden.
end $$;

create function public.remove_review(album text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  -- One that was hidden keeps its place without its words, so it can't be posted again fresh.
  update public.reviews r set words = '', written_at = null where r.user_id = auth.uid() and r.album = remove_review.album and r.state = 'hidden';
  delete from public.reviews r where r.user_id = auth.uid() and r.album = remove_review.album and r.state <> 'hidden';
end $$;

-- Three people reporting a review hides it until an admin has looked. Each person counts once.
create function public.report_review(review uuid, why text) returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'Sign in first.'; end if;
  if why is null or why not in ('hate', 'spam', 'other') then raise exception 'Pick a reason.'; end if;
  if (select count(*) from public.reports p where p.user_id = me and p.created_at > now() - interval '1 day') >= 20 then raise exception 'That''s a lot at once. Try again tomorrow.'; end if;
  insert into public.reports (review_id, user_id, why)
    select r.id, me, report_review.why from public.reviews r where r.id = review and r.user_id <> me and r.words <> ''
    on conflict do nothing;
  update public.reviews r set state = 'hidden' where r.id = review and r.state = 'ok' and (select count(*) from public.reports p where p.review_id = review) >= 3;
end $$;

-- For the admin page: reported reviews nobody has decided on, with the hidden ones, the most reported first.
create function public.admin_reviews() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  return jsonb_build_object(
    'reported', (
      select coalesce(jsonb_agg(to_jsonb(list) order by list.reports desc, list.at desc), '[]'::jsonb) from (
        select r.id, m.handle, m.banned, r.stars, r.words, r.info ->> 'name' as album, r.info ->> 'artist' as artist, r.written_at as at, r.state,
          (select count(*) from public.reports p where p.review_id = r.id) as reports,
          (select coalesce(jsonb_agg(distinct p.why), '[]'::jsonb) from public.reports p where p.review_id = r.id) as why
        from public.reviews r join public.members m on m.user_id = r.user_id
        where r.words <> '' and (r.state = 'hidden' or (r.state = 'ok' and exists (select 1 from public.reports p where p.review_id = r.id)))
        order by reports desc, r.written_at desc limit 100
      ) list
    ),
    'banned', (select coalesce(jsonb_agg(handle order by handle), '[]'::jsonb) from public.members where banned),
    'words', (select coalesce(jsonb_agg(word order by word), '[]'::jsonb) from public.blocked_words),
    'total', (select count(*) from public.reviews),
    'written', (select count(*) from public.reviews where words <> '')
  );
end $$;

create function public.admin_judge(review uuid, verdict text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  if verdict is null or verdict not in ('hidden', 'checked') then raise exception 'Hide it or keep it.'; end if;
  update public.reviews set state = verdict where id = review;
end $$;

create function public.admin_ban(handle text, banned boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  update public.members m set banned = coalesce(admin_ban.banned, false) where m.handle = admin_ban.handle and m.user_id <> auth.uid();
end $$;

-- Replaces the whole list.
create function public.admin_words(words jsonb) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  if jsonb_typeof(words) is distinct from 'array' or jsonb_array_length(words) > 500 then raise exception 'That list is too long.'; end if;
  if exists (select 1 from jsonb_array_elements_text(words) w where public.plain_words(w) !~ '^[a-z0-9 ]{2,40}$') then raise exception 'Use plain words of 2 to 40 letters.'; end if;
  delete from public.blocked_words where true;
  insert into public.blocked_words (word) select distinct public.plain_words(w) from jsonb_array_elements_text(words) w;
end $$;

revoke execute on function public.plain_words(text), public.post_problem(text), public.spend(integer), public.claim_handle(text), public.see_reviews(text, timestamptz),
  public.save_review(text, jsonb, integer, text), public.remove_review(text), public.report_review(uuid, text),
  public.admin_reviews(), public.admin_judge(uuid, text), public.admin_ban(text, boolean), public.admin_words(jsonb) from public, anon, authenticated;
grant execute on function public.see_reviews(text, timestamptz) to anon, authenticated; -- Anyone can read
grant execute on function public.claim_handle(text), public.save_review(text, jsonb, integer, text), public.remove_review(text), public.report_review(uuid, text),
  public.admin_reviews(), public.admin_judge(uuid, text), public.admin_ban(text, boolean), public.admin_words(jsonb) to authenticated;

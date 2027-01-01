-- Small local shows and parties, picked by hand on the admin page. Run once in Supabase after admin.sql: SQL Editor,
-- New query, paste, Run. Nothing that's already there changes. Only add events that are public.

create table if not exists public.local_events (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 120),
  url text not null unique check (url ~ '^https://[^\s"<>]+$' and char_length(url) <= 500),
  at timestamp not null, -- At the venue
  venue text not null check (char_length(venue) between 1 and 100), -- Or only the neighborhood
  city text not null check (char_length(city) between 1 and 60), -- One of the names in src/events.js
  price numeric(7, 2) check (price >= 0), -- 0 is free, and empty is unknown
  kind text not null check (kind in ('party', 'show')),
  added_at timestamptz not null default now()
);
-- Nobody reaches the table itself, only the functions below.
alter table public.local_events enable row level security;
revoke all on public.local_events from public, anon, authenticated;

create or replace function public.event_json(e public.local_events) returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_strip_nulls(jsonb_build_object('id', e.id, 'title', e.title, 'url', e.url, 'at', to_char(e.at, 'YYYY-MM-DD"T"HH24:MI'), 'venue', e.venue, 'city', e.city, 'price', e.price, 'kind', e.kind));
$$;

-- What's ahead near a city, for anyone. The site itself leaves out what has started, by the visitor's own clock.
create or replace function public.see_events(near text) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(public.event_json(e) order by e.at), '[]'::jsonb) from (
    select * from public.local_events where city = near and at > (now() at time zone 'UTC') - interval '1 day' order by at limit 50
  ) e;
$$;

create or replace function public.admin_events() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  return (select coalesce(jsonb_agg(public.event_json(e) order by e.at), '[]'::jsonb) from public.local_events e where e.at > (now() at time zone 'UTC') - interval '1 day');
end $$;

-- Adds an event, or changes the one with the same link. Clears out the ones long past.
create or replace function public.admin_add_event(event jsonb) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  delete from public.local_events where at < now() - interval '30 days';
  insert into public.local_events (title, url, at, venue, city, price, kind)
  values (trim(event ->> 'title'), trim(event ->> 'url'), (event ->> 'at')::timestamp, trim(event ->> 'venue'), event ->> 'city', (event ->> 'price')::numeric, event ->> 'kind')
  on conflict (url) do update set title = excluded.title, at = excluded.at, venue = excluded.venue, city = excluded.city, price = excluded.price, kind = excluded.kind;
exception when check_violation or not_null_violation or invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
  raise exception 'Check the link, day and price, and fill in the rest.';
end $$;

create or replace function public.admin_remove_event(event uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  delete from public.local_events where id = event;
end $$;

revoke all on function public.event_json(public.local_events), public.see_events(text), public.admin_events(), public.admin_add_event(jsonb), public.admin_remove_event(uuid) from public, anon, authenticated;
grant execute on function public.see_events(text) to anon, authenticated;
grant execute on function public.admin_events(), public.admin_add_event(jsonb), public.admin_remove_event(uuid) to authenticated;

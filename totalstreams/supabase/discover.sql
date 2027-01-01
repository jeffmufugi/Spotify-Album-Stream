-- Counts which parts of Discover and Culture are seen and used, for the admin page. Run once in Supabase if admin.sql was run
-- before it had these: SQL Editor, New query, paste, Run. It only replaces the function that counts, and keeps every count.

create or replace function public.count_use(events jsonb) returns void language plpgsql security definer set search_path = '' as $$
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

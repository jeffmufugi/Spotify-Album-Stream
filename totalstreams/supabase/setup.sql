-- Accounts for the YOU page. Run once in Supabase: SQL Editor, New query, paste, Run.
-- An account is a name and what its owner kept. Emails stay in Supabase's own sign-in table.

create table public.profiles (
  id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  name text not null default '' check (char_length(name) <= 24),
  data jsonb not null default '{}'::jsonb check (octet_length(data::text) <= 1000000),
  rev integer not null default 1, -- Goes up with every save, so two devices never overwrite each other
  updated_at timestamptz not null default now()
);

-- Everyone can reach their own row and nobody else's.
alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select, insert, update on public.profiles to authenticated;

create policy "Read your own" on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "Create your own" on public.profiles for insert to authenticated with check ((select auth.uid()) = id);
create policy "Change your own" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- Deletes the account of whoever calls it, with its email and everything it kept.
create function public.delete_account() returns void language sql security definer set search_path = '' as $$
  delete from auth.users where id = (select auth.uid());
$$;
revoke execute on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;

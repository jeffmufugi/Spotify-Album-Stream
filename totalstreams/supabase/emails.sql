-- A log of the sign-in emails, for the admin page. Run once in Supabase after admin.sql: SQL Editor, New query, paste, Run.
-- It keeps who got one, when, and whether they signed in with it. Never the code: Supabase only keeps a scrambled
-- copy of that, and nobody, admins included, should be able to see one, as it's as good as a password.

create table public.sent_emails (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade, -- Goes with the account
  kind text not null check (kind in ('first', 'sign-in')),
  sent_at timestamptz not null,
  used_at timestamptz
);
create index on public.sent_emails (user_id, sent_at desc);
create index on public.sent_emails (sent_at desc);

-- Nobody reaches the table itself, only the function below.
alter table public.sent_emails enable row level security;
revoke all on public.sent_emails from public, anon, authenticated;

-- Supabase notes the time on the account once its email service took the email, and again when someone signs in.
create function public.log_email() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.confirmation_sent_at is distinct from old.confirmation_sent_at and new.confirmation_sent_at is not null then
    insert into public.sent_emails (user_id, kind, sent_at) values (new.id, 'first', new.confirmation_sent_at);
    delete from public.sent_emails where sent_at < now() - interval '90 days';
  end if;
  if new.recovery_sent_at is distinct from old.recovery_sent_at and new.recovery_sent_at is not null then
    insert into public.sent_emails (user_id, kind, sent_at) values (new.id, 'sign-in', new.recovery_sent_at);
    delete from public.sent_emails where sent_at < now() - interval '90 days';
  end if;
  -- Only the newest code works, so that's the one they used.
  if new.last_sign_in_at is distinct from old.last_sign_in_at and new.last_sign_in_at is not null then
    update public.sent_emails set used_at = new.last_sign_in_at
    where used_at is null and id = (
      select e.id from public.sent_emails e where e.user_id = new.id and e.sent_at > now() - interval '1 day' order by e.sent_at desc, e.id desc limit 1
    );
  end if;
  return null;
exception when others then
  raise warning 'Email log: %', sqlerrm; -- The log must never keep anyone from signing in
  return null;
end $$;
revoke execute on function public.log_email() from public, anon, authenticated;

create trigger log_email after update on auth.users for each row execute function public.log_email();

-- The last email of each kind that accounts got before this log started.
insert into public.sent_emails (user_id, kind, sent_at, used_at)
select u.id, e.kind, e.sent_at, case when u.last_sign_in_at between e.sent_at and e.sent_at + interval '1 day' then u.last_sign_in_at end
from auth.users u cross join lateral (values ('first', u.confirmation_sent_at), ('sign-in', u.recovery_sent_at)) as e (kind, sent_at)
where e.sent_at > now() - interval '90 days';

-- The newest 500, with whose they are.
create function public.admin_emails() returns table (id bigint, user_id uuid, email text, kind text, sent_at timestamptz, used_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  return query
    select e.id, e.user_id, u.email::text, e.kind, e.sent_at, e.used_at
    from public.sent_emails e join auth.users u on u.id = e.user_id
    where e.sent_at > now() - interval '90 days'
    order by e.sent_at desc, e.id desc limit 500;
end $$;
revoke execute on function public.admin_emails() from public, anon, authenticated;
grant execute on function public.admin_emails() to authenticated;

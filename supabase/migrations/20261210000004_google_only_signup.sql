-- New accounts can only be created through "Continue with Google".
--
-- Why: Google has already checked that the person owns the Gmail address, so nobody can
-- create an account with someone else's email. After that first Google sign-in the person
-- may set a password and sign in with Gmail + password too (the app does that with
-- supabase.auth.updateUser). This rule only stops NEW accounts made with email/password
-- (or phone); accounts that already exist keep working.
--
-- Note: this also blocks "Add user" in the Supabase dashboard. To add someone, ask them
-- to use Continue with Google.

create or replace function public.only_google_signups()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if coalesce(new.raw_app_meta_data ->> 'provider', '') in ('email', 'phone') then
    raise exception 'New accounts must be created with Continue with Google'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

-- Nobody calls this directly; it only runs as a trigger.
revoke all on function public.only_google_signups() from public, anon, authenticated;

drop trigger if exists only_google_signups on auth.users;
create trigger only_google_signups
  before insert on auth.users
  for each row execute function public.only_google_signups();

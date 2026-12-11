-- Security hardening.
--
-- Row Level Security already makes every row private to its owner.
-- This migration also makes sure a record can only LINK to records of the
-- same owner (e.g. an expense can't point at someone else's project, a tag
-- can't be put on someone else's contact), even if their id were known.

-- Checks pairs of (column, table) given as trigger arguments.
create or replace function public.check_same_owner()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  i int := 0;
  col text;
  tbl text;
  ref uuid;
  ok boolean;
begin
  while i < tg_nargs loop
    col := tg_argv[i];
    tbl := tg_argv[i + 1];
    execute format('select ($1).%I', col) into ref using new;
    if ref is not null then
      execute format('select exists (select 1 from public.%I where id = $1 and user_id = $2)', tbl)
        into ok using ref, new.user_id;
      if not ok then
        raise exception 'Linked record not found (%.%)', tbl, col using errcode = '23503';
      end if;
    end if;
    i := i + 2;
  end loop;
  return new;
end;
$$;

create trigger owner_check before insert or update of project_id on public.events
  for each row execute function public.check_same_owner('project_id', 'projects');
create trigger owner_check before insert or update of event_id on public.event_outcomes
  for each row execute function public.check_same_owner('event_id', 'events');
create trigger owner_check before insert or update of category_id, project_id, event_id on public.expenses
  for each row execute function public.check_same_owner('category_id', 'categories', 'project_id', 'projects', 'event_id', 'events');
create trigger owner_check before insert or update of project_id on public.incomes
  for each row execute function public.check_same_owner('project_id', 'projects');
create trigger owner_check before insert or update of met_at_event_id on public.contacts
  for each row execute function public.check_same_owner('met_at_event_id', 'events');
create trigger owner_check before insert or update of contact_id on public.interactions
  for each row execute function public.check_same_owner('contact_id', 'contacts');

-- Tags: the tag and the tagged record must both be yours.
create or replace function public.check_entity_tag_owner()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  tbl text;
  ok boolean;
begin
  if not exists (select 1 from public.tags where id = new.tag_id and user_id = new.user_id) then
    raise exception 'Linked record not found (tags)' using errcode = '23503';
  end if;
  tbl := case new.entity_type
    when 'project' then 'projects'
    when 'expense' then 'expenses'
    when 'income' then 'incomes'
    when 'event' then 'events'
    when 'contact' then 'contacts'
  end;
  execute format('select exists (select 1 from public.%I where id = $1 and user_id = $2)', tbl)
    into ok using new.entity_id, new.user_id;
  if not ok then
    raise exception 'Linked record not found (%)', tbl using errcode = '23503';
  end if;
  return new;
end;
$$;

create trigger owner_check before insert or update on public.entity_tags
  for each row execute function public.check_entity_tag_owner();

-- These helpers are only for triggers: nobody calls them directly.
revoke execute on function public.check_same_owner() from public, anon, authenticated;
revoke execute on function public.check_entity_tag_owner() from public, anon, authenticated;

-- user_id can never be moved to another person (RLS already blocks this; belt and braces).
create or replace function public.keep_user_id()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.user_id is distinct from old.user_id then
    raise exception 'user_id cannot be changed' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke execute on function public.keep_user_id() from public, anon, authenticated;

do $$
declare
  t text;
begin
  foreach t in array array[
    'projects', 'categories', 'events', 'event_outcomes', 'expenses', 'incomes',
    'contacts', 'interactions', 'tags', 'entity_tags', 'activity_log', 'settings'
  ]
  loop
    execute format(
      'create trigger keep_user_id before update of user_id on public.%I
         for each row execute function public.keep_user_id()', t);
  end loop;
end;
$$;

-- Signed-out visitors (anon) get no table access at all, not even empty reads.
revoke all on all tables in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;

-- Trigger-only helpers: nobody needs to call them directly.
-- (rls_auto_enable is Supabase's helper that switches RLS on for new tables; it keeps working.)
revoke execute on function public.set_updated_at() from public, anon, authenticated;
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end $$;

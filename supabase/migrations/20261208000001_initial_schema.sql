-- Business Activity Tracker — initial database schema.
-- Run once in Supabase: Dashboard → SQL Editor → paste this whole file → Run.
--
-- Every table has: id, user_id, created_at, updated_at, is_sample,
-- and Row Level Security so each signed-in user only ever sees their own rows.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Helper: keep updated_at current on every UPDATE
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_sample boolean not null default false,
  name text not null check (length(trim(name)) > 0),
  client_org text,
  budget_inr numeric(12, 2) check (budget_inr is null or budget_inr >= 0),
  status text not null default 'Active'
    check (status in ('Planned', 'Active', 'On hold', 'Done')),
  notes text
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_sample boolean not null default false,
  name text not null check (length(trim(name)) > 0),
  colour text not null default '#6B6258',
  unique (user_id, name)
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_sample boolean not null default false,
  name text not null check (length(trim(name)) > 0),
  start_date date not null,
  end_date date,
  location text,
  organizer text,
  cost_inr numeric(12, 2) check (cost_inr is null or cost_inr >= 0),
  purpose text,
  notes text,
  project_id uuid references public.projects (id) on delete set null,
  attended text not null default 'unknown' check (attended in ('yes', 'no', 'unknown')),
  reminder_at timestamptz,
  check (end_date is null or end_date >= start_date)
);

create table public.event_outcomes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_sample boolean not null default false,
  event_id uuid not null references public.events (id) on delete cascade,
  type text not null check (type in ('outcome', 'idea', 'next_step')),
  text text not null check (length(trim(text)) > 0),
  done boolean not null default false
);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_sample boolean not null default false,
  amount_inr numeric(12, 2) not null check (amount_inr > 0),
  date date not null,
  category_id uuid references public.categories (id) on delete set null,
  vendor text,
  payment_method text not null default 'UPI'
    check (payment_method in ('UPI', 'Cash', 'Card', 'Bank transfer', 'Company card')),
  notes text,
  project_id uuid references public.projects (id) on delete set null,
  event_id uuid references public.events (id) on delete set null,
  gst_amount numeric(12, 2) check (gst_amount is null or gst_amount >= 0),
  gstin text,
  reimbursement_status text not null default 'Not claimable'
    check (reimbursement_status in ('Not claimable', 'Claimed', 'Reimbursed')),
  upi_ref text,
  txn_id text,
  source text not null default 'manual' check (source in ('manual', 'payment_scan', 'import')),
  unique (user_id, txn_id),
  unique (user_id, upi_ref)
);

create table public.incomes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_sample boolean not null default false,
  amount_inr numeric(12, 2) not null check (amount_inr > 0),
  date date not null,
  from_name text,
  project_id uuid references public.projects (id) on delete set null,
  method text not null default 'UPI'
    check (method in ('UPI', 'Cash', 'Card', 'Bank transfer', 'Cheque', 'Other')),
  upi_ref text,
  txn_id text,
  notes text,
  source text not null default 'manual' check (source in ('manual', 'payment_scan', 'import')),
  unique (user_id, txn_id),
  unique (user_id, upi_ref)
);

create table public.contacts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_sample boolean not null default false,
  full_name text not null check (length(trim(full_name)) > 0),
  company text,
  role text,
  phones text[] not null default '{}',
  email text,
  website text,
  address text,
  gstin text,
  notes text,
  met_at_event_id uuid references public.events (id) on delete set null,
  follow_up_status text not null default 'New'
    check (follow_up_status in ('New', 'To follow up', 'Waiting', 'Done', 'Not relevant')),
  next_follow_up_date date,
  next_step text,
  source text not null default 'manual' check (source in ('manual', 'card_scan'))
);

create table public.interactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_sample boolean not null default false,
  contact_id uuid not null references public.contacts (id) on delete cascade,
  date date not null,
  channel text not null check (channel in ('call', 'WhatsApp', 'email', 'meeting', 'event')),
  summary text not null check (length(trim(summary)) > 0),
  next_step text
);

create table public.tags (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_sample boolean not null default false,
  name text not null check (length(trim(name)) > 0),
  unique (user_id, name)
);

create table public.entity_tags (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_sample boolean not null default false,
  tag_id uuid not null references public.tags (id) on delete cascade,
  entity_type text not null
    check (entity_type in ('project', 'expense', 'income', 'event', 'contact')),
  entity_id uuid not null,
  unique (tag_id, entity_type, entity_id)
);

create table public.activity_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_sample boolean not null default false,
  entity_type text not null,
  entity_id uuid,
  action text not null,
  summary text not null
);

create table public.settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_sample boolean not null default false,
  budget_warn_pct integer not null default 80 check (budget_warn_pct between 1 and 100),
  backup_reminder_days integer not null default 14 check (backup_reminder_days between 1 and 365),
  last_backup_at timestamptz,
  unique (user_id)
);

-- ---------------------------------------------------------------------------
-- Indexes for common lookups
-- ---------------------------------------------------------------------------
create index on public.projects (user_id);
create index on public.categories (user_id);
create index on public.events (user_id, start_date);
create index on public.event_outcomes (event_id);
create index on public.expenses (user_id, date);
create index on public.expenses (project_id);
create index on public.expenses (event_id);
create index on public.expenses (category_id);
create index on public.incomes (user_id, date);
create index on public.incomes (project_id);
create index on public.contacts (user_id, next_follow_up_date);
create index on public.contacts (met_at_event_id);
create index on public.interactions (contact_id, date);
create index on public.tags (user_id);
create index on public.entity_tags (entity_type, entity_id);
create index on public.entity_tags (tag_id);
create index on public.activity_log (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- updated_at triggers + Row Level Security on every table
-- ---------------------------------------------------------------------------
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
      'create trigger set_updated_at before update on public.%I
         for each row execute function public.set_updated_at()', t);

    execute format('alter table public.%I enable row level security', t);

    execute format(
      'create policy "Own rows: read" on public.%I for select to authenticated
         using ((select auth.uid()) = user_id)', t);
    execute format(
      'create policy "Own rows: add" on public.%I for insert to authenticated
         with check ((select auth.uid()) = user_id)', t);
    execute format(
      'create policy "Own rows: change" on public.%I for update to authenticated
         using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format(
      'create policy "Own rows: delete" on public.%I for delete to authenticated
         using ((select auth.uid()) = user_id)', t);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- First-login setup: default categories + a settings row.
-- Runs as the signed-in user (so RLS still applies); safe to call many times.
-- ---------------------------------------------------------------------------
create or replace function public.bootstrap_user()
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;

  insert into public.categories (user_id, name, colour)
  select auth.uid(), c.name, c.colour
  from (values
    ('Travel', '#B5552B'),
    ('Food', '#C98A1B'),
    ('Event tickets', '#5E7A55'),
    ('Software', '#4F6D8A'),
    ('Printing', '#8A5A7A'),
    ('Office', '#6B6258'),
    ('Other', '#A39887')
  ) as c (name, colour)
  where not exists (select 1 from public.categories where user_id = auth.uid())
  on conflict (user_id, name) do nothing;

  insert into public.settings (user_id)
  values (auth.uid())
  on conflict (user_id) do nothing;
end;
$$;

grant execute on function public.bootstrap_user() to authenticated;
revoke execute on function public.bootstrap_user() from public, anon;

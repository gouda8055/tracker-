-- Reminders section: rent ledger, bills and subscriptions, EMIs and loans,
-- renewals and tax dates. (Follow-ups use the contacts you already have.)
--
-- This migration only ADDS new tables and functions. It does not change or
-- delete anything that is already in the database.
--
--   properties            a flat, shop or house you rent out
--   leases                a tenant (one of your contacts) renting a property
--   rent_charges          one row per month of rent; marked paid when it comes in
--   reminders             bills, EMIs, renewals, tax dates (and future kinds)
--   reminder_completions  each time a reminder was paid / done (for history + Undo)

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.properties (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_sample boolean not null default false,
  name text not null check (length(trim(name)) > 0),
  address text,
  monthly_rent_inr numeric(12, 2) check (monthly_rent_inr is null or monthly_rent_inr > 0),
  notes text
);

create table public.leases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_sample boolean not null default false,
  property_id uuid not null references public.properties (id) on delete cascade,
  -- The tenant is one of your contacts. If that contact is deleted, the lease stays.
  contact_id uuid references public.contacts (id) on delete set null,
  start_date date not null check (start_date >= date '2000-01-01'),
  end_date date,
  monthly_rent_inr numeric(12, 2) not null check (monthly_rent_inr > 0),
  deposit_inr numeric(12, 2) check (deposit_inr is null or deposit_inr >= 0),
  -- Day of the month the rent is due (31 = last day of the month)
  due_day smallint not null default 5 check (due_day between 1 and 31),
  notes text,
  check (end_date is null or end_date >= start_date)
);

create table public.rent_charges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_sample boolean not null default false,
  lease_id uuid not null references public.leases (id) on delete cascade,
  period date not null check (extract(day from period) = 1), -- first day of the rent month
  due_date date not null,
  amount_inr numeric(12, 2) not null check (amount_inr > 0),
  paid_on date,
  paid_amount_inr numeric(12, 2) check (paid_amount_inr is null or paid_amount_inr > 0),
  -- The income saved when the rent was marked paid
  income_id uuid references public.incomes (id) on delete set null,
  unique (lease_id, period)
);

create table public.reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_sample boolean not null default false,
  -- Which sub-section it belongs to. Add a new kind here to add a new sub-section.
  kind text not null check (kind in ('bill', 'emi', 'renewal', 'tax', 'custom')),
  title text not null check (length(trim(title)) > 0),
  subtype text, -- e.g. Electricity, Internet, Insurance, Domain, GST
  amount_inr numeric(12, 2) check (amount_inr is null or amount_inr > 0),
  due_date date not null,
  repeat text not null default 'none'
    check (repeat in ('none', 'monthly', 'quarterly', 'half-yearly', 'yearly')),
  -- The day of the month it repeats on (kept so 31 Jan → 28 Feb → 31 Mar works)
  repeat_day smallint check (repeat_day between 1 and 31),
  remind_days_before smallint not null default 3 check (remind_days_before between 0 and 90),
  status text not null default 'active' check (status in ('active', 'done')),
  -- Category used when a payment is saved as an expense
  category_id uuid references public.categories (id) on delete set null,
  -- EMIs and loans
  lender text,
  total_installments integer check (total_installments is null or total_installments > 0),
  installments_paid integer not null default 0 check (installments_paid >= 0),
  last_done_on date,
  notes text,
  check (total_installments is null or installments_paid <= total_installments)
);

create table public.reminder_completions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_sample boolean not null default false,
  reminder_id uuid not null references public.reminders (id) on delete cascade,
  due_date date not null, -- the due date that was paid / done
  done_on date not null,
  amount_inr numeric(12, 2) check (amount_inr is null or amount_inr > 0),
  -- The expense saved for this payment, if any
  expense_id uuid references public.expenses (id) on delete set null,
  notes text
);

create index on public.properties (user_id);
create index on public.leases (user_id);
create index on public.leases (property_id);
create index on public.leases (contact_id);
create index on public.rent_charges (user_id, due_date);
create index on public.rent_charges (lease_id, period);
create index on public.rent_charges (income_id);
create index on public.reminders (user_id, kind, due_date);
create index on public.reminders (category_id);
create index on public.reminder_completions (reminder_id, created_at desc);
create index on public.reminder_completions (expense_id);

-- ---------------------------------------------------------------------------
-- Same protections as every other table: updated_at, Row Level Security,
-- user_id can't change, signed-out visitors get nothing.
-- ---------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array['properties', 'leases', 'rent_charges', 'reminders', 'reminder_completions']
  loop
    execute format(
      'create trigger set_updated_at before update on public.%I
         for each row execute function public.set_updated_at()', t);
    execute format(
      'create trigger keep_user_id before update of user_id on public.%I
         for each row execute function public.keep_user_id()', t);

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

    execute format('revoke all on public.%I from anon', t);
  end loop;
end;
$$;

-- Links must stay within one owner.
create trigger owner_check before insert or update of property_id, contact_id on public.leases
  for each row execute function public.check_same_owner('property_id', 'properties', 'contact_id', 'contacts');
create trigger owner_check before insert or update of lease_id, income_id on public.rent_charges
  for each row execute function public.check_same_owner('lease_id', 'leases', 'income_id', 'incomes');
create trigger owner_check before insert or update of category_id on public.reminders
  for each row execute function public.check_same_owner('category_id', 'categories');
create trigger owner_check before insert or update of reminder_id, expense_id on public.reminder_completions
  for each row execute function public.check_same_owner('reminder_id', 'reminders', 'expense_id', 'expenses');

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

-- A date in a month, with the day capped at the month's last day (31 → 28 Feb).
create or replace function public.day_in_month(p_month date, p_day int)
returns date
language sql
immutable
set search_path = ''
as $$
  select (date_trunc('month', p_month)::date
          + (least(p_day, extract(day from (date_trunc('month', p_month) + interval '1 month - 1 day'))::int) - 1))::date
$$;

-- The next due date of a repeating reminder (null when it doesn't repeat).
create or replace function public.next_due_date(p_due date, p_repeat text, p_day int)
returns date
language sql
immutable
set search_path = ''
as $$
  select case
    when p_repeat = 'none' then null
    else public.day_in_month(
      (date_trunc('month', p_due)
        + make_interval(months => case p_repeat
            when 'monthly' then 1 when 'quarterly' then 3 when 'half-yearly' then 6 else 12 end))::date,
      coalesce(p_day, extract(day from p_due)::int))
  end
$$;

-- A new reminder remembers the day it repeats on.
create or replace function public.reminder_defaults()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.repeat_day is null then
    new.repeat_day := extract(day from new.due_date)::int;
  end if;
  return new;
end;
$$;

create trigger reminder_defaults before insert on public.reminders
  for each row execute function public.reminder_defaults();

-- If the income for a rent payment is deleted (on the Money page), the rent shows
-- as unpaid again. If it is put back (Undo), the rent shows as paid again.
create or replace function public.rent_charge_income_sync()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  inc record;
begin
  if old.income_id is not null and new.income_id is null and new.paid_on is not distinct from old.paid_on then
    new.paid_on := null;
    new.paid_amount_inr := null;
  elsif old.income_id is null and new.income_id is not null and new.paid_on is null then
    select date, amount_inr into inc from public.incomes where id = new.income_id;
    if found then
      new.paid_on := inc.date;
      new.paid_amount_inr := inc.amount_inr;
    end if;
  end if;
  return new;
end;
$$;

create trigger income_sync before update of income_id on public.rent_charges
  for each row execute function public.rent_charge_income_sync();

revoke execute on function public.reminder_defaults() from public, anon, authenticated;
revoke execute on function public.rent_charge_income_sync() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Rent
-- ---------------------------------------------------------------------------

-- Creates the monthly rent rows for every lease, from its start month up to
-- the month of "today + 7 days" (so rent due early next month shows as coming up),
-- stopping at the lease's end. Unpaid rows outside the lease dates are removed
-- (e.g. after the start date was changed). Safe to call many times.
create or replace function public.generate_rent_charges()
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  v_added integer;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;

  delete from public.rent_charges rc
  using public.leases l
  where l.id = rc.lease_id
    and l.user_id = auth.uid()
    and rc.paid_on is null
    and (rc.period < date_trunc('month', l.start_date)::date
         or (l.end_date is not null and rc.period > date_trunc('month', l.end_date)::date));

  insert into public.rent_charges (user_id, lease_id, period, due_date, amount_inr, is_sample)
  select l.user_id, l.id, m.period::date,
         greatest(l.start_date, public.day_in_month(m.period::date, l.due_day)),
         l.monthly_rent_inr, l.is_sample
  from public.leases l
  cross join lateral generate_series(
    date_trunc('month', l.start_date),
    least(date_trunc('month', v_today + 7), date_trunc('month', coalesce(l.end_date, v_today + 7))),
    interval '1 month'
  ) as m (period)
  where l.user_id = auth.uid()
  on conflict (lease_id, period) do nothing;

  get diagnostics v_added = row_count;
  return v_added;
end;
$$;

-- Marks one month's rent as paid and saves the money as an income,
-- so your income totals stay right. Returns the new income's id.
create or replace function public.mark_rent_paid(
  p_charge_id uuid,
  p_paid_on date,
  p_amount numeric,
  p_method text,
  p_upi_ref text default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  c record;
  v_tenant text;
  v_property text;
  v_amount numeric;
  v_income uuid;
begin
  select rc.*, l.contact_id, l.property_id into c
  from public.rent_charges rc
  join public.leases l on l.id = rc.lease_id
  where rc.id = p_charge_id
  for update of rc;
  if not found then
    raise exception 'This rent entry was not found.' using errcode = 'P0002';
  end if;
  if c.paid_on is not null then
    raise exception 'This rent is already marked as paid.' using errcode = 'P0001';
  end if;

  v_amount := coalesce(p_amount, c.amount_inr);
  select full_name into v_tenant from public.contacts where id = c.contact_id;
  select name into v_property from public.properties where id = c.property_id;

  insert into public.incomes (user_id, amount_inr, date, from_name, method, upi_ref, notes, is_sample)
  values (
    c.user_id, v_amount, coalesce(p_paid_on, (now() at time zone 'Asia/Kolkata')::date), v_tenant,
    coalesce(p_method, 'UPI'), nullif(trim(p_upi_ref), ''),
    'Rent for ' || to_char(c.period, 'Mon YYYY') || coalesce(' · ' || v_property, ''),
    c.is_sample
  )
  returning id into v_income;

  update public.rent_charges
  set paid_on = coalesce(p_paid_on, (now() at time zone 'Asia/Kolkata')::date),
      paid_amount_inr = v_amount,
      income_id = v_income
  where id = p_charge_id;

  return v_income;
end;
$$;

-- Takes back a "paid": removes the income that was saved and shows the rent as due again.
create or replace function public.undo_rent_payment(p_charge_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_income uuid;
begin
  select income_id into v_income from public.rent_charges where id = p_charge_id for update;
  if not found then
    raise exception 'This rent entry was not found.' using errcode = 'P0002';
  end if;
  update public.rent_charges
  set paid_on = null, paid_amount_inr = null, income_id = null
  where id = p_charge_id;
  if v_income is not null then
    delete from public.incomes where id = v_income;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Bills, EMIs, renewals, tax dates
-- ---------------------------------------------------------------------------

-- Marks a reminder as paid / done. Optionally saves the payment as an expense.
-- A repeating reminder moves on to its next due date; a one-time one is finished.
-- An EMI counts one more instalment and finishes after the last one.
-- Returns the id of the history entry (used by Undo).
create or replace function public.complete_reminder(
  p_reminder_id uuid,
  p_done_on date,
  p_amount numeric,
  p_payment_method text,
  p_save_expense boolean
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  r record;
  v_done_on date := coalesce(p_done_on, (now() at time zone 'Asia/Kolkata')::date);
  v_amount numeric;
  v_expense uuid;
  v_completion uuid;
  v_paid integer;
  v_finished boolean;
begin
  select * into r from public.reminders where id = p_reminder_id for update;
  if not found then
    raise exception 'This reminder was not found.' using errcode = 'P0002';
  end if;
  if r.status = 'done' then
    raise exception 'This reminder is already finished.' using errcode = 'P0001';
  end if;

  v_amount := coalesce(p_amount, r.amount_inr);

  if coalesce(p_save_expense, false) then
    if v_amount is null then
      raise exception 'Enter the amount to save it as an expense.' using errcode = 'P0001';
    end if;
    insert into public.expenses (user_id, amount_inr, date, category_id, vendor, payment_method, notes, is_sample)
    values (
      r.user_id, v_amount, v_done_on, r.category_id, coalesce(nullif(trim(r.lender), ''), r.title),
      coalesce(p_payment_method, 'UPI'),
      r.title || ' · due ' || to_char(r.due_date, 'DD Mon YYYY'),
      r.is_sample
    )
    returning id into v_expense;
  end if;

  insert into public.reminder_completions (user_id, reminder_id, due_date, done_on, amount_inr, expense_id, is_sample)
  values (r.user_id, r.id, r.due_date, v_done_on, v_amount, v_expense, r.is_sample)
  returning id into v_completion;

  v_paid := r.installments_paid + case when r.kind = 'emi' then 1 else 0 end;
  v_finished := r.repeat = 'none' or (r.total_installments is not null and v_paid >= r.total_installments);

  update public.reminders
  set installments_paid = v_paid,
      last_done_on = v_done_on,
      status = case when v_finished then 'done' else 'active' end,
      due_date = case when v_finished then due_date else public.next_due_date(due_date, repeat, repeat_day) end
  where id = r.id;

  return v_completion;
end;
$$;

-- Takes back the most recent "paid / done" of a reminder: puts the due date back
-- and removes the expense that was saved with it.
create or replace function public.undo_reminder_completion(p_completion_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  c record;
  r record;
begin
  select * into c from public.reminder_completions where id = p_completion_id;
  if not found then
    raise exception 'This history entry was not found.' using errcode = 'P0002';
  end if;
  select * into r from public.reminders where id = c.reminder_id for update;
  if exists (
    select 1 from public.reminder_completions
    where reminder_id = c.reminder_id
      and id <> c.id
      and (created_at > c.created_at or (created_at = c.created_at and due_date > c.due_date))
  ) then
    raise exception 'Only the most recent payment can be undone.' using errcode = 'P0001';
  end if;

  delete from public.reminder_completions where id = c.id;
  if c.expense_id is not null then
    delete from public.expenses where id = c.expense_id;
  end if;

  update public.reminders
  set due_date = c.due_date,
      status = 'active',
      installments_paid = greatest(0, installments_paid - case when r.kind = 'emi' then 1 else 0 end),
      last_done_on = (select max(done_on) from public.reminder_completions where reminder_id = r.id)
  where id = r.id;
end;
$$;

-- Only signed-in users may call these (and RLS still limits them to their own rows).
do $$
declare
  f text;
begin
  foreach f in array array[
    'public.day_in_month(date, int)',
    'public.next_due_date(date, text, int)',
    'public.generate_rent_charges()',
    'public.mark_rent_paid(uuid, date, numeric, text, text)',
    'public.undo_rent_payment(uuid)',
    'public.complete_reminder(uuid, date, numeric, text, boolean)',
    'public.undo_reminder_completion(uuid)'
  ]
  loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end;
$$;

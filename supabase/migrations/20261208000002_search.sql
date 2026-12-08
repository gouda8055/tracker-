-- Global search (step 7): Postgres full-text search across the main tables.
-- Each table gets a "search_text" column that Postgres keeps up to date by itself,
-- plus an index so searching stays fast.

alter table public.projects add column search_text tsvector generated always as (
  to_tsvector('simple',
    coalesce(name, '') || ' ' || coalesce(client_org, '') || ' ' || coalesce(notes, ''))
) stored;

alter table public.expenses add column search_text tsvector generated always as (
  to_tsvector('simple',
    coalesce(vendor, '') || ' ' || coalesce(notes, '') || ' ' || coalesce(gstin, '') || ' ' ||
    coalesce(upi_ref, '') || ' ' || coalesce(txn_id, '') || ' ' || payment_method)
) stored;

alter table public.incomes add column search_text tsvector generated always as (
  to_tsvector('simple',
    coalesce(from_name, '') || ' ' || coalesce(notes, '') || ' ' ||
    coalesce(upi_ref, '') || ' ' || coalesce(txn_id, ''))
) stored;

alter table public.events add column search_text tsvector generated always as (
  to_tsvector('simple',
    coalesce(name, '') || ' ' || coalesce(location, '') || ' ' || coalesce(organizer, '') || ' ' ||
    coalesce(purpose, '') || ' ' || coalesce(notes, ''))
) stored;

alter table public.contacts add column search_text tsvector generated always as (
  to_tsvector('simple',
    coalesce(full_name, '') || ' ' || coalesce(company, '') || ' ' || coalesce(role, '') || ' ' ||
    coalesce(email, '') || ' ' || coalesce(website, '') || ' ' || coalesce(address, '') || ' ' ||
    coalesce(notes, '') || ' ' || coalesce(next_step, ''))
) stored;

create index on public.projects using gin (search_text);
create index on public.expenses using gin (search_text);
create index on public.incomes using gin (search_text);
create index on public.events using gin (search_text);
create index on public.contacts using gin (search_text);

-- search_all('ravi pune') → matching rows from every table, best matches first.
-- Words match from their start ("rav" finds "Ravi"). Runs as the signed-in user,
-- so Row Level Security still limits results to your own data.
create or replace function public.search_all(p_query text)
returns table (
  entity_type text,
  id uuid,
  title text,
  subtitle text,
  amount_inr numeric,
  date date,
  rank real
)
language sql
stable
security invoker
set search_path = ''
as $$
  with words as (
    select regexp_replace(w, '[^[:alnum:]@._-]', '', 'g') as w
    from regexp_split_to_table(lower(trim(coalesce(p_query, ''))), '\s+') as w
  ),
  q as (
    select to_tsquery('simple', string_agg(quote_literal(w) || ':*', ' & ')) as tsq,
           '%' || trim(coalesce(p_query, '')) || '%' as like_q
    from words
    where w <> ''
  )
  select * from (
    select 'project'::text, p.id, p.name, p.client_org, p.budget_inr, null::date,
           ts_rank(p.search_text, q.tsq)
    from public.projects p, q where p.search_text @@ q.tsq
    union all
    select 'expense', e.id, coalesce(e.vendor, 'Expense'), e.notes, e.amount_inr, e.date,
           ts_rank(e.search_text, q.tsq)
    from public.expenses e, q where e.search_text @@ q.tsq
    union all
    select 'income', i.id, coalesce(i.from_name, 'Income'), i.notes, i.amount_inr, i.date,
           ts_rank(i.search_text, q.tsq)
    from public.incomes i, q where i.search_text @@ q.tsq
    union all
    select 'event', ev.id, ev.name, ev.location, ev.cost_inr, ev.start_date,
           ts_rank(ev.search_text, q.tsq)
    from public.events ev, q where ev.search_text @@ q.tsq
    union all
    select 'contact', c.id, c.full_name, concat_ws(' · ', c.role, c.company), null, null,
           ts_rank(c.search_text, q.tsq)
    from public.contacts c, q where c.search_text @@ q.tsq
    union all
    select 'tag', t.id, t.name, null, null, null, 1.0::real
    from public.tags t, q where t.name ilike q.like_q
  ) as results (entity_type, id, title, subtitle, amount_inr, date, rank)
  order by rank desc, date desc nulls last
  limit 50;
$$;

grant execute on function public.search_all(text) to authenticated;
revoke execute on function public.search_all(text) from public, anon;

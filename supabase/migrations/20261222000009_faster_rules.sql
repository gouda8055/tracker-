-- Same rules as before, only faster: "(select f())" makes Postgres work the answer out
-- once per request instead of once for every row. Who can see what does not change.
do $$
declare
  p record;
begin
  for p in
    select tablename from pg_policies
    where schemaname = 'public' and policyname = 'Approved accounts only'
  loop
    execute format(
      'alter policy "Approved accounts only" on public.%I using ((select public.app_is_approved())) with check ((select public.app_is_approved()))',
      p.tablename
    );
  end loop;
end $$;

alter policy "app access: own or admin" on public.app_access
  using (user_id = (select auth.uid()) or (select public.app_is_admin()));

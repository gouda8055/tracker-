-- Invite-only access (owner's decision, 18 Dec 2026).
--
-- The apps are not open to everyone yet. Anyone can still sign in with Google, but until
-- the owner approves them they see only the "Request access" screen:
--   * app_access holds one row per person who asked (or was approved), with their answers
--     to the sign-up tick boxes (terms + privacy, 18 or over, use of their Google name/email).
--   * Every table gets an extra RESTRICTIVE rule: only approved accounts may read or write.
--     This sits on top of the existing "own rows" rules, so it only ever takes access away.
--   * The Rooms functions (which run with extra rights) and the rm-files storage bucket check
--     approval too.
--   * Admins (is_admin) see every request and approve or decline them in Settings > Access
--     requests. The first admin is set by hand in the SQL editor, not in this file:
--       insert into public.app_access (user_id, email, full_name, status, is_admin, decided_at)
--       select id, email, raw_user_meta_data->>'full_name', 'approved', true, now()
--       from auth.users where email = '<your gmail>'
--       on conflict (user_id) do update set status = 'approved', is_admin = true;

create table public.app_access (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text,
  reason text check (char_length(reason) <= 500),
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  is_admin boolean not null default false,
  terms_version text,
  agreed_terms_at timestamptz,
  confirmed_adult_at timestamptz,
  consented_email_at timestamptz,
  requested_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index app_access_status_idx on public.app_access (status, requested_at desc);

alter table public.app_access enable row level security;
revoke all on public.app_access from anon, authenticated;

-- Is the signed-in person approved / an admin? (Run with extra rights so the rules below
-- can ask without looping back into app_access's own rules.)
create or replace function public.app_is_approved()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.app_access
    where user_id = auth.uid() and status = 'approved'
  );
$$;

create or replace function public.app_is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.app_access
    where user_id = auth.uid() and status = 'approved' and is_admin
  );
$$;

revoke all on function public.app_is_approved() from public, anon;
revoke all on function public.app_is_admin() from public, anon;
grant execute on function public.app_is_approved() to authenticated;
grant execute on function public.app_is_admin() to authenticated;

-- You see your own request; admins see all. Nobody writes directly: the functions below do.
grant select on public.app_access to authenticated;
create policy "app access: own or admin" on public.app_access
  for select to authenticated
  using (user_id = auth.uid() or public.app_is_admin());

-- Ask for access. All three tick boxes must be ticked. Name and email come from the
-- Google sign-in, not from what the person types.
create or replace function public.app_request_access(
  p_reason text,
  p_terms_version text,
  p_agree_terms boolean,
  p_confirm_adult boolean,
  p_consent_email boolean
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_name text;
  v_status text;
begin
  if v_uid is null then
    raise exception 'not_signed_in' using errcode = '42501';
  end if;
  if not (coalesce(p_agree_terms, false) and coalesce(p_confirm_adult, false)
          and coalesce(p_consent_email, false)) then
    raise exception 'tick_all_boxes' using errcode = '22023';
  end if;

  select lower(email), raw_user_meta_data ->> 'full_name'
    into v_email, v_name
    from auth.users where id = v_uid;

  select status into v_status from public.app_access where user_id = v_uid;
  if v_status = 'approved' then
    return 'approved';
  end if;

  insert into public.app_access as a (
    user_id, email, full_name, reason, status, terms_version,
    agreed_terms_at, confirmed_adult_at, consented_email_at, requested_at
  )
  values (
    v_uid, v_email, v_name, nullif(left(trim(p_reason), 500), ''), 'pending',
    left(p_terms_version, 40), now(), now(), now(), now()
  )
  on conflict (user_id) do update set
    email = excluded.email,
    full_name = excluded.full_name,
    reason = excluded.reason,
    status = 'pending',
    terms_version = excluded.terms_version,
    agreed_terms_at = now(),
    confirmed_adult_at = now(),
    consented_email_at = now(),
    requested_at = now(),
    decided_at = null,
    decided_by = null,
    updated_at = now();
  return 'pending';
end;
$$;

-- Approve or decline (also used to remove someone's access later). Admins only, and you
-- can't change your own access, so the last admin can't lock themselves out by mistake.
create or replace function public.app_decide_access(p_user uuid, p_approve boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.app_is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  if p_user = auth.uid() then
    raise exception 'not_yourself' using errcode = '22023';
  end if;
  update public.app_access
     set status = case when p_approve then 'approved' else 'declined' end,
         decided_at = now(),
         decided_by = auth.uid(),
         updated_at = now()
   where user_id = p_user;
  if not found then
    raise exception 'request_not_found' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.app_request_access(text, text, boolean, boolean, boolean) from public, anon;
revoke all on function public.app_decide_access(uuid, boolean) from public, anon;
grant execute on function public.app_request_access(text, text, boolean, boolean, boolean) to authenticated;
grant execute on function public.app_decide_access(uuid, boolean) to authenticated;

-- The lock: one restrictive rule on every app table (tracker, reminders, rooms).
do $$
declare t text;
begin
  for t in
    select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity
      and c.relname <> 'app_access'
  loop
    execute format(
      'create policy "Approved accounts only" on public.%I as restrictive for all to authenticated using (public.app_is_approved()) with check (public.app_is_approved())',
      t);
  end loop;
end;
$$;

-- Shared files in Rooms: approved accounts only (other buckets untouched; there are none).
create policy "rm files: approved accounts only" on storage.objects
  as restrictive for all to authenticated
  using (bucket_id <> 'rm-files' or public.app_is_approved())
  with check (bucket_id <> 'rm-files' or public.app_is_approved());

-- Functions that run with extra rights (or set up new accounts) check approval too.
CREATE OR REPLACE FUNCTION public.rm_close_room(p_room uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not public.app_is_approved() then
    raise exception 'not_approved' using errcode = '42501';
  end if;
  update public.rm_rooms set expires_at = now()
  where id = p_room and owner_id = auth.uid();
  if not found then raise exception 'not_owner'; end if;
end; $function$;

CREATE OR REPLACE FUNCTION public.rm_create_room(p_name text, p_password text DEFAULT NULL::text, p_expires_hours integer DEFAULT NULL::integer)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_id uuid; v_uid uuid := auth.uid(); v_email text;
begin
  if not public.app_is_approved() then
    raise exception 'not_approved' using errcode = '42501';
  end if;
  if v_uid is null then raise exception 'not_authenticated'; end if;
  select email into v_email from auth.users where id = v_uid;
  insert into public.rm_rooms (name, owner_id, password_hash, expires_at)
  values (
    trim(p_name), v_uid,
    case when coalesce(p_password, '') = '' then null else extensions.crypt(p_password, extensions.gen_salt('bf')) end,
    case when p_expires_hours is null or p_expires_hours <= 0 then null else now() + make_interval(hours => p_expires_hours) end
  ) returning id into v_id;
  insert into public.rm_members (room_id, user_id, email, role) values (v_id, v_uid, v_email, 'owner');
  return v_id;
end; $function$;

CREATE OR REPLACE FUNCTION public.rm_invite(p_room uuid, p_email text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_uid uuid := auth.uid(); v_email text := lower(trim(p_email)); v_me text; v_id uuid;
begin
  if not public.app_is_approved() then
    raise exception 'not_approved' using errcode = '42501';
  end if;
  if v_uid is null then raise exception 'not_authenticated'; end if;
  if not public.rm_can_access(p_room::text) then raise exception 'not_member'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'bad_email'; end if;
  select lower(email) into v_me from auth.users where id = v_uid;
  if v_email = v_me then raise exception 'self_invite'; end if;
  if exists (select 1 from public.rm_members m join auth.users u on u.id = m.user_id
             where m.room_id = p_room and lower(u.email) = v_email) then
    raise exception 'already_member';
  end if;
  select id into v_id from public.rm_invites where room_id = p_room and email = v_email and status = 'pending';
  if v_id is not null then return v_id; end if;
  insert into public.rm_invites (room_id, email, invited_by, invited_by_email)
  values (p_room, v_email, v_uid, v_me) returning id into v_id;
  return v_id;
end; $function$;

CREATE OR REPLACE FUNCTION public.rm_join_room(p_code text, p_password text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r public.rm_rooms%rowtype; v_uid uuid := auth.uid(); v_email text;
begin
  if not public.app_is_approved() then
    raise exception 'not_approved' using errcode = '42501';
  end if;
  if v_uid is null then raise exception 'not_authenticated'; end if;
  select * into r from public.rm_rooms where code = upper(trim(p_code));
  if not found or (r.expires_at is not null and r.expires_at <= now()) then
    raise exception 'room_not_found';
  end if;
  if exists (select 1 from public.rm_members where room_id = r.id and user_id = v_uid) then
    return r.id;
  end if;
  if r.password_hash is not null then
    if coalesce(p_password, '') = '' then raise exception 'password_required'; end if;
    if extensions.crypt(p_password, r.password_hash) <> r.password_hash then raise exception 'wrong_password'; end if;
  end if;
  select email into v_email from auth.users where id = v_uid;
  insert into public.rm_members (room_id, user_id, email) values (r.id, v_uid, v_email);
  return r.id;
end; $function$;

CREATE OR REPLACE FUNCTION public.rm_respond_invite(p_invite uuid, p_accept boolean)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_uid uuid := auth.uid(); v_me text; i public.rm_invites%rowtype; r public.rm_rooms%rowtype;
begin
  if not public.app_is_approved() then
    raise exception 'not_approved' using errcode = '42501';
  end if;
  if v_uid is null then raise exception 'not_authenticated'; end if;
  select lower(email) into v_me from auth.users where id = v_uid;
  select * into i from public.rm_invites where id = p_invite and email = v_me and status = 'pending';
  if not found then raise exception 'invite_not_found'; end if;
  select * into r from public.rm_rooms where id = i.room_id;
  if not found or (r.expires_at is not null and r.expires_at <= now()) then
    update public.rm_invites set status = 'declined', responded_at = now() where id = i.id;
    raise exception 'room_not_found';
  end if;
  update public.rm_invites set status = case when p_accept then 'accepted' else 'declined' end, responded_at = now()
  where id = i.id;
  if p_accept then
    insert into public.rm_members (room_id, user_id, email) values (i.room_id, v_uid, v_me)
    on conflict (room_id, user_id) do nothing;
  end if;
  return i.room_id;
end; $function$;

CREATE OR REPLACE FUNCTION public.rm_can_access(p_room text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
    select 1 from public.rm_members m
    join public.rm_rooms r on r.id = m.room_id
    where m.room_id::text = p_room
      and m.user_id = auth.uid()
      and (r.expires_at is null or r.expires_at > now())
      and public.app_is_approved()
  );
$function$;

CREATE OR REPLACE FUNCTION public.rm_my_invites()
 RETURNS TABLE(id uuid, room_id uuid, room_name text, has_password boolean, member_count bigint, invited_by_email text, status text, created_at timestamp with time zone, responded_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select i.id, i.room_id, r.name, r.has_password,
         (select count(*) from public.rm_members m where m.room_id = i.room_id),
         i.invited_by_email, i.status, i.created_at, i.responded_at
  from public.rm_invites i
  join public.rm_rooms r on r.id = i.room_id
  where i.email = (select lower(email) from auth.users where id = auth.uid())
    and (r.expires_at is null or r.expires_at > now())
    and public.app_is_approved()
  order by i.created_at desc
  limit 100;
$function$;

CREATE OR REPLACE FUNCTION public.bootstrap_user()
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  -- Not approved yet: nothing to set up (the database would refuse the rows anyway)
  if not public.app_is_approved() then
    return;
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
$function$;

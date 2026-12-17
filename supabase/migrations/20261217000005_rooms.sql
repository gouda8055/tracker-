-- ============================================================================
-- Rooms: share texts and files with other people (teammates, or your own devices).
--
-- This is the ONE place where the tracker deliberately shares data between accounts
-- and stores files (see CLAUDE.md "Rooms exception"). Everything else in the tracker
-- stays private to each account. Rooms tables start with rm_ so they never mix with
-- tracker data, and room members can only see rooms they joined.
--
-- (Already applied to the hosted project on 17 Dec 2026; kept here so a fresh
-- database gets the same setup. Safe to re-run.)
-- ============================================================================

create table if not exists public.rm_rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default upper(substr(md5(gen_random_uuid()::text), 1, 6)),
  name text not null check (char_length(name) between 1 and 80),
  owner_id uuid not null references auth.users(id) on delete cascade,
  password_hash text,
  has_password boolean generated always as (password_hash is not null) stored,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.rm_members (
  room_id uuid not null references public.rm_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  email text,
  role text not null default 'member' check (role in ('owner','member')),
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);
create index if not exists rm_members_user_idx on public.rm_members(user_id);

create table if not exists public.rm_messages (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rm_rooms(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  email text,
  body text check (body is null or char_length(body) <= 20000),
  file_path text,
  file_name text,
  file_size bigint,
  file_type text,
  created_at timestamptz not null default now(),
  check (body is not null or file_path is not null)
);
create index if not exists rm_messages_room_idx on public.rm_messages(room_id, created_at);
create index if not exists rm_messages_user_idx on public.rm_messages(user_id);
alter table public.rm_messages replica identity full;

-- Is the signed-in person a member of this (not expired) room?
-- Takes text so storage paths ("<room id>/<file>") can use it safely.
create or replace function public.rm_can_access(p_room text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.rm_members m
    join public.rm_rooms r on r.id = m.room_id
    where m.room_id::text = p_room
      and m.user_id = auth.uid()
      and (r.expires_at is null or r.expires_at > now())
  );
$$;

alter table public.rm_rooms enable row level security;
alter table public.rm_members enable row level security;
alter table public.rm_messages enable row level security;

-- The room password hash is never readable from the app
revoke all on public.rm_rooms from anon, authenticated;
grant select (id, code, name, owner_id, has_password, expires_at, created_at) on public.rm_rooms to authenticated;
grant delete on public.rm_rooms to authenticated;
revoke all on public.rm_members from anon;
revoke all on public.rm_messages from anon;

drop policy if exists "rm rooms: members read" on public.rm_rooms;
create policy "rm rooms: members read" on public.rm_rooms for select to authenticated
  using (public.rm_can_access(id::text));
drop policy if exists "rm rooms: owner deletes" on public.rm_rooms;
create policy "rm rooms: owner deletes" on public.rm_rooms for delete to authenticated
  using (owner_id = (select auth.uid()));

drop policy if exists "rm members: members read" on public.rm_members;
create policy "rm members: members read" on public.rm_members for select to authenticated
  using (public.rm_can_access(room_id::text));
drop policy if exists "rm members: leave or owner removes" on public.rm_members;
create policy "rm members: leave or owner removes" on public.rm_members for delete to authenticated
  using (user_id = (select auth.uid())
         or exists (select 1 from public.rm_rooms r where r.id = room_id and r.owner_id = (select auth.uid())));

drop policy if exists "rm messages: members read" on public.rm_messages;
create policy "rm messages: members read" on public.rm_messages for select to authenticated
  using (public.rm_can_access(room_id::text));
drop policy if exists "rm messages: members post" on public.rm_messages;
create policy "rm messages: members post" on public.rm_messages for insert to authenticated
  with check (user_id = (select auth.uid()) and public.rm_can_access(room_id::text));
drop policy if exists "rm messages: author deletes" on public.rm_messages;
create policy "rm messages: author deletes" on public.rm_messages for delete to authenticated
  using (user_id = (select auth.uid()));

-- Create a room (optional password, optional auto-delete after N hours)
create or replace function public.rm_create_room(p_name text, p_password text default null, p_expires_hours int default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_uid uuid := auth.uid(); v_email text;
begin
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
end; $$;

-- Join a room with its 6-character code (and password, if it has one)
create or replace function public.rm_join_room(p_code text, p_password text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare r public.rm_rooms%rowtype; v_uid uuid := auth.uid(); v_email text;
begin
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
end; $$;

-- Owner deletes a room: it is marked expired now, and the cleanup job removes it + its files
create or replace function public.rm_close_room(p_room uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.rm_rooms set expires_at = now()
  where id = p_room and owner_id = auth.uid();
  if not found then raise exception 'not_owner'; end if;
end; $$;

revoke execute on function public.rm_create_room(text, text, int) from public, anon;
revoke execute on function public.rm_join_room(text, text) from public, anon;
revoke execute on function public.rm_can_access(text) from public, anon;
revoke execute on function public.rm_close_room(uuid) from public, anon;
grant execute on function public.rm_create_room(text, text, int) to authenticated;
grant execute on function public.rm_join_room(text, text) to authenticated;
grant execute on function public.rm_can_access(text) to authenticated;
grant execute on function public.rm_close_room(uuid) to authenticated;

-- Live updates for messages
do $$ begin
  alter publication supabase_realtime add table public.rm_messages;
exception when duplicate_object then null; end $$;

-- Private storage for files shared in rooms (50 MB per file). Only room members can
-- read or upload; files sit in a folder named after the room id.
insert into storage.buckets (id, name, public, file_size_limit)
values ('rm-files', 'rm-files', false, 52428800)
on conflict (id) do nothing;

drop policy if exists "rm files: members read" on storage.objects;
create policy "rm files: members read" on storage.objects for select to authenticated
  using (bucket_id = 'rm-files' and public.rm_can_access((storage.foldername(name))[1]));
drop policy if exists "rm files: members upload" on storage.objects;
create policy "rm files: members upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'rm-files' and public.rm_can_access((storage.foldername(name))[1]));
drop policy if exists "rm files: uploader deletes" on storage.objects;
create policy "rm files: uploader deletes" on storage.objects for delete to authenticated
  using (bucket_id = 'rm-files' and owner_id = (select auth.uid())::text);

-- Every 10 minutes, call the rm-cleanup Edge Function, which deletes expired rooms
-- together with their messages and files. (The function lives in the Supabase
-- dashboard under Edge Functions → rm-cleanup.)
create extension if not exists pg_cron;
create extension if not exists pg_net;
do $$ begin
  if not exists (select 1 from cron.job where jobname = 'rm-cleanup-every-10-min') then
    perform cron.schedule(
      'rm-cleanup-every-10-min',
      '*/10 * * * *',
      $job$ select net.http_post(
         url := 'https://zlknadmghpvsqwedxtbr.supabase.co/functions/v1/rm-cleanup',
         headers := '{"Content-Type":"application/json"}'::jsonb,
         body := '{}'::jsonb
       ); $job$
    );
  end if;
end $$;

-- Rooms: invite people by email, and per-person Rooms settings (owner's request, 18 Dec 2026).

-- ---------- Invites ----------
create table if not exists public.rm_invites (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rm_rooms(id) on delete cascade,
  email text not null check (email = lower(trim(email)) and position('@' in email) > 1 and char_length(email) <= 254),
  invited_by uuid not null references auth.users(id) on delete cascade,
  invited_by_email text,
  status text not null default 'pending' check (status in ('pending','accepted','declined')),
  created_at timestamptz not null default now(),
  responded_at timestamptz
);
-- One open invite per person per room
create unique index if not exists rm_invites_one_pending on public.rm_invites(room_id, email) where status = 'pending';
create index if not exists rm_invites_email_idx on public.rm_invites(email, status);
create index if not exists rm_invites_room_idx on public.rm_invites(room_id);
create index if not exists rm_invites_by_idx on public.rm_invites(invited_by);

alter table public.rm_invites enable row level security;
revoke all on public.rm_invites from anon, authenticated;
grant select on public.rm_invites to authenticated;

-- You see invites sent to your email, and invites you sent
drop policy if exists "rm invites: mine or sent by me" on public.rm_invites;
create policy "rm invites: mine or sent by me" on public.rm_invites for select to authenticated
  using (email = lower((select auth.jwt()) ->> 'email') or invited_by = (select auth.uid()));

-- Invite someone (any member of the room can)
create or replace function public.rm_invite(p_room uuid, p_email text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_email text := lower(trim(p_email)); v_me text; v_id uuid;
begin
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
end; $$;

-- Accept (joins the room, no code or password needed) or decline an invite sent to you
create or replace function public.rm_respond_invite(p_invite uuid, p_accept boolean)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_me text; i public.rm_invites%rowtype; r public.rm_rooms%rowtype;
begin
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
end; $$;

-- Details of the rooms in invites sent to you (you are not a member yet, so you can't read the room itself)
create or replace function public.rm_my_invites()
returns table (id uuid, room_id uuid, room_name text, has_password boolean, member_count bigint,
               invited_by_email text, status text, created_at timestamptz, responded_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select i.id, i.room_id, r.name, r.has_password,
         (select count(*) from public.rm_members m where m.room_id = i.room_id),
         i.invited_by_email, i.status, i.created_at, i.responded_at
  from public.rm_invites i
  join public.rm_rooms r on r.id = i.room_id
  where i.email = (select lower(email) from auth.users where id = auth.uid())
    and (r.expires_at is null or r.expires_at > now())
  order by i.created_at desc
  limit 100;
$$;

revoke execute on function public.rm_invite(uuid, text) from public, anon;
revoke execute on function public.rm_respond_invite(uuid, boolean) from public, anon;
revoke execute on function public.rm_my_invites() from public, anon;
grant execute on function public.rm_invite(uuid, text) to authenticated;
grant execute on function public.rm_respond_invite(uuid, boolean) to authenticated;
grant execute on function public.rm_my_invites() to authenticated;

-- ---------- Rooms settings (one row per person) ----------
create table if not exists public.rm_user_settings (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  default_expiry_hours int not null default 168 check (default_expiry_hours >= 0 and default_expiry_hours <= 24 * 365),
  notify_messages boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.rm_user_settings enable row level security;
revoke all on public.rm_user_settings from anon;
drop policy if exists "rm settings: own row" on public.rm_user_settings;
create policy "rm settings: own row" on public.rm_user_settings for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

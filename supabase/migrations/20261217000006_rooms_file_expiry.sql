-- Rooms: shared files are deleted 7 days after upload (owner's decision, 17 Dec 2026),
-- even in rooms that never expire. The message stays, marked "file removed", so the
-- conversation still makes sense. The rm-cleanup Edge Function does the deleting.

alter table public.rm_messages add column if not exists file_deleted_at timestamptz;

-- A message must have text, a file, or be a removed file (name kept for the history)
alter table public.rm_messages drop constraint if exists rm_messages_check;
alter table public.rm_messages add constraint rm_messages_check
  check (body is not null or file_path is not null or file_name is not null);

-- Finds old files quickly
create index if not exists rm_messages_file_age_idx
  on public.rm_messages(created_at) where file_path is not null;

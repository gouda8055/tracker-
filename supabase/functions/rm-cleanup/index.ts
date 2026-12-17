// Rooms cleanup (Supabase Edge Function "rm-cleanup", deployed with "Verify JWT" off).
// Deletes rooms whose expiry time has passed, with all their messages and files,
// and removes any shared file older than 7 days (the message itself stays).
// Safe to call by anyone: it only ever removes rooms that have already expired.
// Called every 10 minutes by the pg_cron job in migration 20261217000005_rooms.sql,
// and right away when a room owner presses "Delete room".
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const FILE_DAYS = 7;

Deno.serve(async () => {
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: rooms, error } = await sb
    .from("rm_rooms")
    .select("id")
    .not("expires_at", "is", null)
    .lte("expires_at", new Date().toISOString())
    .limit(100);
  if (error) return new Response(JSON.stringify({ error: error.message }), { status: 500 });

  let filesRemoved = 0;
  for (const room of rooms ?? []) {
    // remove all files in the room folder
    while (true) {
      const { data: files } = await sb.storage.from("rm-files").list(room.id, { limit: 100 });
      if (!files || files.length === 0) break;
      const paths = files.map((f) => `${room.id}/${f.name}`);
      await sb.storage.from("rm-files").remove(paths);
      filesRemoved += paths.length;
      if (files.length < 100) break;
    }
    await sb.from("rm_rooms").delete().eq("id", room.id);
  }
  // Files are kept for 7 days only (even in rooms that never expire).
  // The message stays, marked as "file removed".
  const weekAgo = new Date(Date.now() - FILE_DAYS * 24 * 3600 * 1000).toISOString();
  const { data: old } = await sb
    .from("rm_messages")
    .select("id,file_path")
    .not("file_path", "is", null)
    .lte("created_at", weekAgo)
    .limit(500);
  if (old && old.length) {
    const { error: rmError } = await sb.storage.from("rm-files").remove(old.map((m) => m.file_path as string));
    // Only mark them removed once storage really deleted them (otherwise try again next run)
    if (!rmError) {
      await sb
        .from("rm_messages")
        .update({ file_path: null, file_deleted_at: new Date().toISOString() })
        .in("id", old.map((m) => m.id));
      filesRemoved += old.length;
    }
  }

  return new Response(JSON.stringify({ roomsDeleted: rooms?.length ?? 0, filesRemoved }), {
    headers: { "Content-Type": "application/json" },
  });
});

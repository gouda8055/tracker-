// Rooms cleanup (Supabase Edge Function "rm-cleanup", deployed with "Verify JWT" off).
// Deletes rooms whose expiry time has passed, with all their messages and files.
// Safe to call by anyone: it only ever removes rooms that have already expired.
// Called every 10 minutes by the pg_cron job in migration 20261217000005_rooms.sql,
// and right away when a room owner presses "Delete room".
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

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
  return new Response(JSON.stringify({ roomsDeleted: rooms?.length ?? 0, filesRemoved }), {
    headers: { "Content-Type": "application/json" },
  });
});

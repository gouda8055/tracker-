"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { cacheBelongsTo } from "@/lib/data-cache";
import { SUPABASE_KEY, SUPABASE_URL } from "./env";

let client: SupabaseClient | null = null;

/** The database connection used by pages in the browser (one shared copy). */
export function supabase(): SupabaseClient {
  if (!client) {
    client = createBrowserClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: {
        // The default lock (stops two tabs refreshing the login at once) can get stuck in
        // Safari, and then every request waits forever ("Saving…" never ends). Run without it;
        // Supabase tolerates the rare double refresh.
        lock: async (_name, _timeout, fn) => fn(),
      },
    });
    client.auth.onAuthStateChange((_event, session) => cacheBelongsTo(session?.user.id ?? null));
  }
  return client;
}

/**
 * Who is signed in, read from this device (no trip to the database, so it's instant).
 * Only for showing names and picking rows: the database checks the login itself every time.
 */
export async function currentUser(): Promise<User | null> {
  const { data } = await supabase().auth.getSession();
  return data.session?.user ?? null;
}

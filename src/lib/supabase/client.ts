"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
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
  }
  return client;
}

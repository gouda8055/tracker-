"use client";

import { supabase } from "@/lib/supabase/client";
import { useData } from "@/lib/use-data";
import type { Settings } from "@/lib/types";

export const DEFAULT_SETTINGS = { budget_warn_pct: 80, backup_reminder_days: 14, last_backup_at: null };

/** Your settings row (made on first sign-in). Falls back to defaults. */
export async function loadSettings(): Promise<Pick<Settings, "budget_warn_pct" | "backup_reminder_days" | "last_backup_at"> & { id?: string }> {
  const { data } = await supabase().from("settings").select("*").maybeSingle();
  if (data) return data;
  // Not there yet (e.g. very first visit): create it, then use defaults
  await supabase().rpc("bootstrap_user");
  return DEFAULT_SETTINGS;
}

export function useSettings() {
  return useData(loadSettings, []);
}

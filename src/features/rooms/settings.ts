"use client";

import { supabase } from "@/lib/supabase/client";

/** Fired after an invite is sent or answered, so the Invites badge refreshes. */
export const ROOMS_INVITES_CHANGED = "rooms:invites-changed";

export type RoomsSettings = { default_expiry_hours: number; notify_messages: boolean };

export const DEFAULT_ROOMS_SETTINGS: RoomsSettings = { default_expiry_hours: 24 * 7, notify_messages: false };

/** Your Rooms settings (defaults when you haven't saved any yet). */
export async function loadRoomsSettings(): Promise<RoomsSettings> {
  const { data } = await supabase()
    .from("rm_user_settings")
    .select("default_expiry_hours,notify_messages")
    .maybeSingle();
  return { ...DEFAULT_ROOMS_SETTINGS, ...(data ?? {}) };
}

export async function saveRoomsSettings(values: RoomsSettings) {
  const db = supabase();
  const { data } = await db.auth.getUser();
  if (!data.user) throw new Error("Please sign in again.");
  const { error } = await db
    .from("rm_user_settings")
    .upsert({ user_id: data.user.id, ...values, updated_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
}

"use client";

import { supabase } from "@/lib/supabase/client";
import { must } from "@/lib/use-data";
import { weekRange } from "@/lib/dates";
import { todayISO } from "@/lib/format";
import type { ContactRow } from "@/lib/types";

export type FollowUpQueue = {
  overdue: ContactRow[];
  today: ContactRow[];
  thisWeek: ContactRow[];
};

/** Contacts to get back to, grouped Overdue / Today / Rest of this week. */
export async function loadFollowUps(): Promise<FollowUpQueue> {
  const today = todayISO();
  const { to: weekEnd } = weekRange(today);
  const rows = must(
    await supabase()
      .from("contacts")
      .select("*")
      .not("next_follow_up_date", "is", null)
      .not("follow_up_status", "in", '("Done","Not relevant")')
      .lte("next_follow_up_date", weekEnd)
      .order("next_follow_up_date"),
  ) as ContactRow[];
  return {
    overdue: rows.filter((c) => c.next_follow_up_date! < today),
    today: rows.filter((c) => c.next_follow_up_date === today),
    thisWeek: rows.filter((c) => c.next_follow_up_date! > today),
  };
}

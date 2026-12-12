"use client";

// Backup, restore, sample data and "delete everything".
// All of it runs in your browser against your own rows (the database's
// Row Level Security only ever lets you touch your own data).

import { supabase } from "@/lib/supabase/client";
import { fetchAll, friendlyError, logActivity } from "@/lib/db";
import { downloadBlob } from "@/lib/download";
import { todayISO } from "@/lib/format";
import { addDays } from "@/lib/dates";
import { ALL_TABLES, type TableName } from "@/lib/types";

type Row = Record<string, unknown> & { id: string };
export type Backup = { app: "business-activity-tracker"; version: 1; exported_at: string; tables: Partial<Record<TableName, Row[]>> };

// ---------- Backup ----------

export async function downloadBackup(): Promise<number> {
  const tables: Backup["tables"] = {};
  let count = 0;
  for (const table of ALL_TABLES) {
    const rows = await fetchAll<Row>(table);
    tables[table] = rows;
    count += rows.length;
  }
  const backup: Backup = { app: "business-activity-tracker", version: 1, exported_at: new Date().toISOString(), tables };
  downloadBlob(new Blob([JSON.stringify(backup, null, 1)], { type: "application/json" }), `Tracker_backup_${todayISO()}.json`);
  await supabase().from("settings").update({ last_backup_at: new Date().toISOString() }).not("id", "is", null);
  return count;
}

export function readBackup(text: string): Backup {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("This file isn't a Tracker backup (it isn't valid JSON).");
  }
  const b = parsed as Backup;
  if (!b || b.app !== "business-activity-tracker" || !b.tables) throw new Error("This file isn't a Tracker backup.");
  return b;
}

// ---------- Delete ----------

/** Deletes every row you own (children first). Keeps your settings row. */
export async function deleteEverything(opts: { reseed: boolean }) {
  const db = supabase();
  for (const table of [...ALL_TABLES].reverse()) {
    if (table === "settings") continue;
    const { error } = await db.from(table).delete().not("id", "is", null);
    if (error) throw new Error(`${table}: ${friendlyError(error)}`);
  }
  if (opts.reseed) await db.rpc("bootstrap_user"); // put the starter categories back
}

// ---------- Restore ----------

/**
 * Puts a backup back.
 * merge   = add what's missing and update what's there (nothing is deleted)
 * replace = delete everything first, then load the backup
 */
export async function restoreBackup(backup: Backup, mode: "merge" | "replace", onStep?: (msg: string) => void) {
  const db = supabase();
  if (mode === "replace") {
    onStep?.("Deleting current data…");
    await deleteEverything({ reseed: false });
  }
  let restored = 0;
  let skipped = 0;

  // Categories and tags are matched by name, because names must be unique.
  const idMap = { categories: new Map<string, string>(), tags: new Map<string, string>() };
  for (const table of ["categories", "tags"] as const) {
    const { data: existing } = await db.from(table).select("id,name");
    const byName = new Map((existing ?? []).map((r) => [String(r.name).toLowerCase(), r.id as string]));
    for (const row of backup.tables[table] ?? []) {
      const match = byName.get(String(row.name).toLowerCase());
      if (match && match !== row.id) idMap[table].set(row.id, match);
    }
  }

  for (const table of ALL_TABLES) {
    const rows = backup.tables[table] ?? [];
    if (!rows.length) continue;
    onStep?.(`Restoring ${table.replace("_", " ")}…`);

    if (table === "settings") {
      const s = rows[0];
      await db
        .from("settings")
        .update({ budget_warn_pct: s.budget_warn_pct, backup_reminder_days: s.backup_reminder_days })
        .not("id", "is", null);
      continue;
    }

    const prepared = rows
      .filter((r) => !((table === "categories" || table === "tags") && idMap[table].has(r.id)))
      .map((r) => {
        const copy: Record<string, unknown> = { ...r };
        delete copy.user_id; // becomes you, whoever made the backup
        delete copy.search_text;
        if ((table === "expenses" || table === "reminders") && copy.category_id) copy.category_id = idMap.categories.get(String(copy.category_id)) ?? copy.category_id;
        if (table === "entity_tags" && copy.tag_id) copy.tag_id = idMap.tags.get(String(copy.tag_id)) ?? copy.tag_id;
        return copy;
      });

    for (let i = 0; i < prepared.length; i += 500) {
      const chunk = prepared.slice(i, i + 500);
      const { error } = await db.from(table).upsert(chunk, { onConflict: "id" });
      if (!error) {
        restored += chunk.length;
        continue;
      }
      // Something in this batch clashed (e.g. same transaction ID saved twice): go one by one
      for (const row of chunk) {
        const { error: rowError } = await db.from(table).upsert(row, { onConflict: "id" });
        if (rowError) skipped++;
        else restored++;
      }
    }
  }
  if (mode === "replace") await db.rpc("bootstrap_user"); // settings row / categories if the backup had none
  await logActivity("backup", null, "restored", `Restored a backup from ${String(backup.exported_at).slice(0, 10)} (${mode})`);
  return { restored, skipped };
}

// ---------- Sample data ----------

export async function removeSampleData() {
  const db = supabase();
  let removed = 0;
  for (const table of [...ALL_TABLES].reverse()) {
    if (table === "settings") continue;
    const { data, error } = await db.from(table).delete().eq("is_sample", true).select("id");
    if (error) throw new Error(friendlyError(error));
    removed += data?.length ?? 0;
  }
  return removed;
}

/** Adds a small set of clearly made-up records, all marked "Sample". */
export async function addSampleData() {
  const db = supabase();
  const S = { is_sample: true };
  const today = todayISO();
  const day = (n: number) => addDays(today, n);
  const one = async <T extends Row>(table: TableName, values: Record<string, unknown>) => {
    const { data, error } = await db.from(table).insert({ ...values, ...S }).select().single();
    if (error) throw new Error(`${table}: ${friendlyError(error)}`);
    return data as T;
  };

  const { data: cats } = await db.from("categories").select("id,name");
  const cat = (name: string) => cats?.find((c) => c.name === name)?.id ?? null;

  const { data: oldTag } = await db.from("tags").select("*").eq("name", "Sample tag").maybeSingle();
  const tag = (oldTag as Row | null) ?? (await one("tags", { name: "Sample tag" }));
  const p1 = await one("projects", {
    name: "Sample: Website for Demo Bakery",
    client_org: "Demo Bakery (made up)",
    budget_inr: 150000,
    status: "Active",
    notes: "Example project — remove from Settings.",
  });
  const p2 = await one("projects", {
    name: "Sample: Trade fair stall",
    client_org: "Example Expo Pvt Ltd (made up)",
    budget_inr: 40000,
    status: "Active",
  });
  const ev1 = await one("events", {
    name: "Sample: Startup Meetup",
    start_date: day(-10),
    end_date: day(-10),
    location: "Bengaluru",
    organizer: "Example Founders Club",
    cost_inr: 500,
    purpose: "Meet possible clients",
    project_id: p2.id,
    attended: "yes",
  });
  await one("events", {
    name: "Sample: Design Summit",
    start_date: day(12),
    end_date: day(13),
    location: "Pune",
    organizer: "Imaginary Events",
    cost_inr: 2500,
    project_id: p1.id,
    attended: "unknown",
  });
  await one("event_outcomes", { event_id: ev1.id, type: "next_step", text: "Send proposal to Asha", done: false });
  await one("event_outcomes", { event_id: ev1.id, type: "idea", text: "Offer a starter website package", done: false });

  const expenses: [number, number, string, string, string, string | null][] = [
    [-25, 18500, "Sample Hosting Co", "Software", "Card", p1.id],
    [-18, 3200, "Sample Print Shop", "Printing", "UPI", p2.id],
    [-10, 500, "Example Founders Club", "Event tickets", "UPI", p2.id],
    [-9, 840, "Sample Cafe", "Food", "UPI", p2.id],
    [-4, 2150, "Sample Cabs", "Travel", "UPI", p1.id],
    [-40, 12000, "Sample Stall Rentals", "Other", "Bank transfer", p2.id],
    [-2, 26000, "Sample Stall Rentals", "Other", "Bank transfer", p2.id],
  ];
  let first: Row | null = null;
  for (const [d, amount, vendor, category, method, project] of expenses) {
    const e = await one("expenses", {
      amount_inr: amount,
      date: day(d),
      vendor,
      category_id: cat(category),
      payment_method: method,
      project_id: project,
      event_id: vendor === "Example Founders Club" ? ev1.id : null,
      source: "manual",
    });
    first ??= e;
  }
  await one("incomes", { amount_inr: 75000, date: day(-15), from_name: "Demo Bakery (made up)", project_id: p1.id, method: "Bank transfer", source: "manual" });

  const c1 = await one("contacts", {
    full_name: "Asha Example (Sample)",
    company: "Demo Bakery (made up)",
    role: "Founder",
    phones: [],
    email: "asha@example.com",
    met_at_event_id: ev1.id,
    follow_up_status: "To follow up",
    next_follow_up_date: day(-1),
    next_step: "Send website proposal",
  });
  await one("contacts", {
    full_name: "Ravi Placeholder (Sample)",
    company: "Example Expo Pvt Ltd (made up)",
    role: "Manager",
    phones: [],
    follow_up_status: "Waiting",
    next_follow_up_date: day(3),
    met_at_event_id: ev1.id,
  });
  await one("interactions", { contact_id: c1.id, date: day(-10), channel: "event", summary: "Met at the meetup; wants a new website." });
  await one("entity_tags", { tag_id: tag.id, entity_type: "project", entity_id: p1.id });
  if (first) await one("entity_tags", { tag_id: tag.id, entity_type: "expense", entity_id: first.id });
  await logActivity("sample", null, "created", "Added sample data");
}

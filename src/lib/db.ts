"use client";

// Small helpers for saving, changing and deleting records.
// Every change also writes a line to the activity log (shown on the dashboard).

import { toast } from "sonner";
import { supabase } from "@/lib/supabase/client";
import type { EntityType, TableName } from "@/lib/types";

type Row = Record<string, unknown> & { id: string };

const SAVE_TIMEOUT_MS = 20_000;

/** Gives up waiting after 20 seconds so the Save button never stays stuck. */
async function withTimeout<T>(work: PromiseLike<T>): Promise<T | "timeout"> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<"timeout">((resolve) => {
    timer = setTimeout(() => resolve("timeout"), SAVE_TIMEOUT_MS);
  });
  try {
    return await Promise.race([work, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

const TOO_SLOW =
  "Saving is taking too long. Check your internet, then look at the list before trying again — it may have saved.";

/** Empty text boxes become "no value" (null), and text is trimmed. */
export function clean<T extends Record<string, unknown>>(values: T): T {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(values)) {
    if (typeof value === "string") {
      const trimmed = value.trim();
      out[key] = trimmed === "" ? null : trimmed;
    } else {
      out[key] = value;
    }
  }
  return out as T;
}

/** Turns database error codes into plain sentences. */
export function friendlyError(error: { code?: string; message?: string } | null): string {
  if (!error) return "";
  if (error.code === "23505") {
    if (error.message?.includes("txn_id")) return "This transaction ID is already saved.";
    if (error.message?.includes("upi_ref")) return "This UTR / UPI reference is already saved.";
    if (error.message?.includes("name")) return "That name is already used.";
    return "This is already saved.";
  }
  if (error.code === "23514") return "Some values are not allowed. Please check the form.";
  if (error.code === "23503") return "A linked project, event, contact or tag no longer exists. Please pick it again.";
  if (error.code === "42501") return "You don't have permission to do that.";
  if (error.message?.toLowerCase().includes("fetch")) return "Can't reach the database. Check your internet.";
  return error.message || "Something went wrong.";
}

export function logActivity(
  entityType: string,
  entityId: string | null,
  action: "created" | "updated" | "deleted" | "restored" | string,
  summary: string,
): Promise<void> {
  // Written in the background: saving should not wait for the history note.
  void supabase()
    .from("activity_log")
    .insert({ entity_type: entityType, entity_id: entityId, action, summary })
    .then(({ error }) => {
      if (error) console.warn("Activity note not saved:", error.message);
    });
  return Promise.resolve();
}

/** Adds a record. Returns the saved row, or null after showing the error. */
export async function insertRow<T extends Row>(
  table: TableName,
  values: Record<string, unknown>,
  log?: { entity: string; summary: string },
): Promise<T | null> {
  const result = await withTimeout(supabase().from(table).insert(clean(values)).select().single());
  if (result === "timeout") {
    toast.error(TOO_SLOW);
    return null;
  }
  const { data, error } = result;
  if (error) {
    toast.error(friendlyError(error));
    return null;
  }
  if (log) await logActivity(log.entity, data.id, "created", log.summary);
  return data as T;
}

/** Changes a record. Returns the updated row, or null after showing the error. */
export async function updateRow<T extends Row>(
  table: TableName,
  id: string,
  values: Record<string, unknown>,
  log?: { entity: string; summary: string },
): Promise<T | null> {
  const result = await withTimeout(supabase().from(table).update(clean(values)).eq("id", id).select().single());
  if (result === "timeout") {
    toast.error(TOO_SLOW);
    return null;
  }
  const { data, error } = result;
  if (error) {
    toast.error(friendlyError(error));
    return null;
  }
  if (log) await logActivity(log.entity, id, "updated", log.summary);
  return data as T;
}

// When a record is deleted, other records pointing at it lose that link.
// We remember those links so "Undo" can put them back.
const LINKS: Partial<Record<TableName, { table: TableName; column: string }[]>> = {
  projects: [
    { table: "expenses", column: "project_id" },
    { table: "incomes", column: "project_id" },
    { table: "events", column: "project_id" },
  ],
  events: [
    { table: "expenses", column: "event_id" },
    { table: "contacts", column: "met_at_event_id" },
  ],
  categories: [
    { table: "expenses", column: "category_id" },
    { table: "reminders", column: "category_id" },
  ],
  contacts: [{ table: "leases", column: "contact_id" }],
  // A rent payment / bill payment stays linked to its income / expense after Undo.
  incomes: [{ table: "rent_charges", column: "income_id" }],
  expenses: [{ table: "reminder_completions", column: "expense_id" }],
};

// Child records that are deleted together with their parent.
const CHILDREN: Partial<Record<TableName, { table: TableName; column: string }[]>> = {
  events: [{ table: "event_outcomes", column: "event_id" }],
  contacts: [{ table: "interactions", column: "contact_id" }],
  tags: [{ table: "entity_tags", column: "tag_id" }],
  reminders: [{ table: "reminder_completions", column: "reminder_id" }],
};

/**
 * Deletes a record and shows a toast with an "Undo" button.
 * Undo puts back the record, its tags, its child records and links to it.
 */
export async function deleteWithUndo(
  table: TableName,
  row: Row,
  opts: { entity: EntityType | string; label: string; onChange?: () => void },
): Promise<boolean> {
  const db = supabase();

  // 1. Remember everything that will be removed or unlinked
  const { data: tagLinks } = await db.from("entity_tags").select("*").eq("entity_id", row.id);
  const children: { table: TableName; rows: Row[] }[] = [];
  for (const child of CHILDREN[table] ?? []) {
    const { data } = await db.from(child.table).select("*").eq(child.column, row.id);
    if (data?.length) children.push({ table: child.table, rows: data as Row[] });
  }
  const links: { table: TableName; column: string; ids: string[] }[] = [];
  for (const link of LINKS[table] ?? []) {
    const { data } = await db.from(link.table).select("id").eq(link.column, row.id);
    if (data?.length) links.push({ ...link, ids: data.map((r) => r.id as string) });
  }

  // 2. Delete
  if (tagLinks?.length) await db.from("entity_tags").delete().eq("entity_id", row.id);
  const { error } = await db.from(table).delete().eq("id", row.id);
  if (error) {
    toast.error(friendlyError(error));
    return false;
  }
  await logActivity(String(opts.entity), row.id, "deleted", `Deleted ${opts.label}`);
  opts.onChange?.();

  // 3. Offer Undo
  toast.success(`Deleted ${opts.label}`, {
    duration: 8000,
    action: {
      label: "Undo",
      onClick: async () => {
        const { error: restoreError } = await db.from(table).insert(withoutGenerated(row));
        if (restoreError) {
          toast.error(friendlyError(restoreError));
          return;
        }
        for (const child of children) await db.from(child.table).insert(child.rows.map(withoutGenerated));
        if (tagLinks?.length) await db.from("entity_tags").insert(tagLinks.map(withoutGenerated));
        for (const link of links) {
          await db.from(link.table).update({ [link.column]: row.id }).in("id", link.ids);
        }
        await logActivity(String(opts.entity), row.id, "restored", `Restored ${opts.label}`);
        toast.success(`Restored ${opts.label}`);
        opts.onChange?.();
      },
    },
  });
  return true;
}

/** Columns the database fills in by itself must not be sent back. */
function withoutGenerated(row: Row) {
  const copy: Record<string, unknown> = { ...row };
  delete copy.search_text;
  return copy;
}

/** Reads every row of a table (more than the usual 1000-row limit), oldest first. */
export async function fetchAll<T>(table: TableName, onlySample?: boolean): Promise<T[]> {
  const pageSize = 1000;
  const all: T[] = [];
  for (let from = 0; ; from += pageSize) {
    let query = supabase().from(table).select("*").order("created_at").order("id").range(from, from + pageSize - 1);
    if (onlySample) query = query.eq("is_sample", true);
    const { data, error } = await query;
    if (error) throw new Error(friendlyError(error));
    all.push(...((data ?? []) as T[]).map((r) => withoutGenerated(r as Row) as T));
    if (!data || data.length < pageSize) break;
  }
  return all;
}

/**
 * Runs a query page by page and returns every row (Supabase sends at most 1000 at a time).
 * Pass a function that builds the query for a given range.
 */
export async function selectAllPages<T>(
  build: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<T[]> {
  const pageSize = 1000;
  const all: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await build(from, from + pageSize - 1);
    if (error) throw new Error(error.message);
    all.push(...(data ?? []));
    if (!data || data.length < pageSize) break;
  }
  return all;
}

/** Adds up amount_inr per project: Map(project_id → total). */
export async function totalsByProject(table: "expenses" | "incomes"): Promise<Map<string, number>> {
  const rows = await selectAllPages<{ project_id: string | null; amount_inr: number }>((from, to) =>
    supabase().from(table).select("project_id,amount_inr").not("project_id", "is", null).order("id").range(from, to),
  );
  const totals = new Map<string, number>();
  for (const r of rows) {
    if (r.project_id) totals.set(r.project_id, (totals.get(r.project_id) ?? 0) + Number(r.amount_inr));
  }
  return totals;
}

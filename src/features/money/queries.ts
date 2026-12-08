"use client";

// Building the filtered expense / income lists (used by the Money page,
// project pages, CSV export and the dashboard links).

import { supabase } from "@/lib/supabase/client";
import { selectAllPages } from "@/lib/db";
import { idsWithTag } from "@/lib/lookups";
import type { Expense, Income } from "@/lib/types";

export type MoneyFilters = {
  from?: string;
  to?: string;
  project?: string; // project id, or "none" for "no project"
  category?: string;
  method?: string;
  reimb?: string;
  tag?: string;
  event?: string;
};

export function filtersFromParams(search: URLSearchParams): MoneyFilters {
  const pick = (k: string) => search.get(k) ?? undefined;
  return {
    from: pick("from"),
    to: pick("to"),
    project: pick("project"),
    category: pick("category"),
    method: pick("method"),
    reimb: pick("reimb"),
    tag: pick("tag"),
    event: pick("event"),
  };
}

export async function loadExpenses(f: MoneyFilters): Promise<Expense[]> {
  const tagIds = f.tag ? await idsWithTag("expense", f.tag) : null;
  if (tagIds && tagIds.length === 0) return [];
  return selectAllPages<Expense>((from, to) => {
    let q = supabase().from("expenses").select("*").order("date", { ascending: false }).order("created_at", { ascending: false });
    if (f.from) q = q.gte("date", f.from);
    if (f.to) q = q.lte("date", f.to);
    if (f.project === "none") q = q.is("project_id", null);
    else if (f.project) q = q.eq("project_id", f.project);
    if (f.category) q = q.eq("category_id", f.category);
    if (f.method) q = q.eq("payment_method", f.method);
    if (f.reimb) q = q.eq("reimbursement_status", f.reimb);
    if (f.event) q = q.eq("event_id", f.event);
    if (tagIds) q = q.in("id", tagIds);
    return q.range(from, to);
  });
}

export async function loadIncomes(f: MoneyFilters): Promise<Income[]> {
  const tagIds = f.tag ? await idsWithTag("income", f.tag) : null;
  if (tagIds && tagIds.length === 0) return [];
  return selectAllPages<Income>((from, to) => {
    let q = supabase().from("incomes").select("*").order("date", { ascending: false }).order("created_at", { ascending: false });
    if (f.from) q = q.gte("date", f.from);
    if (f.to) q = q.lte("date", f.to);
    if (f.project === "none") q = q.is("project_id", null);
    else if (f.project) q = q.eq("project_id", f.project);
    if (f.method) q = q.eq("method", f.method);
    if (tagIds) q = q.in("id", tagIds);
    return q.range(from, to);
  });
}

export function sumAmounts(rows: { amount_inr: number }[]) {
  return rows.reduce((total, r) => total + Number(r.amount_inr), 0);
}

"use client";

// Loading data for the Reminders section.

import { toast } from "sonner";
import { supabase } from "@/lib/supabase/client";
import { friendlyError, logActivity, selectAllPages } from "@/lib/db";
import { must } from "@/lib/use-data";
import { formatINR, todayISO } from "@/lib/format";
import { addDays } from "@/lib/dates";
import { loadFollowUps } from "@/features/contacts/follow-ups";
import type { Lease, Property, Reminder, ReminderKind, RentCharge } from "@/lib/types";
import { needsAttention } from "./logic";

/** How many days ahead rent counts as "coming up". */
export const RENT_SOON_DAYS = 7;

export type ChargeWithLease = RentCharge & {
  leases: (Pick<Lease, "id" | "property_id" | "contact_id"> & {
    properties: Pick<Property, "id" | "name"> | null;
    contacts: { id: string; full_name: string } | null;
  }) | null;
};

const CHARGE_SELECT = "*, leases(id, property_id, contact_id, properties(id, name), contacts(id, full_name))";

/** Makes sure this month's rent rows exist (safe to call often). Returns how many were added. */
export async function generateRent(): Promise<number> {
  const { data, error } = await supabase().rpc("generate_rent_charges");
  if (error) throw new Error(friendlyError(error));
  return Number(data ?? 0);
}

/** Unpaid rent that is overdue or due within the next week, oldest first. */
export async function loadRentDue(): Promise<ChargeWithLease[]> {
  const read = () =>
    supabase()
      .from("rent_charges")
      .select(CHARGE_SELECT)
      .is("paid_on", null)
      .lte("due_date", addDays(todayISO(), RENT_SOON_DAYS))
      .order("due_date");
  // Both at once; almost always nothing new was added, so one trip is enough
  const [added, first] = await Promise.all([generateRent(), read()]);
  return must(added > 0 ? await read() : first) as ChargeWithLease[];
}

export async function loadChargesForLeases(leaseIds: string[]): Promise<RentCharge[]> {
  if (!leaseIds.length) return [];
  return must(
    await supabase().from("rent_charges").select("*").in("lease_id", leaseIds).order("period", { ascending: false }),
  ) as RentCharge[];
}

export async function loadReminders(kind: ReminderKind): Promise<Reminder[]> {
  return must(
    await supabase().from("reminders").select("*").eq("kind", kind).order("due_date").order("title"),
  ) as Reminder[];
}

export type AttentionItem = {
  key: string;
  section: "rent" | "bills" | "emis" | "follow-ups" | "renewals" | "tax";
  title: string;
  detail: string;
  due: string;
  soonDays: number;
  href: string;
};

const SECTION_OF: Record<ReminderKind, AttentionItem["section"] | null> = {
  bill: "bills",
  emi: "emis",
  renewal: "renewals",
  tax: "tax",
  custom: null,
};

/** Everything across the Reminders section that is overdue or coming up soon. */
export async function loadAttention(followUps = loadFollowUps()): Promise<AttentionItem[]> {
  const today = todayISO();
  const [rent, reminders, queue] = await Promise.all([
    loadRentDue(),
    supabase()
      .from("reminders")
      .select("*")
      .eq("status", "active")
      .lte("due_date", addDays(today, 90))
      .order("due_date")
      .then((r) => must(r) as Reminder[]),
    followUps,
  ]);
  const items: AttentionItem[] = [];
  for (const c of rent) {
    items.push({
      key: `rent-${c.id}`,
      section: "rent",
      title: `Rent from ${c.leases?.contacts?.full_name ?? "tenant"}`,
      detail: `${c.leases?.properties?.name ?? "Property"} · ${formatINR(c.amount_inr)}`,
      due: c.due_date,
      soonDays: RENT_SOON_DAYS,
      href: "/reminders/rent",
    });
  }
  for (const r of reminders) {
    const section = SECTION_OF[r.kind];
    if (!section || !needsAttention(r.due_date, today, r.remind_days_before)) continue;
    items.push({
      key: `rem-${r.id}`,
      section,
      title: r.title,
      detail: [r.subtype, r.amount_inr ? formatINR(r.amount_inr) : null].filter(Boolean).join(" · "),
      due: r.due_date,
      soonDays: r.remind_days_before,
      href: `/reminders/${section}`,
    });
  }
  for (const c of [...queue.overdue, ...queue.today]) {
    items.push({
      key: `fu-${c.id}`,
      section: "follow-ups",
      title: `Follow up with ${c.full_name}`,
      detail: c.next_step ?? c.company ?? "",
      due: c.next_follow_up_date!,
      soonDays: 0,
      href: `/contacts/${c.id}`,
    });
  }
  return items.sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : a.title.localeCompare(b.title)));
}

// ---------- Actions ----------

/** Marks rent paid (saves an income) and offers Undo. Returns true when saved. */
export async function markRentPaid(
  charge: ChargeWithLease | RentCharge,
  values: { paid_on: string; amount: number; method: string; upi_ref: string },
  label: string,
  onChange: () => void,
): Promise<boolean> {
  const db = supabase();
  const { data: incomeId, error } = await db.rpc("mark_rent_paid", {
    p_charge_id: charge.id,
    p_paid_on: values.paid_on,
    p_amount: values.amount,
    p_method: values.method,
    p_upi_ref: values.upi_ref.trim() || null,
  });
  if (error) {
    toast.error(friendlyError(error));
    return false;
  }
  await logActivity("income", incomeId as string, "created", `Rent received ${formatINR(values.amount)} · ${label}`);
  onChange();
  toast.success("Rent marked as paid and saved in your income", {
    duration: 8000,
    action: {
      label: "Undo",
      onClick: async () => {
        const { error: undoError } = await db.rpc("undo_rent_payment", { p_charge_id: charge.id });
        if (undoError) {
          toast.error(friendlyError(undoError));
          return;
        }
        await logActivity("income", null, "deleted", `Took back rent payment · ${label}`);
        toast.success("Payment taken back");
        onChange();
      },
    },
  });
  return true;
}

export async function undoRentPayment(charge: RentCharge, label: string, onChange: () => void) {
  const { error } = await supabase().rpc("undo_rent_payment", { p_charge_id: charge.id });
  if (error) {
    toast.error(friendlyError(error));
    return;
  }
  await logActivity("income", null, "deleted", `Took back rent payment · ${label}`);
  toast.success("Marked as unpaid. The income was removed.");
  onChange();
}

/** Marks a reminder paid / done and offers Undo. */
export async function completeReminder(
  reminder: Reminder,
  values: { done_on: string; amount: number | null; method: string; save_expense: boolean },
  doneWord: string,
  onChange: () => void,
): Promise<boolean> {
  const db = supabase();
  const { data: completionId, error } = await db.rpc("complete_reminder", {
    p_reminder_id: reminder.id,
    p_done_on: values.done_on,
    p_amount: values.amount,
    p_payment_method: values.method,
    p_save_expense: values.save_expense,
  });
  if (error) {
    toast.error(friendlyError(error));
    return false;
  }
  await logActivity(
    "reminder",
    reminder.id,
    "updated",
    `${doneWord}: ${reminder.title}${values.amount ? ` (${formatINR(values.amount)})` : ""}`,
  );
  onChange();
  toast.success(values.save_expense ? `${doneWord} and saved in your expenses` : doneWord, {
    duration: 8000,
    action: {
      label: "Undo",
      onClick: () => undoCompletion(completionId as string, reminder.title, onChange),
    },
  });
  return true;
}

export async function undoCompletion(completionId: string, title: string, onChange: () => void) {
  const { error } = await supabase().rpc("undo_reminder_completion", { p_completion_id: completionId });
  if (error) {
    toast.error(friendlyError(error));
    return;
  }
  await logActivity("reminder", null, "restored", `Took back: ${title}`);
  toast.success("Taken back");
  onChange();
}

/** Expenses of the last 6 months, for bill suggestions. */
export async function loadRecentExpenses() {
  const from = addDays(todayISO(), -186);
  return selectAllPages<{ vendor: string | null; amount_inr: number; date: string; category_id: string | null }>((a, b) =>
    supabase().from("expenses").select("vendor,amount_inr,date,category_id").gte("date", from).order("id").range(a, b),
  );
}

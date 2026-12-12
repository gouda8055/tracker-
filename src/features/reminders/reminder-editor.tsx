"use client";

import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Trash2, Undo2 } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Card, ErrorBox, Loading, Money } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldRow, MONEY_RE, Options, selectClass, showFormProblem, toNumberOrNull } from "@/components/form";
import { deleteWithUndo, insertRow, updateRow } from "@/lib/db";
import { supabase } from "@/lib/supabase/client";
import { loadLookups, type Lookups } from "@/lib/lookups";
import { must, useData } from "@/lib/use-data";
import { formatDate, todayISO } from "@/lib/format";
import { REPEATS, type Reminder, type ReminderCompletion, type ReminderKind } from "@/lib/types";
import { nextDateOn, REPEAT_LABEL } from "./logic";
import { undoCompletion } from "./queries";
import { KIND_TEXT, SECTION_FOR_KIND, SECTIONS } from "./sections";
import { RemindersNav } from "./reminders-nav";

const KINDS = SECTIONS.filter((s) => s.kind).map((s) => ({ value: s.kind!, label: s.label }));
const REMIND_CHOICES = [0, 1, 3, 5, 7, 15, 30].map((n) => ({
  value: String(n),
  label: n === 0 ? "On the day" : `${n} ${n === 1 ? "day" : "days"} before`,
}));
const ALL_MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

const optionalMoney = z
  .string()
  .refine((v) => !v.trim() || (MONEY_RE.test(v.replace(/,/g, "").trim()) && Number(v.replace(/,/g, "")) > 0), "Enter an amount like 1200");
const optionalCount = z.string().refine((v) => !v.trim() || /^\d{1,4}$/.test(v.trim()), "Enter a whole number like 36");

const schema = z
  .object({
    kind: z.enum(["bill", "emi", "renewal", "tax", "custom"]),
    title: z.string().trim().min(1, "Please give it a name, like “Electricity”."),
    subtype: z.string(),
    amount_inr: optionalMoney,
    due_date: z.string().min(1, "Pick the due date."),
    repeat: z.enum(REPEATS),
    remind_days_before: z.string(),
    category_id: z.string(),
    lender: z.string(),
    total_installments: optionalCount,
    installments_paid: optionalCount,
    notes: z.string(),
  })
  .refine(
    (v) => !v.total_installments.trim() || Number(v.installments_paid || 0) <= Number(v.total_installments),
    { path: ["installments_paid"], message: "This can't be more than the total number of instalments." },
  )
  .refine((v) => !v.total_installments.trim() || Number(v.total_installments) > 0, {
    path: ["total_installments"],
    message: "Enter 1 or more.",
  });
type Values = z.infer<typeof schema>;

export function ReminderEditor({ edit = false }: { edit?: boolean }) {
  const params = useParams<{ id?: string }>();
  const id = edit ? params.id : undefined;
  const { data, loading, error, reload } = useData(async () => {
    const lookups = await loadLookups();
    if (!id) return { lookups, reminder: undefined, history: [] as ReminderCompletion[] };
    const db = supabase();
    const reminder = must(await db.from("reminders").select("*").eq("id", id).maybeSingle()) as Reminder | null;
    if (!reminder) throw new Error("This reminder was not found. It may have been deleted.");
    const history = must(
      await db.from("reminder_completions").select("*").eq("reminder_id", id).order("created_at", { ascending: false }).order("due_date", { ascending: false }),
    ) as ReminderCompletion[];
    return { lookups, reminder, history };
  }, [id]);

  const section = data?.reminder ? SECTION_FOR_KIND[data.reminder.kind] : undefined;
  return (
    <>
      <PageHeader title={edit ? "Edit reminder" : "New reminder"} />
      <RemindersNav current={section?.id ?? "overview"} />
      {loading && <Loading />}
      {error && <ErrorBox message={error} />}
      {data && (
        <div className="grid gap-6">
          <ReminderForm key={data.reminder?.id ?? "new"} reminder={data.reminder} lookups={data.lookups} />
          {data.reminder && <History reminder={data.reminder} history={data.history} onChange={reload} />}
        </div>
      )}
    </>
  );
}

function ReminderForm({ reminder, lookups }: { reminder?: Reminder; lookups: Lookups }) {
  const router = useRouter();
  const search = useSearchParams();
  const today = todayISO();

  // A new reminder can be pre-filled from the address (e.g. "Add as bill" suggestions)
  const kindParam = search.get("kind");
  const startKind: ReminderKind =
    reminder?.kind ?? (KINDS.some((k) => k.value === kindParam) ? (kindParam as ReminderKind) : "bill");
  const day = Number(search.get("day"));
  const startDue = reminder?.due_date ?? (day >= 1 && day <= 31 ? nextDateOn(ALL_MONTHS, day, today) : "");
  const categoryParam = search.get("category") ?? "";

  const { register, handleSubmit, watch, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      kind: startKind,
      title: reminder?.title ?? search.get("title") ?? "",
      subtype: reminder?.subtype ?? "",
      amount_inr: reminder?.amount_inr?.toString() ?? search.get("amount") ?? "",
      due_date: startDue,
      repeat: reminder?.repeat ?? KIND_TEXT[startKind].defaultRepeat,
      remind_days_before: String(reminder?.remind_days_before ?? (startKind === "renewal" ? 15 : 3)),
      category_id: reminder?.category_id ?? (lookups.categories.some((c) => c.id === categoryParam) ? categoryParam : ""),
      lender: reminder?.lender ?? "",
      total_installments: reminder?.total_installments?.toString() ?? "",
      installments_paid: reminder ? String(reminder.installments_paid) : "",
      notes: reminder?.notes ?? "",
    },
  });
  const { errors, isSubmitting } = formState;
  const kind = watch("kind");
  const text = KIND_TEXT[kind];
  const subtypes = text.subtypes;
  const currentSubtype = watch("subtype");

  async function onSubmit(values: Values) {
    const row: Record<string, unknown> = {
      kind: values.kind,
      title: values.title,
      subtype: values.subtype,
      amount_inr: toNumberOrNull(values.amount_inr),
      due_date: values.due_date,
      repeat: values.repeat,
      remind_days_before: Number(values.remind_days_before),
      category_id: values.kind === "tax" ? null : values.category_id,
      lender: values.kind === "emi" ? values.lender : null,
      total_installments: values.kind === "emi" ? toNumberOrNull(values.total_installments) : null,
      installments_paid: values.kind === "emi" ? (toNumberOrNull(values.installments_paid) ?? 0) : 0,
      notes: values.notes,
    };
    // Remember the day it repeats on when the due date is set (keeps "31st" through short months)
    if (!reminder || reminder.due_date !== values.due_date) row.repeat_day = Number(values.due_date.slice(8, 10));
    if (reminder?.status === "done" && values.due_date !== reminder.due_date) row.status = "active";

    const summary = `${reminder ? "Updated" : "Added"} reminder ${values.title} (due ${formatDate(values.due_date)})`;
    const saved = reminder
      ? await updateRow<Reminder>("reminders", reminder.id, row, { entity: "reminder", summary })
      : await insertRow<Reminder>("reminders", row, { entity: "reminder", summary });
    if (!saved) return;
    toast.success(reminder ? "Reminder saved" : "Reminder added");
    router.push(SECTION_FOR_KIND[saved.kind]?.href ?? "/reminders");
  }

  async function remove() {
    if (!reminder) return;
    const ok = await deleteWithUndo("reminders", reminder as unknown as Record<string, unknown> & { id: string }, {
      entity: "reminder",
      label: reminder.title,
    });
    if (ok) router.push(SECTION_FOR_KIND[reminder.kind]?.href ?? "/reminders");
  }

  return (
    <form onSubmit={handleSubmit(onSubmit, showFormProblem)} className="grid max-w-2xl gap-4" noValidate>
      <FieldRow>
        <Field label="Type">
          {(p) => (
            <select {...p} className={selectClass} {...register("kind")}>
              <Options items={KINDS} />
            </select>
          )}
        </Field>
        {subtypes.length > 0 && (
          <Field label="What kind">
            {(p) => (
              <select {...p} className={selectClass} {...register("subtype")}>
                <Options
                  empty="Choose…"
                  items={currentSubtype && !subtypes.includes(currentSubtype) ? [currentSubtype, ...subtypes] : subtypes}
                />
              </select>
            )}
          </Field>
        )}
      </FieldRow>
      <Field label="Name" error={errors.title?.message} hint={kind === "emi" ? "For example “Car loan”." : undefined}>
        {(p) => <Input {...p} {...register("title")} autoFocus={!reminder} />}
      </Field>
      {kind === "emi" && (
        <Field label="Bank or lender">{(p) => <Input {...p} {...register("lender")} />}</Field>
      )}
      <FieldRow>
        <Field label={kind === "emi" ? "Next EMI date" : "Next due date"} error={errors.due_date?.message}>
          {(p) => <Input {...p} type="date" {...register("due_date")} />}
        </Field>
        <Field label={kind === "emi" ? "EMI amount (₹)" : "Amount (₹)"} error={errors.amount_inr?.message} hint="Optional">
          {(p) => <Input {...p} inputMode="decimal" {...register("amount_inr")} />}
        </Field>
      </FieldRow>
      <FieldRow>
        <Field label="Repeats">
          {(p) => (
            <select {...p} className={selectClass} {...register("repeat")}>
              <Options items={REPEATS.map((r) => ({ value: r, label: REPEAT_LABEL[r] }))} />
            </select>
          )}
        </Field>
        <Field label="Show it as coming up">
          {(p) => (
            <select {...p} className={selectClass} {...register("remind_days_before")}>
              <Options items={REMIND_CHOICES} />
            </select>
          )}
        </Field>
      </FieldRow>
      {kind === "emi" && (
        <FieldRow>
          <Field label="Total number of EMIs" error={errors.total_installments?.message} hint="Optional. The loan finishes after the last one.">
            {(p) => <Input {...p} inputMode="numeric" {...register("total_installments")} />}
          </Field>
          <Field label="EMIs already paid" error={errors.installments_paid?.message}>
            {(p) => <Input {...p} inputMode="numeric" {...register("installments_paid")} />}
          </Field>
        </FieldRow>
      )}
      {kind !== "tax" && (
        <Field label="Expense category" hint="Used when you save a payment in your expenses.">
          {(p) => (
            <select {...p} className={selectClass} {...register("category_id")}>
              <Options empty="No category" items={lookups.categories.map((c) => ({ value: c.id, label: c.name }))} />
            </select>
          )}
        </Field>
      )}
      <Field label="Notes" hint={kind === "renewal" ? "For example the policy or vehicle number's last 4 digits." : undefined}>
        {(p) => <Textarea {...p} rows={3} {...register("notes")} />}
      </Field>
      <div className="flex flex-wrap gap-2 pt-2">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Saving…" : reminder ? "Save changes" : text.add}
        </Button>
        <Button type="button" variant="ghost" onClick={() => router.back()}>
          Cancel
        </Button>
        {reminder && (
          <Button type="button" variant="destructive" className="ml-auto" onClick={remove}>
            <Trash2 aria-hidden /> Delete
          </Button>
        )}
      </div>
    </form>
  );
}

function History({ reminder, history, onChange }: { reminder: Reminder; history: ReminderCompletion[]; onChange: () => void }) {
  const text = KIND_TEXT[reminder.kind];
  return (
    <Card title="History" className="max-w-2xl">
      {history.length === 0 ? (
        <p className="text-muted-foreground">Nothing marked as {text.doneShort.toLowerCase()} yet.</p>
      ) : (
        <ul className="divide-y divide-line">
          {history.map((h, i) => (
            <li key={h.id} className="flex flex-wrap items-center gap-3 py-2">
              <span className="flex-1">
                <span className="block font-medium">
                  {text.doneShort} {formatDate(h.done_on)}
                  {h.amount_inr ? (
                    <>
                      {" · "}
                      <Money value={h.amount_inr} />
                    </>
                  ) : null}
                </span>
                <span className="block text-sm text-muted-foreground">
                  Was due {formatDate(h.due_date)}
                  {h.expense_id ? " · saved in expenses" : ""}
                </span>
              </span>
              {i === 0 && (
                <Button type="button" variant="ghost" onClick={() => undoCompletion(h.id, reminder.title, onChange)}>
                  <Undo2 aria-hidden /> Undo
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

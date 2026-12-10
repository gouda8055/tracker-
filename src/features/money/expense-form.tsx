"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldRow, MONEY_RE, Options, selectClass, toNumberOrNull, showFormProblem } from "@/components/form";
import { TagPicker } from "@/components/tag-picker";
import { deleteWithUndo, insertRow, updateRow } from "@/lib/db";
import { formatINR, todayISO } from "@/lib/format";
import { saveTags, type Lookups } from "@/lib/lookups";
import { PAYMENT_METHODS, REIMBURSEMENT_STATUSES, type Expense } from "@/lib/types";
import { DuplicateWarning } from "./duplicate-check";

const money = (msg: string) =>
  z.string().refine((v) => !v.trim() || MONEY_RE.test(v.replace(/,/g, "")), msg);

const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

const schema = z.object({
  amount_inr: z
    .string()
    .refine((v) => MONEY_RE.test(v.replace(/,/g, "")) && Number(v.replace(/,/g, "")) > 0, "Enter the amount, e.g. 1250 or 1250.50"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date"),
  category_id: z.string(),
  vendor: z.string(),
  payment_method: z.enum(PAYMENT_METHODS),
  project_id: z.string(),
  event_id: z.string(),
  reimbursement_status: z.enum(REIMBURSEMENT_STATUSES),
  gst_amount: money("Enter GST like 180 or 180.50"),
  gstin: z.string().refine((v) => !v.trim() || GSTIN_RE.test(v.trim().toUpperCase()), "A GSTIN has 15 characters, e.g. 29ABCDE1234F1Z5"),
  upi_ref: z.string(),
  txn_id: z.string(),
  notes: z.string(),
});
export type ExpenseValues = z.infer<typeof schema>;

export type ExpensePrefill = Partial<ExpenseValues> & { source?: Expense["source"] };

export function ExpenseForm({
  expense,
  prefill,
  tagIds = [],
  lookups,
  onSaved,
  submitLabel,
}: {
  expense?: Expense;
  prefill?: ExpensePrefill;
  tagIds?: string[];
  lookups: Lookups;
  /** Called after saving instead of going to the Money page (used by scanning). */
  onSaved?: (expense: Expense) => void;
  submitLabel?: string;
}) {
  const router = useRouter();
  const [tags, setTags] = useState<string[]>(tagIds);
  const { register, handleSubmit, watch, formState } = useForm<ExpenseValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      amount_inr: expense?.amount_inr?.toString() ?? "",
      date: expense?.date ?? todayISO(),
      category_id: expense?.category_id ?? "",
      vendor: expense?.vendor ?? "",
      payment_method: expense?.payment_method ?? "UPI",
      project_id: expense?.project_id ?? "",
      event_id: expense?.event_id ?? "",
      reimbursement_status: expense?.reimbursement_status ?? "Not claimable",
      gst_amount: expense?.gst_amount?.toString() ?? "",
      gstin: expense?.gstin ?? "",
      upi_ref: expense?.upi_ref ?? "",
      txn_id: expense?.txn_id ?? "",
      notes: expense?.notes ?? "",
      ...prefill,
    },
  });
  const { errors, isSubmitting } = formState;

  async function onSubmit(values: ExpenseValues) {
    const amount = toNumberOrNull(values.amount_inr) ?? 0;
    const row = {
      ...values,
      amount_inr: amount,
      gst_amount: toNumberOrNull(values.gst_amount),
      gstin: values.gstin.trim().toUpperCase(),
      ...(expense ? {} : { source: prefill?.source ?? "manual" }),
    };
    const label = `${formatINR(amount)}${values.vendor.trim() ? ` · ${values.vendor.trim()}` : ""}`;
    const saved = expense
      ? await updateRow<Expense>("expenses", expense.id, row, { entity: "expense", summary: `Updated expense ${label}` })
      : await insertRow<Expense>("expenses", row, { entity: "expense", summary: `Added expense ${label}` });
    if (!saved) return;
    await saveTags("expense", saved.id, tags, !expense);
    toast.success(expense ? "Expense saved" : `Expense of ${formatINR(amount)} added`);
    if (onSaved) onSaved(saved);
    else router.push("/money");
  }

  async function onDelete() {
    if (!expense) return;
    const ok = await deleteWithUndo("expenses", expense, {
      entity: "expense",
      label: `expense of ${formatINR(expense.amount_inr)}`,
    });
    if (ok) router.push("/money");
  }

  return (
    <form onSubmit={handleSubmit(onSubmit, showFormProblem)} className="grid max-w-2xl gap-4" noValidate>
      <FieldRow>
        <Field label="Amount (₹)" error={errors.amount_inr?.message}>
          {(p) => <Input {...p} inputMode="decimal" {...register("amount_inr")} autoFocus={!expense && !prefill} />}
        </Field>
        <Field label="Date" error={errors.date?.message}>
          {(p) => <Input {...p} type="date" {...register("date")} />}
        </Field>
      </FieldRow>
      <FieldRow>
        <Field label="Paid to (vendor)">{(p) => <Input {...p} {...register("vendor")} />}</Field>
        <Field label="Category">
          {(p) => (
            <select {...p} className={selectClass} {...register("category_id")}>
              <Options items={lookups.categories.map((c) => ({ value: c.id, label: c.name }))} empty="No category" />
            </select>
          )}
        </Field>
      </FieldRow>
      <FieldRow>
        <Field label="Project">
          {(p) => (
            <select {...p} className={selectClass} {...register("project_id")}>
              <Options items={lookups.projects.map((x) => ({ value: x.id, label: x.name }))} empty="No project" />
            </select>
          )}
        </Field>
        <Field label="Event (optional)">
          {(p) => (
            <select {...p} className={selectClass} {...register("event_id")}>
              <Options items={lookups.events.map((x) => ({ value: x.id, label: x.name }))} empty="No event" />
            </select>
          )}
        </Field>
      </FieldRow>
      <FieldRow>
        <Field label="Payment method">
          {(p) => (
            <select {...p} className={selectClass} {...register("payment_method")}>
              <Options items={PAYMENT_METHODS} />
            </select>
          )}
        </Field>
        <Field label="Reimbursement">
          {(p) => (
            <select {...p} className={selectClass} {...register("reimbursement_status")}>
              <Options items={REIMBURSEMENT_STATUSES} />
            </select>
          )}
        </Field>
      </FieldRow>
      <FieldRow>
        <Field label="Transaction ID" hint="PhonePe IDs start with T">
          {(p) => <Input {...p} {...register("txn_id")} />}
        </Field>
        <Field label="UTR / UPI reference" hint="12-digit number">
          {(p) => <Input {...p} inputMode="numeric" {...register("upi_ref")} />}
        </Field>
      </FieldRow>
      <DuplicateWarning txnId={watch("txn_id")} upiRef={watch("upi_ref")} ignoreId={expense?.id} />
      <details className="rounded-lg border border-line bg-card p-3">
        <summary className="min-h-8 cursor-pointer font-medium">GST details (optional)</summary>
        <div className="mt-3">
          <FieldRow>
            <Field label="GST amount (₹)" error={errors.gst_amount?.message}>
              {(p) => <Input {...p} inputMode="decimal" {...register("gst_amount")} />}
            </Field>
            <Field label="Vendor GSTIN" error={errors.gstin?.message}>
              {(p) => <Input {...p} className="uppercase" {...register("gstin")} />}
            </Field>
          </FieldRow>
        </div>
      </details>
      <Field label="Notes" hint="Never type full bank account numbers here (last 4 digits at most).">
        {(p) => <Textarea {...p} rows={3} {...register("notes")} />}
      </Field>
      <Field label="Tags">{(p) => <TagPicker id={p.id} allTags={lookups.tags} value={tags} onChange={setTags} />}</Field>
      <div className="flex flex-wrap gap-2 pt-2">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Saving…" : (submitLabel ?? (expense ? "Save changes" : "Add expense"))}
        </Button>
        {!onSaved && (
          <Button type="button" variant="ghost" onClick={() => router.back()}>
            Cancel
          </Button>
        )}
        {expense && (
          <Button type="button" variant="destructive" className="ml-auto" onClick={onDelete}>
            <Trash2 aria-hidden /> Delete
          </Button>
        )}
      </div>
    </form>
  );
}

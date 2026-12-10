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
import { INCOME_METHODS, type Income } from "@/lib/types";
import { DuplicateWarning } from "./duplicate-check";

const schema = z.object({
  amount_inr: z
    .string()
    .refine((v) => MONEY_RE.test(v.replace(/,/g, "")) && Number(v.replace(/,/g, "")) > 0, "Enter the amount, e.g. 25000"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date"),
  from_name: z.string(),
  project_id: z.string(),
  method: z.enum(INCOME_METHODS),
  upi_ref: z.string(),
  txn_id: z.string(),
  notes: z.string(),
});
export type IncomeValues = z.infer<typeof schema>;
export type IncomePrefill = Partial<IncomeValues> & { source?: Income["source"] };

export function IncomeForm({
  income,
  prefill,
  tagIds = [],
  lookups,
  onSaved,
  submitLabel,
}: {
  income?: Income;
  prefill?: IncomePrefill;
  tagIds?: string[];
  lookups: Lookups;
  onSaved?: (income: Income) => void;
  submitLabel?: string;
}) {
  const router = useRouter();
  const [tags, setTags] = useState<string[]>(tagIds);
  const { register, handleSubmit, watch, formState } = useForm<IncomeValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      amount_inr: income?.amount_inr?.toString() ?? "",
      date: income?.date ?? todayISO(),
      from_name: income?.from_name ?? "",
      project_id: income?.project_id ?? "",
      method: (income?.method as IncomeValues["method"]) ?? "UPI",
      upi_ref: income?.upi_ref ?? "",
      txn_id: income?.txn_id ?? "",
      notes: income?.notes ?? "",
      ...prefill,
    },
  });
  const { errors, isSubmitting } = formState;

  async function onSubmit(values: IncomeValues) {
    const amount = toNumberOrNull(values.amount_inr) ?? 0;
    const row = { ...values, amount_inr: amount, ...(income ? {} : { source: prefill?.source ?? "manual" }) };
    const label = `${formatINR(amount)}${values.from_name.trim() ? ` from ${values.from_name.trim()}` : ""}`;
    const saved = income
      ? await updateRow<Income>("incomes", income.id, row, { entity: "income", summary: `Updated income ${label}` })
      : await insertRow<Income>("incomes", row, { entity: "income", summary: `Received ${label}` });
    if (!saved) return;
    await saveTags("income", saved.id, tags, !income);
    toast.success(income ? "Income saved" : `Income of ${formatINR(amount)} added`);
    if (onSaved) onSaved(saved);
    else router.push("/money?tab=income");
  }

  async function onDelete() {
    if (!income) return;
    const ok = await deleteWithUndo("incomes", income, {
      entity: "income",
      label: `income of ${formatINR(income.amount_inr)}`,
    });
    if (ok) router.push("/money?tab=income");
  }

  return (
    <form onSubmit={handleSubmit(onSubmit, showFormProblem)} className="grid max-w-2xl gap-4" noValidate>
      <FieldRow>
        <Field label="Amount (₹)" error={errors.amount_inr?.message}>
          {(p) => <Input {...p} inputMode="decimal" {...register("amount_inr")} autoFocus={!income && !prefill} />}
        </Field>
        <Field label="Date" error={errors.date?.message}>
          {(p) => <Input {...p} type="date" {...register("date")} />}
        </Field>
      </FieldRow>
      <FieldRow>
        <Field label="Received from">{(p) => <Input {...p} {...register("from_name")} />}</Field>
        <Field label="Project">
          {(p) => (
            <select {...p} className={selectClass} {...register("project_id")}>
              <Options items={lookups.projects.map((x) => ({ value: x.id, label: x.name }))} empty="No project" />
            </select>
          )}
        </Field>
      </FieldRow>
      <Field label="Method">
        {(p) => (
          <select {...p} className={selectClass} {...register("method")}>
            <Options items={INCOME_METHODS} />
          </select>
        )}
      </Field>
      <FieldRow>
        <Field label="Transaction ID">{(p) => <Input {...p} {...register("txn_id")} />}</Field>
        <Field label="UTR / UPI reference">{(p) => <Input {...p} inputMode="numeric" {...register("upi_ref")} />}</Field>
      </FieldRow>
      <DuplicateWarning txnId={watch("txn_id")} upiRef={watch("upi_ref")} ignoreId={income?.id} />
      <Field label="Notes" hint="Never type full bank account numbers here (last 4 digits at most).">
        {(p) => <Textarea {...p} rows={3} {...register("notes")} />}
      </Field>
      <Field label="Tags">{(p) => <TagPicker id={p.id} allTags={lookups.tags} value={tags} onChange={setTags} />}</Field>
      <div className="flex flex-wrap gap-2 pt-2">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Saving…" : (submitLabel ?? (income ? "Save changes" : "Add income"))}
        </Button>
        {!onSaved && (
          <Button type="button" variant="ghost" onClick={() => router.back()}>
            Cancel
          </Button>
        )}
        {income && (
          <Button type="button" variant="destructive" className="ml-auto" onClick={onDelete}>
            <Trash2 aria-hidden /> Delete
          </Button>
        )}
      </div>
    </form>
  );
}

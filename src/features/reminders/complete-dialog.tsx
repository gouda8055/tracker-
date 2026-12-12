"use client";

import { useState } from "react";
import { CircleCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Field, FieldRow, MONEY_RE, Options, selectClass, toNumberOrNull } from "@/components/form";
import { formatDate, todayISO } from "@/lib/format";
import { PAYMENT_METHODS, type Reminder } from "@/lib/types";
import { KIND_TEXT } from "./sections";
import { REPEAT_LABEL, nextDueDate } from "./logic";
import { completeReminder } from "./queries";

/** "Mark paid / renewed / filed" button + a small form for the date and amount. */
export function CompleteButton({
  reminder,
  categoryName,
  onChange,
}: {
  reminder: Reminder;
  categoryName?: string;
  onChange: () => void;
}) {
  const text = KIND_TEXT[reminder.kind];
  const [open, setOpen] = useState(false);
  const [doneOn, setDoneOn] = useState(todayISO());
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<string>("UPI");
  const [saveExpense, setSaveExpense] = useState(text.expenseByDefault);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  function openDialog() {
    setDoneOn(todayISO());
    setAmount(reminder.amount_inr ? String(Number(reminder.amount_inr)) : "");
    setMethod(reminder.kind === "emi" ? "Bank transfer" : "UPI");
    setSaveExpense(text.expenseByDefault);
    setProblem(null);
    setOpen(true);
  }

  const next = nextDueDate(reminder.due_date, reminder.repeat, reminder.repeat_day);
  const lastEmi =
    reminder.kind === "emi" && reminder.total_installments !== null && reminder.installments_paid + 1 >= reminder.total_installments;

  async function save() {
    const trimmed = amount.replace(/,/g, "").trim();
    if (trimmed && !MONEY_RE.test(trimmed)) {
      setProblem("Enter the amount like 1200, or leave it empty.");
      return;
    }
    const value = toNumberOrNull(trimmed);
    if (saveExpense && !value) {
      setProblem("Enter the amount to save it in your expenses, or untick that box.");
      return;
    }
    if (!doneOn) {
      setProblem("Pick the date.");
      return;
    }
    setBusy(true);
    const ok = await completeReminder(reminder, { done_on: doneOn, amount: value, method, save_expense: saveExpense }, text.doneShort, onChange);
    setBusy(false);
    if (ok) setOpen(false);
  }

  return (
    <>
      <Button type="button" onClick={openDialog}>
        <CircleCheck aria-hidden /> {text.done}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-xl">
              {text.done}: {reminder.title}
            </DialogTitle>
            <DialogDescription>
              Due {formatDate(reminder.due_date)}.{" "}
              {lastEmi
                ? "This is the last instalment, so the loan will be marked as finished."
                : next
                  ? `${REPEAT_LABEL[reminder.repeat]}, so the next one will be due ${formatDate(next)}.`
                  : "It doesn't repeat, so it will be marked as finished."}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <FieldRow>
              <Field label={reminder.kind === "tax" ? "Done on" : "Paid on"}>
                {(p) => <Input {...p} type="date" value={doneOn} onChange={(e) => setDoneOn(e.target.value)} />}
              </Field>
              <Field label="Amount (₹)" hint={saveExpense ? undefined : "Optional"}>
                {(p) => <Input {...p} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />}
              </Field>
            </FieldRow>
            <label className="flex min-h-11 items-center gap-3">
              <input
                type="checkbox"
                className="size-5 accent-terracotta"
                checked={saveExpense}
                onChange={(e) => setSaveExpense(e.target.checked)}
              />
              <span>
                Save this payment in my expenses
                {saveExpense && categoryName ? <span className="text-muted-foreground"> (category: {categoryName})</span> : null}
              </span>
            </label>
            {saveExpense && (
              <Field label="Paid by">
                {(p) => (
                  <select {...p} className={selectClass} value={method} onChange={(e) => setMethod(e.target.value)}>
                    <Options items={PAYMENT_METHODS} />
                  </select>
                )}
              </Field>
            )}
            {problem && (
              <p role="alert" className="text-sm font-medium text-brick">
                {problem}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="button" onClick={save} disabled={busy}>
              {busy ? "Saving…" : `Save as ${text.doneShort.toLowerCase()}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

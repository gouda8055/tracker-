"use client";

import { useState } from "react";
import { CircleCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Field, FieldRow, MONEY_RE, Options, selectClass, toNumberOrNull } from "@/components/form";
import { formatDate, formatINR, todayISO } from "@/lib/format";
import { INCOME_METHODS, type RentCharge } from "@/lib/types";
import { markRentPaid } from "./queries";

/** "Mark paid" button + the small form that asks when and how the rent came in. */
export function RentPaidButton({
  charge,
  label,
  onChange,
}: {
  charge: RentCharge;
  /** e.g. "Ravi · Flat 2B · Dec 2026" */
  label: string;
  onChange: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [paidOn, setPaidOn] = useState(todayISO());
  const [amount, setAmount] = useState(String(Number(charge.amount_inr)));
  const [method, setMethod] = useState<string>("UPI");
  const [ref, setRef] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  function openDialog() {
    setPaidOn(todayISO());
    setAmount(String(Number(charge.amount_inr)));
    setMethod("UPI");
    setRef("");
    setProblem(null);
    setOpen(true);
  }

  async function save() {
    const value = toNumberOrNull(amount);
    if (!MONEY_RE.test(amount.replace(/,/g, "").trim()) || !value) {
      setProblem("Enter the amount received, like 15000.");
      return;
    }
    if (!paidOn) {
      setProblem("Pick the date the rent came in.");
      return;
    }
    setBusy(true);
    const ok = await markRentPaid(charge, { paid_on: paidOn, amount: value, method, upi_ref: ref }, label, onChange);
    setBusy(false);
    if (ok) setOpen(false);
  }

  return (
    <>
      <Button type="button" onClick={openDialog}>
        <CircleCheck aria-hidden /> Mark paid
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-xl">Rent received</DialogTitle>
            <DialogDescription>
              {label}. Rent {formatINR(charge.amount_inr)}, due {formatDate(charge.due_date)}. It will also be saved in your
              income.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <FieldRow>
              <Field label="Received on">
                {(p) => <Input {...p} type="date" value={paidOn} onChange={(e) => setPaidOn(e.target.value)} />}
              </Field>
              <Field label="Amount received (₹)">
                {(p) => <Input {...p} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />}
              </Field>
            </FieldRow>
            <FieldRow>
              <Field label="Paid by">
                {(p) => (
                  <select {...p} className={selectClass} value={method} onChange={(e) => setMethod(e.target.value)}>
                    <Options items={INCOME_METHODS} />
                  </select>
                )}
              </Field>
              <Field label="UTR / UPI reference" hint="Optional">
                {(p) => <Input {...p} value={ref} onChange={(e) => setRef(e.target.value)} />}
              </Field>
            </FieldRow>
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
              {busy ? "Saving…" : "Save payment"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

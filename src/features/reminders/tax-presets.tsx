"use client";

import { useState } from "react";
import { CalendarPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/lib/supabase/client";
import { friendlyError, logActivity } from "@/lib/db";
import { formatDate, todayISO } from "@/lib/format";
import type { Reminder } from "@/lib/types";
import { ITR_OPTIONS, itrReminder, TAX_PRESETS } from "./logic";

/** Adds the usual GST / TDS / income tax dates in one go. Already-added ones are skipped. */
export function TaxPresetsButton({ existing, onChange }: { existing: Reminder[]; onChange: () => void }) {
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [itr, setItr] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const today = todayISO();
  const have = new Set(existing.filter((r) => r.status === "active").map((r) => r.title.toLowerCase()));

  function toggle(key: string, on: boolean) {
    setPicked((prev) => {
      const next = new Set(prev);
      if (on) next.add(key);
      else next.delete(key);
      return next;
    });
  }

  async function add() {
    const rows = TAX_PRESETS.filter((p) => picked.has(p.key)).flatMap((p) => p.items(today));
    const itrOption = ITR_OPTIONS.find((o) => o.key === itr);
    if (itrOption) rows.push(itrReminder(itrOption, today));
    const fresh = rows.filter((r) => !have.has(r.title.toLowerCase()));
    if (!fresh.length) {
      toast.error(rows.length ? "Those tax dates are already in your list." : "Tick at least one tax date.");
      return;
    }
    setBusy(true);
    const { error } = await supabase()
      .from("reminders")
      .insert(fresh.map((r) => ({ ...r, kind: "tax", remind_days_before: 5 })));
    setBusy(false);
    if (error) {
      toast.error(friendlyError(error));
      return;
    }
    await logActivity("reminder", null, "created", `Added ${fresh.length} tax dates`);
    toast.success(`Added ${fresh.length} tax ${fresh.length === 1 ? "date" : "dates"}`);
    setOpen(false);
    setPicked(new Set());
    setItr("");
    onChange();
  }

  return (
    <>
      <Button type="button" variant="outline" onClick={() => setOpen(true)}>
        <CalendarPlus aria-hidden /> Add standard tax dates
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-xl">Add standard tax dates</DialogTitle>
            <DialogDescription>
              Tick the ones that apply to you. These are the usual due dates as of December 2026. The government sometimes
              extends them, so check the GST and income tax portals when one is close.
            </DialogDescription>
          </DialogHeader>
          <fieldset className="grid gap-2">
            <legend className="mb-1 font-medium">GST and TDS</legend>
            {TAX_PRESETS.map((p) => {
              const first = p.items(today)[0];
              const added = p.items(today).every((i) => have.has(i.title.toLowerCase()));
              return (
                <label key={p.key} className="flex min-h-11 items-start gap-3 rounded-lg border border-line p-3">
                  <input
                    type="checkbox"
                    className="mt-0.5 size-5 accent-terracotta"
                    checked={picked.has(p.key)}
                    disabled={added}
                    onChange={(e) => toggle(p.key, e.target.checked)}
                  />
                  <span>
                    <span className="block font-medium">{p.label}</span>
                    <span className="block text-sm text-muted-foreground">
                      {added ? "Already in your list." : `${p.hint} Next: ${formatDate(first.due_date)}.`}
                    </span>
                  </span>
                </label>
              );
            })}
          </fieldset>
          <fieldset className="grid gap-2">
            <legend className="mb-1 font-medium">Income tax return (pick one)</legend>
            {[{ key: "", label: "Don't add" }, ...ITR_OPTIONS].map((o) => (
              <label key={o.key || "none"} className="flex min-h-11 items-center gap-3 rounded-lg border border-line p-3">
                <input type="radio" name="itr" className="size-5 accent-terracotta" checked={itr === o.key} onChange={() => setItr(o.key)} />
                <span>{o.label}</span>
              </label>
            ))}
          </fieldset>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="button" onClick={add} disabled={busy}>
              {busy ? "Adding…" : "Add these dates"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

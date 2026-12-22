"use client";

import { useState } from "react";
import { FileSpreadsheet } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Options, selectClass } from "@/components/form";
import { lastFinancialYear, lastMonth, thisFinancialYear, thisMonth } from "@/lib/dates";
import { downloadBlob } from "@/lib/download";
import { todayISO } from "@/lib/format";
import { loadLookups, nameMap, tagsFor, type Lookups } from "@/lib/lookups";
import { loadSettings } from "@/lib/settings";
import { PAYMENT_METHODS, REIMBURSEMENT_STATUSES, type Project } from "@/lib/types";
import { supabase } from "@/lib/supabase/client";
import { loadExpenses, loadIncomes } from "@/features/money/queries";
import { buildWorkbook } from "./excel";

type Preset = "this_month" | "last_month" | "this_fy" | "last_fy" | "all" | "custom";

function rangeFor(preset: Preset, custom: { from: string; to: string }) {
  switch (preset) {
    case "this_month": return { ...thisMonth(), tag: thisMonth().from.slice(0, 7) };
    case "last_month": return { ...lastMonth(), tag: lastMonth().from.slice(0, 7) };
    case "this_fy": { const r = thisFinancialYear(); return { ...r, tag: r.label.replace(" ", "") }; }
    case "last_fy": { const r = lastFinancialYear(); return { ...r, tag: r.label.replace(" ", "") }; }
    case "all": return { from: "", to: "", tag: "all-time" };
    case "custom": return { ...custom, tag: `${custom.from || "start"}_to_${custom.to || todayISO()}` };
  }
}

/** "Export Excel" button + options dialog. */
export function ExcelExportButton({ initialProjectIds = [] }: { initialProjectIds?: string[] }) {
  const [open, setOpen] = useState(false);
  const [lookups, setLookups] = useState<Lookups | null>(null);
  const [preset, setPreset] = useState<Preset>("this_fy");
  const [custom, setCustom] = useState({ from: "", to: "" });
  const [projectIds, setProjectIds] = useState<string[]>(initialProjectIds);
  const [includeIncome, setIncludeIncome] = useState(true);
  const [reimb, setReimb] = useState("");
  const [category, setCategory] = useState("");
  const [method, setMethod] = useState("");
  const [tag, setTag] = useState("");
  const [busy, setBusy] = useState(false);

  async function openDialog() {
    setOpen(true);
    if (!lookups) setLookups(await loadLookups());
  }

  async function exportNow() {
    if (!lookups) return;
    setBusy(true);
    try {
      const range = rangeFor(preset, custom);
      const filters = {
        from: range.from || undefined,
        to: range.to || undefined,
        reimb: reimb || undefined,
        category: category || undefined,
        method: method || undefined,
        tag: tag || undefined,
      };
      const chosen = (ids: (string | null)[]) => (id: string | null) =>
        projectIds.length === 0 || (id !== null && ids.includes(id));
      const inChosen = chosen(projectIds);
      const expenses = (await loadExpenses(filters)).filter((e) => inChosen(e.project_id));
      const incomes = includeIncome
        ? (await loadIncomes({ from: filters.from, to: filters.to })).filter((i) => inChosen(i.project_id))
        : null;
      const { data: projects } = await supabase().from("projects").select("id,name,client_org,budget_inr").order("name");
      const usedProjects = ((projects ?? []) as Pick<Project, "id" | "name" | "client_org" | "budget_inr">[]).filter(
        (p) =>
          (projectIds.length ? projectIds.includes(p.id) : true) &&
          (expenses.some((e) => e.project_id === p.id) || incomes?.some((i) => i.project_id === p.id) || projectIds.includes(p.id)),
      );
      if (!expenses.length && !incomes?.length) {
        toast.error("No expenses match these options.");
        return;
      }
      const [settings, expenseTags] = await Promise.all([loadSettings(), tagsFor("expense", expenses.map((e) => e.id), lookups.tags)]);
      const wb = await buildWorkbook({
        projects: usedProjects,
        categories: lookups.categories,
        events: lookups.events,
        tagNames: nameMap(lookups.tags),
        expenses,
        incomes,
        expenseTags,
        warnPct: settings.budget_warn_pct,
      });
      const buffer = await wb.xlsx.writeBuffer();
      const fileName = `Expenses_${range.tag}_by-project_${todayISO()}.xlsx`;
      downloadBlob(
        new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
        fileName,
      );
      toast.success(`Downloaded ${fileName}`);
      setOpen(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Export failed");
    } finally {
      setBusy(false);
    }
  }

  const presets: { value: Preset; label: string }[] = [
    { value: "this_month", label: "This month" },
    { value: "last_month", label: "Last month" },
    { value: "this_fy", label: `This financial year (${thisFinancialYear().label})` },
    { value: "last_fy", label: `Last financial year (${lastFinancialYear().label})` },
    { value: "all", label: "All time" },
    { value: "custom", label: "Custom dates" },
  ];

  return (
    <>
      <Button type="button" variant="outline" onClick={openDialog}>
        <FileSpreadsheet aria-hidden /> Excel by project
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-xl">Export expenses to Excel</DialogTitle>
            <DialogDescription>
              One sheet per project, plus a summary and a category table. Made on your device.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <label className="grid gap-1 text-sm">
              <span className="font-medium">Dates</span>
              <select className={selectClass} value={preset} onChange={(e) => setPreset(e.target.value as Preset)}>
                <Options items={presets} />
              </select>
            </label>
            {preset === "custom" && (
              <div className="grid grid-cols-2 gap-3">
                <label className="grid gap-1 text-sm">
                  <span className="font-medium">From</span>
                  <Input type="date" value={custom.from} onChange={(e) => setCustom({ ...custom, from: e.target.value })} />
                </label>
                <label className="grid gap-1 text-sm">
                  <span className="font-medium">To</span>
                  <Input type="date" value={custom.to} onChange={(e) => setCustom({ ...custom, to: e.target.value })} />
                </label>
              </div>
            )}
            <fieldset className="grid gap-1">
              <legend className="mb-1 text-sm font-medium">Projects (none ticked = all)</legend>
              <div className="max-h-44 overflow-y-auto rounded-lg border border-line bg-card p-2">
                {!lookups && <p className="p-2 text-sm text-muted-foreground">Loading…</p>}
                {lookups?.projects.length === 0 && <p className="p-2 text-sm text-muted-foreground">No projects yet.</p>}
                {lookups?.projects.map((p) => (
                  <label key={p.id} className="flex min-h-11 items-center gap-3 rounded px-2 hover:bg-muted">
                    <input
                      type="checkbox"
                      className="size-5 accent-terracotta"
                      checked={projectIds.includes(p.id)}
                      onChange={(e) =>
                        setProjectIds(e.target.checked ? [...projectIds, p.id] : projectIds.filter((id) => id !== p.id))
                      }
                    />
                    {p.name}
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="flex min-h-11 items-center gap-3">
              <input
                type="checkbox"
                className="size-5 accent-terracotta"
                checked={includeIncome}
                onChange={(e) => setIncludeIncome(e.target.checked)}
              />
              Include income
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1 text-sm">
                <span className="font-medium">Reimbursement</span>
                <select className={selectClass} value={reimb} onChange={(e) => setReimb(e.target.value)}>
                  <Options items={REIMBURSEMENT_STATUSES} empty="Any" />
                </select>
              </label>
              <label className="grid gap-1 text-sm">
                <span className="font-medium">Category</span>
                <select className={selectClass} value={category} onChange={(e) => setCategory(e.target.value)}>
                  <Options items={(lookups?.categories ?? []).map((c) => ({ value: c.id, label: c.name }))} empty="All" />
                </select>
              </label>
              <label className="grid gap-1 text-sm">
                <span className="font-medium">Payment method</span>
                <select className={selectClass} value={method} onChange={(e) => setMethod(e.target.value)}>
                  <Options items={PAYMENT_METHODS} empty="All" />
                </select>
              </label>
              <label className="grid gap-1 text-sm">
                <span className="font-medium">Tag</span>
                <select className={selectClass} value={tag} onChange={(e) => setTag(e.target.value)}>
                  <Options items={(lookups?.tags ?? []).map((t) => ({ value: t.id, label: t.name }))} empty="All" />
                </select>
              </label>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="button" onClick={exportNow} disabled={busy || !lookups}>
              <FileSpreadsheet aria-hidden /> {busy ? "Making file…" : "Download Excel"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

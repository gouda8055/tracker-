"use client";

import { useMemo, useState } from "react";
import Papa from "papaparse";
import { Download, FileUp, TriangleAlert, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Options, selectClass } from "@/components/form";
import { supabase } from "@/lib/supabase/client";
import { downloadCsv } from "@/lib/download";
import { formatDate, formatINR } from "@/lib/format";
import { friendlyError, logActivity } from "@/lib/db";
import type { Lookups } from "@/lib/lookups";
import { IMPORT_FIELDS, TEMPLATE_HEADERS, guessMapping, prepareRows, type Mapping, type PreparedRow } from "./import-parse";

type FileData = { name: string; headers: string[]; rows: Record<string, unknown>[] };

async function readFile(file: File): Promise<FileData> {
  if (/\.xlsx$/i.test(file.name)) {
    const ExcelJS = (await import("exceljs")).default;
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(await file.arrayBuffer());
    const ws = wb.worksheets[0];
    if (!ws) throw new Error("The Excel file has no sheets.");
    const headers: string[] = [];
    ws.getRow(1).eachCell({ includeEmpty: true }, (cell, col) => {
      headers[col - 1] = String(cell.text ?? "").trim() || `Column ${col}`;
    });
    const rows: Record<string, unknown>[] = [];
    ws.eachRow((row, n) => {
      if (n === 1) return;
      const obj: Record<string, unknown> = {};
      let any = false;
      headers.forEach((h, i) => {
        const cell = row.getCell(i + 1);
        let v: unknown = cell.value;
        if (v && typeof v === "object" && !(v instanceof Date)) v = cell.text; // formulas, rich text
        if (v !== null && v !== undefined && v !== "") any = true;
        obj[h] = v;
      });
      if (any) rows.push(obj);
    });
    return { name: file.name, headers, rows };
  }
  if (/\.xls$/i.test(file.name)) throw new Error("Old .xls files aren't supported. In Excel, use Save As → .xlsx or .csv.");
  const text = await file.text();
  const parsed = Papa.parse<Record<string, string>>(text.replace(/^﻿/, ""), { header: true, skipEmptyLines: "greedy" });
  return { name: file.name, headers: parsed.meta.fields ?? [], rows: parsed.data };
}

function downloadTemplate() {
  const example = ["08/12/2026", "1250", "Example Cafe", "Food", "UPI", "", "Team lunch (example row, delete me)", "", "", "", "", "Not claimable"];
  downloadCsv([Object.fromEntries(TEMPLATE_HEADERS.map((h, i) => [h, example[i]]))], "Tracker_expense_import_template.csv");
}

export function ImportExpenses({ lookups, onDone }: { lookups: Lookups; onDone?: () => void }) {
  const [file, setFile] = useState<FileData | null>(null);
  const [mapping, setMapping] = useState<Mapping>({});
  const [defaultProject, setDefaultProject] = useState("");
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [duplicates, setDuplicates] = useState<Set<number> | null>(null);
  const [busy, setBusy] = useState(false);

  const prepared: PreparedRow[] = useMemo(
    () =>
      file
        ? prepareRows(file.rows, mapping, { categories: lookups.categories, projects: lookups.projects, defaultProjectId: defaultProject })
        : [],
    [file, mapping, lookups, defaultProject],
  );
  const good = prepared.filter((r) => r.values);
  const bad = prepared.filter((r) => !r.values);
  const category = (id: unknown) => lookups.categories.find((c) => c.id === id)?.name ?? "";
  const project = (id: unknown) => lookups.projects.find((p) => p.id === id)?.name ?? "";

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    try {
      const data = await readFile(f);
      if (!data.rows.length) throw new Error("No rows found under the header line.");
      setFile(data);
      setMapping(guessMapping(data.headers));
      setDuplicates(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't read that file.");
    }
  }

  /** Marks rows that look already saved: same transaction ID / UTR, or same date + amount + vendor. */
  async function checkDuplicates() {
    const { data } = await supabase().from("expenses").select("date,amount_inr,vendor,txn_id,upi_ref");
    const existing = data ?? [];
    const refs = new Set(existing.flatMap((e) => [e.txn_id, e.upi_ref]).filter(Boolean));
    const keys = new Set(existing.map((e) => `${e.date}|${Number(e.amount_inr)}|${(e.vendor ?? "").toLowerCase()}`));
    const dup = new Set<number>();
    const seen = new Set<string>();
    for (const r of good) {
      const v = r.values!;
      const key = `${v.date}|${Number(v.amount_inr)}|${String(v.vendor ?? "").toLowerCase()}`;
      if ((v.txn_id && refs.has(v.txn_id)) || (v.upi_ref && refs.has(v.upi_ref)) || keys.has(key) || seen.has(key)) dup.add(r.line);
      seen.add(key);
    }
    setDuplicates(dup);
    return dup;
  }

  async function runImport() {
    setBusy(true);
    try {
      const dup = duplicates ?? (await checkDuplicates());
      const toSave = good.filter((r) => !(skipDuplicates && dup.has(r.line))).map((r) => r.values!);
      let saved = 0;
      let failed = 0;
      for (let i = 0; i < toSave.length; i += 200) {
        const chunk = toSave.slice(i, i + 200);
        const { error } = await supabase().from("expenses").insert(chunk);
        if (!error) {
          saved += chunk.length;
          continue;
        }
        for (const row of chunk) {
          const { error: e } = await supabase().from("expenses").insert(row);
          if (e) failed++;
          else saved++;
        }
      }
      await logActivity("expense", null, "created", `Imported ${saved} expenses from ${file?.name}`);
      toast.success(`Imported ${saved} expenses${failed ? ` · ${failed} skipped (already saved)` : ""}`);
      setFile(null);
      onDone?.();
    } catch (e) {
      toast.error(e instanceof Error ? friendlyError({ message: e.message }) : "Import failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          onClick={downloadTemplate}
        >
          <Download aria-hidden /> Download template
        </Button>
        <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg bg-primary px-4 font-medium text-primary-foreground hover:bg-terracotta-ink focus-within:outline-2 focus-within:outline-ring">
          <FileUp className="size-4" aria-hidden /> Choose CSV or Excel file
          <input type="file" accept=".csv,.xlsx,text/csv" className="sr-only" onChange={onFile} />
        </label>
      </div>

      {file && (
        <>
          <p className="text-sm">
            <strong>{file.name}</strong> · {file.rows.length} rows. Match each field to a column in your file:
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {IMPORT_FIELDS.map((f) => (
              <div key={f.key}>
                <Label htmlFor={`map-${f.key}`}>
                  {f.label}
                  {f.required && " *"}
                </Label>
                <select
                  id={`map-${f.key}`}
                  className={selectClass}
                  value={mapping[f.key] ?? ""}
                  onChange={(e) => {
                    setMapping({ ...mapping, [f.key]: e.target.value || undefined });
                    setDuplicates(null);
                  }}
                >
                  <Options items={file.headers.map((h) => ({ value: h, label: h }))} empty="— not in file —" />
                </select>
              </div>
            ))}
            <div>
              <Label htmlFor="import-project">Put rows without a project into</Label>
              <select id="import-project" className={selectClass} value={defaultProject} onChange={(e) => setDefaultProject(e.target.value)}>
                <Options items={lookups.projects.map((p) => ({ value: p.id, label: p.name }))} empty="No project" />
              </select>
            </div>
          </div>

          <div className="rounded-xl border border-line bg-card p-4">
            <p className="font-medium">
              Preview: {good.length} ready{bad.length > 0 && <span className="text-brick"> · {bad.length} with problems (won&apos;t be imported)</span>}
              {duplicates && duplicates.size > 0 && <span className="text-amber-ink"> · {duplicates.size} look already saved</span>}
            </p>
            <div className="mt-3 max-h-96 overflow-auto">
              <table className="w-full text-sm">
                <caption className="sr-only">First 50 rows of the import</caption>
                <thead className="sticky top-0 bg-card text-left text-muted-foreground">
                  <tr>
                    <th className="p-2">Row</th>
                    <th className="p-2">Date</th>
                    <th className="p-2 text-right">Amount</th>
                    <th className="p-2">Vendor</th>
                    <th className="p-2">Category</th>
                    <th className="p-2">Project</th>
                    <th className="p-2">Check</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {prepared.slice(0, 50).map((r) => (
                    <tr key={r.line} className={r.values ? "" : "bg-brick/5"}>
                      <td className="p-2 tabular">{r.line}</td>
                      <td className="p-2 whitespace-nowrap">{r.values ? formatDate(String(r.values.date)) : "—"}</td>
                      <td className="p-2 text-right tabular">{r.values ? formatINR(Number(r.values.amount_inr)) : "—"}</td>
                      <td className="p-2">{String(r.values?.vendor ?? "")}</td>
                      <td className="p-2">{category(r.values?.category_id)}</td>
                      <td className="p-2">{project(r.values?.project_id)}</td>
                      <td className="p-2">
                        {[...r.errors.map((e) => `✗ ${e}`), ...r.warnings.map((w) => `! ${w}`), duplicates?.has(r.line) ? "! Looks already saved" : ""]
                          .filter(Boolean)
                          .map((m) => (
                            <span key={m} className={`block ${m.startsWith("✗") ? "text-brick" : "text-amber-ink"}`}>
                              {m}
                            </span>
                          ))}
                        {r.values && !r.warnings.length && !duplicates?.has(r.line) && <span className="text-sage-ink">✓ OK</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {prepared.length > 50 && <p className="p-2 text-sm text-muted-foreground">…and {prepared.length - 50} more rows.</p>}
            </div>
          </div>

          <label className="flex min-h-11 items-center gap-3">
            <input type="checkbox" className="size-5 accent-terracotta" checked={skipDuplicates} onChange={(e) => setSkipDuplicates(e.target.checked)} />
            Skip rows that look already saved
          </label>

          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={checkDuplicates} disabled={!good.length}>
              <TriangleAlert aria-hidden /> Check for duplicates
            </Button>
            <Button onClick={runImport} disabled={busy || !good.length || !mapping.date || !mapping.amount}>
              <Upload aria-hidden /> {busy ? "Importing…" : `Import ${good.length} expenses`}
            </Button>
            <Button variant="ghost" onClick={() => setFile(null)}>
              Cancel
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

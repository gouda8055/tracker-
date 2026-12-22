"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Download, HandCoins, Plus, ReceiptIndianRupee, X } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { Card, ErrorBox, Loading, Money } from "@/components/bits";
import { Button, buttonVariants } from "@/components/ui/button";
import { Options, selectClass } from "@/components/form";
import { Input } from "@/components/ui/input";
import { useData } from "@/lib/use-data";
import { loadLookups, nameMap, tagsFor } from "@/lib/lookups";
import { useFilterParams } from "@/lib/use-filter-params";
import { lastMonth, thisFinancialYear, thisMonth } from "@/lib/dates";
import { downloadCsv } from "@/lib/download";
import { formatDate, todayISO } from "@/lib/format";
import { INCOME_METHODS, PAYMENT_METHODS, REIMBURSEMENT_STATUSES } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ExcelExportButton } from "@/features/export/excel-export-dialog";
import { filtersFromParams, loadExpenses, loadIncomes, sumAmounts } from "./queries";
import { ExpenseRows, IncomeRows } from "./money-rows";

export function MoneyPage() {
  const search = useSearchParams();
  const { setParam, setParams } = useFilterParams();
  const tab = search.get("tab") === "income" ? "income" : "expenses";
  const filters = filtersFromParams(search);
  const key = search.toString();

  const { data, loading, error } = useData(async () => {
    // Dropdown data and the list load at the same time
    const lookupsPromise = loadLookups();
    if (tab === "income") {
      const [lookups, rows] = await Promise.all([lookupsPromise, loadIncomes(filters)]);
      return { lookups, expenses: null, incomes: rows, tagMap: await tagsFor("income", rows.map((r) => r.id), lookups.tags) };
    }
    const [lookups, rows] = await Promise.all([lookupsPromise, loadExpenses(filters)]);
    return { lookups, expenses: rows, incomes: null, tagMap: await tagsFor("expense", rows.map((r) => r.id), lookups.tags) };
  }, [key], "money");

  const hasFilters = Object.entries(filters).some(([, v]) => v);
  const rows = data ? (tab === "income" ? data.incomes : data.expenses) : null;
  const total = rows ? sumAmounts(rows) : 0;

  function exportCsv() {
    if (!data) return;
    const project = nameMap(data.lookups.projects);
    const category = nameMap(data.lookups.categories);
    const event = nameMap(data.lookups.events);
    const tag = nameMap(data.lookups.tags);
    const tagsOf = (id: string) => (data.tagMap.get(id) ?? []).map(tag).join(", ");
    if (tab === "income" && data.incomes) {
      downloadCsv(
        data.incomes.map((i) => ({
          Date: formatDate(i.date),
          "Amount (INR)": i.amount_inr,
          From: i.from_name ?? "",
          Project: project(i.project_id),
          Method: i.method,
          "Transaction ID": i.txn_id ?? "",
          "UTR / UPI ref": i.upi_ref ?? "",
          Notes: i.notes ?? "",
          Tags: tagsOf(i.id),
          Source: i.source,
        })),
        `Income_${todayISO()}.csv`,
      );
    } else if (data.expenses) {
      downloadCsv(
        data.expenses.map((e) => ({
          Date: formatDate(e.date),
          "Amount (INR)": e.amount_inr,
          Vendor: e.vendor ?? "",
          Category: category(e.category_id),
          Project: project(e.project_id),
          Event: event(e.event_id),
          "Payment method": e.payment_method,
          Reimbursement: e.reimbursement_status,
          "GST (INR)": e.gst_amount ?? "",
          GSTIN: e.gstin ?? "",
          "Transaction ID": e.txn_id ?? "",
          "UTR / UPI ref": e.upi_ref ?? "",
          Notes: e.notes ?? "",
          Tags: tagsOf(e.id),
          Source: e.source,
        })),
        `Expenses_${todayISO()}.csv`,
      );
    }
    toast.success("CSV downloaded");
  }

  const presets = [thisMonth(), lastMonth(), thisFinancialYear()];

  return (
    <>
      <PageHeader
        title="Money"
        description="Expenses and income for your projects."
        actions={
          <>
            <Link
              href={tab === "income" ? "/money/income/new" : "/money/expenses/new"}
              className={buttonVariants()}
            >
              <Plus aria-hidden /> {tab === "income" ? "Add income" : "Add expense"}
            </Link>
          </>
        }
      />

      {/* Tabs */}
      <div role="tablist" aria-label="Money" className="mb-4 inline-flex rounded-lg bg-muted p-1">
        {(["expenses", "income"] as const).map((t) => (
          <button
            key={t}
            role="tab"
            type="button"
            aria-selected={tab === t}
            onClick={() => setParams({ tab: t === "income" ? "income" : null, category: null, reimb: null, method: null })}
            className={cn(
              "flex min-h-11 items-center gap-2 rounded-md px-4 text-sm font-medium",
              tab === t ? "bg-card font-semibold text-terracotta-ink" : "text-muted-foreground hover:text-ink",
            )}
          >
            {t === "income" ? <HandCoins className="size-4" aria-hidden /> : <ReceiptIndianRupee className="size-4" aria-hidden />}
            {t === "income" ? "Income" : "Expenses"}
          </button>
        ))}
      </div>

      {/* Filters */}
      <Card className="mb-4">
        <div className="mb-3 flex flex-wrap gap-2">
          {presets.map((p) => (
            <Button
              key={p.label}
              type="button"
              variant={filters.from === p.from && filters.to === p.to ? "default" : "outline"}
              onClick={() => setParams({ from: p.from, to: p.to })}
            >
              {p.label}
            </Button>
          ))}
          {hasFilters && (
            <Button type="button" variant="ghost" onClick={() => setParams(Object.fromEntries(Object.keys(filters).map((k) => [k, null])))}>
              <X aria-hidden /> Clear filters
            </Button>
          )}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="grid gap-1 text-sm">
            <span className="font-medium">From</span>
            <Input type="date" value={filters.from ?? ""} onChange={(e) => setParam("from", e.target.value)} />
          </label>
          <label className="grid gap-1 text-sm">
            <span className="font-medium">To</span>
            <Input type="date" value={filters.to ?? ""} onChange={(e) => setParam("to", e.target.value)} />
          </label>
          <label className="grid gap-1 text-sm">
            <span className="font-medium">Project</span>
            <select className={selectClass} value={filters.project ?? ""} onChange={(e) => setParam("project", e.target.value)}>
              <Options
                items={[
                  { value: "none", label: "No project" },
                  ...(data?.lookups.projects ?? []).map((p) => ({ value: p.id, label: p.name })),
                ]}
                empty="All projects"
              />
            </select>
          </label>
          {tab === "expenses" && (
            <label className="grid gap-1 text-sm">
              <span className="font-medium">Category</span>
              <select className={selectClass} value={filters.category ?? ""} onChange={(e) => setParam("category", e.target.value)}>
                <Options items={(data?.lookups.categories ?? []).map((c) => ({ value: c.id, label: c.name }))} empty="All categories" />
              </select>
            </label>
          )}
          <label className="grid gap-1 text-sm">
            <span className="font-medium">{tab === "income" ? "Method" : "Payment method"}</span>
            <select className={selectClass} value={filters.method ?? ""} onChange={(e) => setParam("method", e.target.value)}>
              <Options items={tab === "income" ? INCOME_METHODS : PAYMENT_METHODS} empty="All methods" />
            </select>
          </label>
          {tab === "expenses" && (
            <label className="grid gap-1 text-sm">
              <span className="font-medium">Reimbursement</span>
              <select className={selectClass} value={filters.reimb ?? ""} onChange={(e) => setParam("reimb", e.target.value)}>
                <Options items={REIMBURSEMENT_STATUSES} empty="Any" />
              </select>
            </label>
          )}
          <label className="grid gap-1 text-sm">
            <span className="font-medium">Tag</span>
            <select className={selectClass} value={filters.tag ?? ""} onChange={(e) => setParam("tag", e.target.value)}>
              <Options items={(data?.lookups.tags ?? []).map((t) => ({ value: t.id, label: t.name }))} empty="All tags" />
            </select>
          </label>
        </div>
      </Card>

      {/* Totals + export */}
      {rows && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-card px-4 py-3">
          <p>
            <span className="text-muted-foreground">
              {rows.length} {tab === "income" ? "income" : rows.length === 1 ? "expense" : "expenses"} · Total{" "}
            </span>
            <Money value={total} className={cn("text-lg font-semibold", tab === "income" && "text-sage-ink")} />
          </p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={exportCsv} disabled={!rows.length}>
              <Download aria-hidden /> CSV
            </Button>
            {tab === "expenses" && <ExcelExportButton initialProjectIds={filters.project && filters.project !== "none" ? [filters.project] : []} />}
          </div>
        </div>
      )}

      {loading && <Loading />}
      {error && <ErrorBox message={error} />}
      {rows && rows.length === 0 && (
        <EmptyState
          icon={tab === "income" ? HandCoins : ReceiptIndianRupee}
          title={hasFilters ? "Nothing matches these filters" : tab === "income" ? "No income yet" : "No expenses yet"}
          action={
            <Link href={tab === "income" ? "/money/income/new" : "/money/expenses/new"} className={buttonVariants()}>
              <Plus aria-hidden /> {tab === "income" ? "Add income" : "Add expense"}
            </Link>
          }
        >
          {hasFilters
            ? "Try a wider date range or clear the filters."
            : tab === "income"
              ? "Record payments you receive from clients."
              : "Add what you spend, or scan a PhonePe / GPay screenshot from the + button."}
        </EmptyState>
      )}
      {data && rows && rows.length > 0 &&
        (tab === "income" ? (
          <IncomeRows rows={data.incomes!} lookups={data.lookups} tagMap={data.tagMap} />
        ) : (
          <ExpenseRows rows={data.expenses!} lookups={data.lookups} tagMap={data.tagMap} />
        ))}
    </>
  );
}

"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { CalendarDays, HandCoins, Pencil, Plus, ReceiptIndianRupee, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Card, Detail, ErrorBox, Loading, Money, Pill, SampleBadge } from "@/components/bits";
import { BudgetBar } from "@/components/budget-bar";
import { EmptyState } from "@/components/empty-state";
import { TagChips } from "@/components/tag-picker";
import { Button, buttonVariants } from "@/components/ui/button";
import { supabase } from "@/lib/supabase/client";
import { must, useData } from "@/lib/use-data";
import { currentTagIds, loadLookups } from "@/lib/lookups";
import { loadSettings } from "@/lib/settings";
import { deleteWithUndo } from "@/lib/db";
import { formatDate } from "@/lib/format";
import type { EventRow, Expense, Income, Project } from "@/lib/types";
import { ExpenseRows, IncomeRows } from "@/features/money/money-rows";
import { sumAmounts } from "@/features/money/queries";
import { ExcelExportButton } from "@/features/export/excel-export-dialog";

export function ProjectDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data, loading, error } = useData(async () => {
    const db = supabase();
    const [found, expenses, incomes, events, lookups, settings, tagIds] = await Promise.all([
      db.from("projects").select("*").eq("id", id).maybeSingle(),
      db.from("expenses").select("*").eq("project_id", id).order("date", { ascending: false }),
      db.from("incomes").select("*").eq("project_id", id).order("date", { ascending: false }),
      db.from("events").select("*").eq("project_id", id).order("start_date", { ascending: false }),
      loadLookups(),
      loadSettings(),
      currentTagIds("project", id),
    ]);
    const project = must(found) as Project | null;
    if (!project) throw new Error("This project was not found. It may have been deleted.");
    return {
      project,
      expenses: must(expenses) as Expense[],
      incomes: must(incomes) as Income[],
      events: must(events) as EventRow[],
      lookups,
      warn: settings.budget_warn_pct,
      tagIds,
    };
  }, [id], "project");

  if (loading) return <Loading />;
  if (error) return <ErrorBox message={error} />;
  if (!data) return null;
  const { project } = data;
  const spent = sumAmounts(data.expenses);
  const received = sumAmounts(data.incomes);

  async function remove() {
    const ok = await deleteWithUndo("projects", project, { entity: "project", label: `project ${project.name}` });
    if (ok) router.push("/projects");
  }

  return (
    <>
      <PageHeader
        title={project.name}
        description={project.client_org ?? undefined}
        actions={
          <>
            <Link href={`/projects/${id}/edit`} className={buttonVariants({ variant: "outline" })}>
              <Pencil aria-hidden /> Edit
            </Link>
            <Button variant="destructive" onClick={remove}>
              <Trash2 aria-hidden /> Delete
            </Button>
          </>
        }
      />

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="md:col-span-2" title="Budget">
          <BudgetBar spent={spent} budget={project.budget_inr} warnPct={data.warn} />
        </Card>
        <Card title="Summary">
          <dl className="grid gap-3">
            <div className="flex items-center gap-2">
              <Pill tone={project.status === "Done" ? "ok" : project.status === "On hold" ? "warn" : "accent"}>{project.status}</Pill>
              <SampleBadge show={project.is_sample} />
            </div>
            <Detail label="Spent"><Money value={spent} /></Detail>
            <Detail label="Received"><Money value={received} className="text-sage-ink" /></Detail>
            <Detail label="Net (received − spent)"><Money value={received - spent} /></Detail>
            {data.tagIds.length > 0 && <Detail label="Tags"><TagChips ids={data.tagIds} allTags={data.lookups.tags} /></Detail>}
            <Detail label="Notes">{project.notes}</Detail>
          </dl>
        </Card>
      </div>

      <section className="mt-8">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-semibold">Expenses</h2>
          <div className="flex flex-wrap gap-2">
            <ExcelExportButton initialProjectIds={[project.id]} />
            <Link href={`/money?project=${project.id}`} className={buttonVariants({ variant: "outline" })}>
              Filter in Money
            </Link>
          </div>
        </div>
        {data.expenses.length ? (
          <ExpenseRows rows={data.expenses} lookups={data.lookups} />
        ) : (
          <EmptyState
            icon={ReceiptIndianRupee}
            title="No expenses for this project"
            action={<Link href="/money/expenses/new" className={buttonVariants()}><Plus aria-hidden /> Add expense</Link>}
          >
            When adding an expense, choose this project in the “Project” box.
          </EmptyState>
        )}
      </section>

      <section className="mt-8">
        <h2 className="mb-3 text-xl font-semibold">Income</h2>
        {data.incomes.length ? (
          <IncomeRows rows={data.incomes} lookups={data.lookups} />
        ) : (
          <EmptyState icon={HandCoins} title="No income for this project yet">
            Payments you receive for this project will show here.
          </EmptyState>
        )}
      </section>

      {data.events.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 text-xl font-semibold">Events</h2>
          <ul className="divide-y divide-line rounded-lg border border-line bg-card">
            {data.events.map((ev) => (
              <li key={ev.id}>
                <Link href={`/events/${ev.id}`} className="flex min-h-14 items-center gap-3 px-4 py-2 hover:bg-muted">
                  <CalendarDays className="size-5 text-muted-foreground" aria-hidden />
                  <span className="flex-1 font-medium">{ev.name}</span>
                  <span className="text-sm text-muted-foreground">{formatDate(ev.start_date)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

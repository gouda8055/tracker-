"use client";

import Link from "next/link";
import {
  AlarmClock,
  BellRing,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  CalendarClock,
  CalendarCheck,
  DatabaseBackup,
  FolderKanban,
  IndianRupee,
  History,
  Minus,
  Sparkles,
  UserPlus,
} from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Card, ErrorBox, Loading, Money } from "@/components/bits";
import type { LucideIcon } from "lucide-react";
import { BudgetBar } from "@/components/budget-bar";
import { buttonVariants } from "@/components/ui/button";
import { supabase } from "@/lib/supabase/client";
import { must, useData } from "@/lib/use-data";
import { selectAllPages, totalsByProject } from "@/lib/db";
import { budgetState } from "@/lib/budget";
import { lastMonth, thisMonth } from "@/lib/dates";
import { formatDate, todayISO } from "@/lib/format";
import { loadSettings } from "@/lib/settings";
import type { ActivityEntry, EventRow, Project } from "@/lib/types";
import { loadFollowUps } from "@/features/contacts/follow-ups";
import { loadAttention, type AttentionItem } from "@/features/reminders/queries";
import { DuePill } from "@/features/reminders/due-pill";
import { SpendByProjectChart } from "./spend-chart-lazy";

async function spendBetween(from: string, to: string) {
  const rows = await selectAllPages<{ amount_inr: number; project_id: string | null; date: string }>((a, b) =>
    supabase().from("expenses").select("amount_inr,project_id,date").gte("date", from).lte("date", to).order("id").range(a, b),
  );
  return rows;
}

export function Dashboard() {
  const month = thisMonth();
  const prev = lastMonth();
  const today = todayISO();

  const { data, loading, error } = useData(async () => {
    const db = supabase();
    const followUps = loadFollowUps(); // shared by the follow-ups card and the reminders list
    const [twoMonths, projectsRes, spentAll, settings, queue, eventsRes, contactsRes, activityRes, reminders] =
      await Promise.all([
        spendBetween(prev.from, month.to),
        db.from("projects").select("*").order("name"),
        totalsByProject("expenses"),
        loadSettings(),
        followUps,
        db.from("events").select("*").gte("start_date", today).order("start_date").limit(3),
        db.from("contacts").select("id", { count: "exact", head: true }).gte("created_at", `${month.from}T00:00:00+05:30`),
        db.from("activity_log").select("*").order("created_at", { ascending: false }).limit(8),
        // Reminders never stop the dashboard from loading
        loadAttention(followUps).catch((): AttentionItem[] => []),
      ]);
    const projects = must(projectsRes) as Project[];
    const thisRows = twoMonths.filter((r) => r.date >= month.from);
    const lastRows = twoMonths.filter((r) => r.date < month.from);
    const sum = (rows: { amount_inr: number }[]) => rows.reduce((t, r) => t + Number(r.amount_inr), 0);

    // Spend this month per project
    const perProject = new Map<string, number>();
    for (const r of thisRows) {
      const key = r.project_id ?? "none";
      perProject.set(key, (perProject.get(key) ?? 0) + Number(r.amount_inr));
    }
    const chart = [...perProject.entries()]
      .map(([id, spent]) => ({ id, spent, name: id === "none" ? "No project" : (projects.find((p) => p.id === id)?.name ?? "Unknown") }))
      .sort((a, b) => b.spent - a.spent);

    const warnings = projects
      .filter((p) => p.status !== "Done" && p.budget_inr)
      .map((p) => ({ project: p, spent: spentAll.get(p.id) ?? 0 }))
      .filter(({ project, spent }) => budgetState(spent, project.budget_inr, settings.budget_warn_pct).tone !== "ok")
      .sort((a, b) => b.spent / Number(b.project.budget_inr) - a.spent / Number(a.project.budget_inr));

    const backupDue =
      !settings.last_backup_at ||
      Date.now() - new Date(settings.last_backup_at).getTime() > settings.backup_reminder_days * 86400000;

    const activeProjects = projects
      .filter((p) => p.status !== "Done")
      .map((p) => ({ project: p, spent: spentAll.get(p.id) ?? 0 }))
      .sort((a, b) => (a.project.status === "Active" ? 0 : 1) - (b.project.status === "Active" ? 0 : 1));

    return {
      activeProjects,
      thisTotal: sum(thisRows),
      lastTotal: sum(lastRows),
      chart,
      warnings,
      warnPct: settings.budget_warn_pct,
      queue,
      events: must(eventsRes) as EventRow[],
      newContacts: contactsRes.count ?? 0,
      activity: must(activityRes) as ActivityEntry[],
      backupDue,
      reminders: reminders.filter((r) => r.section !== "follow-ups"),
      lastBackup: settings.last_backup_at,
      isEmpty: projects.length === 0 && thisRows.length === 0 && (activityRes.data ?? []).length === 0,
    };
  }, [], "dashboard");

  return (
    <>
      <PageHeader title="Dashboard" description={`${month.label} · ${formatDate(today)}`} />
      {loading && <Loading />}
      {error && <ErrorBox message={error} />}
      {data && (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
          {!data.isEmpty && <ProjectsStrip items={data.activeProjects} warnPct={data.warnPct} />}

          {data.backupDue && !data.isEmpty && (
            <div role="status" className="flex flex-wrap items-center gap-3 rounded-lg border border-amber bg-amber/10 p-4">
              <DatabaseBackup className="size-5 text-amber-ink" aria-hidden />
              <p className="flex-1">
                <strong>Time for a backup.</strong>{" "}
                {data.lastBackup ? `Your last backup was on ${formatDate(data.lastBackup)}.` : "You haven't made a backup yet."}
              </p>
              <Link href="/settings#backup" className={buttonVariants({ variant: "outline" })}>
                Back up now
              </Link>
            </div>
          )}

          {data.isEmpty && (
            <Card className="border-terracotta/40">
              <h2 className="flex items-center gap-2 text-lg font-semibold">
                <Sparkles className="size-5 text-terracotta-ink" aria-hidden /> Welcome! Let&apos;s get started
              </h2>
              <p className="mt-1 text-muted-foreground">
                Add a project first, then record expenses against it. Want to look around first? Load sample data in
                Settings (you can remove it with one tap).
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link href="/projects/new" className={buttonVariants()}>Add a project</Link>
                <Link href="/settings#sample" className={buttonVariants({ variant: "outline" })}>Load sample data</Link>
              </div>
            </Card>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            <SpendTile thisTotal={data.thisTotal} lastTotal={data.lastTotal} from={month.from} to={month.to} />
            <Link href="/contacts?tab=followups" className="rounded-[30px] bg-pink p-5 text-ink transition-transform hover:-translate-y-0.5 motion-reduce:transition-none md:p-6">
              <span className="mb-3 grid size-12 place-items-center rounded-full bg-espresso text-on-espresso"><CalendarClock className="size-5" aria-hidden /></span>
              <p className="text-lg font-semibold">Follow-ups this week</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <WhitePill icon={AlarmClock}>{data.queue.overdue.length} overdue</WhitePill>
                <WhitePill icon={CalendarClock}>{data.queue.today.length} today</WhitePill>
                <WhitePill icon={CalendarCheck}>{data.queue.thisWeek.length} later</WhitePill>
              </div>
              {[...data.queue.overdue, ...data.queue.today].slice(0, 2).map((c) => (
                <p key={c.id} className="mt-2 truncate text-sm">
                  {c.full_name}
                  {c.next_step ? <span> · {c.next_step}</span> : null}
                </p>
              ))}
            </Link>
            <Link href="/contacts" className="rounded-[30px] bg-orange p-5 text-ink transition-transform hover:-translate-y-0.5 motion-reduce:transition-none md:p-6">
              <span className="mb-3 grid size-12 place-items-center rounded-full bg-espresso text-on-espresso"><UserPlus className="size-5" aria-hidden /></span>
              <p className="text-lg font-semibold">Contacts collected this month</p>
              <p className="mt-1 text-4xl font-bold tabular">{data.newContacts}</p>
            </Link>
          </div>

          {data.reminders.length > 0 && (
            <Card
              title="Reminders due"
              action={<Link className="inline-flex min-h-11 items-center text-sm text-terracotta-ink underline" href="/reminders">All reminders</Link>}
            >
              <ul className="divide-y divide-line">
                {data.reminders.slice(0, 5).map((r) => (
                  <li key={r.key}>
                    <Link href={r.href} className="flex min-h-12 flex-wrap items-center gap-3 py-2 hover:bg-muted">
                      <BellRing className="size-5 text-muted-foreground" aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium">{r.title}</span>
                        {r.detail && <span className="block truncate text-sm text-muted-foreground">{r.detail}</span>}
                      </span>
                      <DuePill due={r.due} soonDays={r.soonDays} />
                    </Link>
                  </li>
                ))}
              </ul>
              {data.reminders.length > 5 && (
                <p className="mt-2 text-sm text-muted-foreground">and {data.reminders.length - 5} more</p>
              )}
            </Card>
          )}

          <div className="grid gap-4 lg:grid-cols-3">
            <Card
              className="lg:col-span-2"
              title="Spend by project this month"
              action={<Link className="inline-flex min-h-11 items-center text-sm text-terracotta-ink underline" href={`/money?from=${month.from}&to=${month.to}`}>See expenses</Link>}
            >
              {data.chart.length ? (
                <SpendByProjectChart data={data.chart} month={month} />
              ) : (
                <p className="text-muted-foreground">No expenses this month yet.</p>
              )}
            </Card>
            <Card title="Budget warnings" action={<Link className="inline-flex min-h-11 items-center text-sm text-terracotta-ink underline" href="/projects">All projects</Link>}>
              {data.warnings.length ? (
                <ul className="grid gap-4">
                  {data.warnings.slice(0, 4).map(({ project, spent }) => (
                    <li key={project.id}>
                      <Link href={`/projects/${project.id}`} className="block rounded hover:bg-muted">
                        <p className="mb-1 font-medium">{project.name}</p>
                        <BudgetBar spent={spent} budget={project.budget_inr} warnPct={data.warnPct} compact />
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="flex items-center gap-2 text-muted-foreground">
                  <FolderKanban className="size-4" aria-hidden /> All projects are within budget.
                </p>
              )}
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card title="Next events" action={<Link className="inline-flex min-h-11 items-center text-sm text-terracotta-ink underline" href="/events">All events</Link>}>
              {data.events.length ? (
                <ul className="divide-y divide-line">
                  {data.events.map((e) => (
                    <li key={e.id}>
                      <Link href={`/events/${e.id}`} className="flex min-h-12 items-center gap-3 py-2 hover:bg-muted">
                        <CalendarDays className="size-5 text-muted-foreground" aria-hidden />
                        <span className="flex-1 font-medium">{e.name}</span>
                        <span className="text-sm text-muted-foreground">{formatDate(e.start_date)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-muted-foreground">No upcoming events. <Link className="underline" href="/events/new">Add one</Link>.</p>
              )}
            </Card>
            <Card title="Recent activity">
              {data.activity.length ? (
                <ul className="grid gap-2">
                  {data.activity.map((a) => (
                    <li key={a.id} className="flex gap-3 text-sm">
                      <History className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                      <span className="flex-1">{a.summary}</span>
                      <span className="whitespace-nowrap text-muted-foreground">{formatDate(a.created_at)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-muted-foreground">Things you add or change will be listed here.</p>
              )}
            </Card>
          </div>
        </div>
      )}
    </>
  );
}

function SpendTile({ thisTotal, lastTotal, from, to }: { thisTotal: number; lastTotal: number; from: string; to: string }) {
  const diff = thisTotal - lastTotal;
  const pct = lastTotal > 0 ? Math.round((diff / lastTotal) * 100) : null;
  const Icon = diff > 0 ? ArrowUpRight : diff < 0 ? ArrowDownRight : Minus;
  const words =
    lastTotal === 0
      ? "Nothing spent last month"
      : diff === 0
        ? "Same as last month"
        : `${Math.abs(pct ?? 0)}% ${diff > 0 ? "more" : "less"} than last month`;
  return (
    <Link
      href={`/money?from=${from}&to=${to}`}
      className="relative overflow-hidden rounded-[34px] bg-peri p-6 text-ink transition-transform hover:-translate-y-0.5 motion-reduce:transition-none md:col-span-2 md:p-7"
    >
      <span className="grid size-12 place-items-center rounded-full bg-card"><IndianRupee className="size-5" aria-hidden /></span>
      <p className="mt-5 text-xl font-semibold md:text-2xl">Spent this month</p>
      <p className="mt-1 text-4xl font-bold tracking-tight md:text-5xl">
        <Money value={thisTotal} />
      </p>
      <p className="mt-2 flex items-center gap-1 text-[15px]">
        <Icon className="size-4" aria-hidden /> {words} (<Money value={lastTotal} />)
      </p>
      <span className="mt-5 inline-flex min-h-12 items-center gap-2 rounded-full bg-espresso px-6 text-sm font-semibold tracking-wide text-on-espresso">
        SEE EXPENSES <ArrowRight className="size-4" aria-hidden />
      </span>
      <svg viewBox="0 0 230 150" className="pointer-events-none absolute right-4 bottom-0 hidden h-40 w-auto md:block" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" aria-hidden>
        <path d="M20 150V95h30v55M60 150V70h30v80M100 150V45h30v105M140 150V82h30v68M180 150V30h30v120" />
        <path d="M18 70 62 44l40 18 46-34 48-16" strokeDasharray="2 7" />
      </svg>
    </Link>
  );
}

/** White chip with an icon and a word, for the coloured cards. */
function WhitePill({ icon: Icon, children }: { icon: LucideIcon; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-white/70 px-2.5 py-1 text-xs font-semibold">
      <Icon className="size-3.5" aria-hidden />
      {children}
    </span>
  );
}

const PROJECT_COLOURS = ["bg-pink", "bg-peri", "bg-orange", "bg-card"];

/** Projects first: one coloured card per open project, with a ring for budget used. */
function ProjectsStrip({ items, warnPct }: { items: { project: Project; spent: number }[]; warnPct: number }) {
  return (
    <section aria-labelledby="dash-projects">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h2 id="dash-projects" className="text-xl font-semibold">Projects</h2>
        <Link href="/projects" className="inline-flex min-h-11 items-center text-sm font-medium text-peri-ink underline">
          {items.length ? `${items.length} open · all projects` : "All projects"}
        </Link>
      </div>
      {items.length === 0 ? (
        <div className="flex flex-wrap items-center gap-3 rounded-[28px] bg-card p-5">
          <FolderKanban className="size-5" aria-hidden />
          <p className="flex-1">No open projects. Add one to track its budget here.</p>
          <Link href="/projects/new" className={buttonVariants()}>Add a project</Link>
        </div>
      ) : (
        <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0">
          {items.slice(0, 6).map(({ project, spent }, i) => {
            const budget = Number(project.budget_inr) || 0;
            const pct = budget > 0 ? Math.round((spent / budget) * 100) : null;
            const state = budgetState(spent, project.budget_inr, warnPct);
            return (
              <li key={project.id} className="w-[72%] shrink-0 snap-start md:w-auto">
                <Link
                  href={`/projects/${project.id}`}
                  className={`flex h-full min-h-44 flex-col gap-2 rounded-[28px] p-5 text-ink transition-transform hover:-translate-y-0.5 motion-reduce:transition-none ${PROJECT_COLOURS[i % PROJECT_COLOURS.length]}`}
                >
                  <span className="flex items-center justify-between">
                    <span className="grid size-11 place-items-center rounded-full bg-espresso text-on-espresso">
                      <FolderKanban className="size-5" aria-hidden />
                    </span>
                    <Ring pct={pct} />
                  </span>
                  <span className="mt-auto text-xs font-medium">{project.client_org || project.status}</span>
                  <span className="text-lg leading-tight font-semibold">{project.name}</span>
                  <span className="flex flex-wrap items-center gap-1.5 text-sm">
                    <Money value={spent} />
                    {budget > 0 && (
                      <>
                        <span>of</span> <Money value={budget} />
                      </>
                    )}
                    {(state.tone === "bad" || state.tone === "warn") && (
                      <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-white/70 px-2 py-0.5 text-xs font-semibold">
                        <AlarmClock className="size-3.5" aria-hidden /> {state.label}
                      </span>
                    )}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** Thin black ring showing % of budget used (or "–" when there's no budget). */
function Ring({ pct }: { pct: number | null }) {
  const c = 2 * Math.PI * 20;
  const used = Math.min(Math.max(pct ?? 0, 0), 100);
  return (
    <span role="img" aria-label={pct === null ? "No budget set" : `${pct}% of budget used`} className="relative grid size-12 place-items-center text-xs font-semibold tabular">
      <svg viewBox="0 0 46 46" className="absolute inset-0 size-full -rotate-90" aria-hidden>
        <circle cx="23" cy="23" r="20" fill="none" stroke="currentColor" strokeOpacity="0.15" strokeWidth="2" />
        <circle cx="23" cy="23" r="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeDasharray={`${(c * used) / 100} ${c}`} />
      </svg>
      {pct === null ? "–" : `${pct}%`}
    </span>
  );
}

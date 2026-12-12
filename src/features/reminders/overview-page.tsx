"use client";

import Link from "next/link";
import { BellRing, ChevronRight, CircleCheck, Plus } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { ErrorBox, Loading, Pill } from "@/components/bits";
import { buttonVariants } from "@/components/ui/button";
import { useData } from "@/lib/use-data";
import { todayISO } from "@/lib/format";
import { dueState } from "./logic";
import { loadAttention, type AttentionItem } from "./queries";
import { RemindersNav } from "./reminders-nav";
import { SECTIONS } from "./sections";
import { DuePill } from "./due-pill";

export function RemindersOverview() {
  const { data, loading, error } = useData(loadAttention, []);
  const today = todayISO();

  const counts = (section: AttentionItem["section"]) => {
    const rows = (data ?? []).filter((i) => i.section === section);
    return {
      overdue: rows.filter((i) => dueState(i.due, today, i.soonDays) === "overdue").length,
      soon: rows.filter((i) => dueState(i.due, today, i.soonDays) !== "overdue").length,
    };
  };

  return (
    <>
      <PageHeader
        title="Reminders"
        description="Rent, bills, EMIs, follow-ups, renewals and tax dates in one place."
        actions={
          <Link href="/reminders/new" className={buttonVariants()}>
            <Plus aria-hidden /> Add reminder
          </Link>
        }
      />
      <RemindersNav current="overview" />

      {loading && <Loading />}
      {error && <ErrorBox message={error} />}

      {data && (
        <div className="grid gap-6">
          <section aria-labelledby="attention-title">
            <h2 id="attention-title" className="mb-2 text-lg font-semibold">
              Needs your attention
            </h2>
            {data.length === 0 ? (
              <EmptyState icon={CircleCheck} title="Nothing due right now">
                Overdue and upcoming items from every part below will show up here.
              </EmptyState>
            ) : (
              <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-card">
                {data.map((item) => {
                  const section = SECTIONS.find((s) => s.id === item.section)!;
                  const Icon = section.icon;
                  return (
                    <li key={item.key}>
                      <Link
                        href={item.href}
                        className="flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                      >
                        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-muted text-terracotta-ink">
                          <Icon className="size-5" aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-medium">{item.title}</span>
                          <span className="block truncate text-sm text-muted-foreground">
                            {[section.label, item.detail].filter(Boolean).join(" · ")}
                          </span>
                        </span>
                        <DuePill due={item.due} soonDays={item.soonDays} />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section aria-labelledby="parts-title">
            <h2 id="parts-title" className="mb-2 text-lg font-semibold">
              All reminders
            </h2>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {SECTIONS.map(({ id, label, href, icon: Icon, description }) => {
                const c = counts(id);
                return (
                  <li key={id}>
                    <Link
                      href={href}
                      className="flex h-full min-h-28 flex-col gap-2 rounded-lg border border-line bg-card p-4 hover:border-terracotta/50 focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      <span className="flex items-center gap-2 font-heading text-lg font-semibold">
                        <Icon className="size-5 text-terracotta-ink" aria-hidden />
                        {label}
                        <ChevronRight className="ml-auto size-4 text-muted-foreground" aria-hidden />
                      </span>
                      <span className="text-sm text-muted-foreground">{description}</span>
                      <span className="mt-auto flex flex-wrap gap-2">
                        {c.overdue > 0 && <Pill tone="bad">{c.overdue} overdue</Pill>}
                        {c.soon > 0 && <Pill tone="warn">{c.soon} due soon</Pill>}
                        {c.overdue === 0 && c.soon === 0 && (
                          <Pill tone="ok" icon={BellRing}>
                            All clear
                          </Pill>
                        )}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      )}
    </>
  );
}

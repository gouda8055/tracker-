"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FolderKanban, Plus } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { ErrorBox, Loading, Pill, SampleBadge } from "@/components/bits";
import { BudgetBar } from "@/components/budget-bar";
import { TagChips } from "@/components/tag-picker";
import { buttonVariants } from "@/components/ui/button";
import { Options, selectClass } from "@/components/form";
import { supabase } from "@/lib/supabase/client";
import { must, useData } from "@/lib/use-data";
import { totalsByProject } from "@/lib/db";
import { idsWithTag, loadLookups, tagsFor } from "@/lib/lookups";
import { loadSettings } from "@/lib/settings";
import { PROJECT_STATUSES, type Project } from "@/lib/types";
import { useFilterParams } from "@/lib/use-filter-params";

const STATUS_TONE = { Planned: "neutral", Active: "accent", "On hold": "warn", Done: "ok" } as const;

export function ProjectList() {
  const search = useSearchParams();
  const status = search.get("status") ?? "";
  const tag = search.get("tag") ?? "";
  const { setParam } = useFilterParams();

  const { data, loading, error } = useData(async () => {
    let query = supabase().from("projects").select("*").order("created_at", { ascending: false });
    if (status) query = query.eq("status", status);
    if (tag) query = query.in("id", await idsWithTag("project", tag));
    const [res, spent, settings, lookups] = await Promise.all([
      query,
      totalsByProject("expenses"),
      loadSettings(),
      loadLookups(),
    ]);
    const projects = must(res) as Project[];
    const tagMap = await tagsFor("project", projects.map((p) => p.id), lookups.tags);
    return { projects, spent, warn: settings.budget_warn_pct, lookups, tagMap };
  }, [status, tag], "projects");

  return (
    <>
      <PageHeader
        title="Projects"
        description="Each project's budget and spending."
        actions={
          <Link href="/projects/new" className={buttonVariants()}>
            <Plus aria-hidden /> New project
          </Link>
        }
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-2 md:max-w-xl">
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Status</span>
          <select className={selectClass} value={status} onChange={(e) => setParam("status", e.target.value)}>
            <Options items={PROJECT_STATUSES} empty="All statuses" />
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Tag</span>
          <select className={selectClass} value={tag} onChange={(e) => setParam("tag", e.target.value)}>
            <Options items={(data?.lookups.tags ?? []).map((t) => ({ value: t.id, label: t.name }))} empty="All tags" />
          </select>
        </label>
      </div>

      {loading && <Loading />}
      {error && <ErrorBox message={error} />}
      {data && data.projects.length === 0 && (
        <EmptyState
          icon={FolderKanban}
          title={status || tag ? "No projects match" : "No projects yet"}
          action={
            <Link href="/projects/new" className={buttonVariants()}>
              <Plus aria-hidden /> Add your first project
            </Link>
          }
        >
          {status || tag
            ? "Try a different filter."
            : "A project groups expenses, income and events, and tracks a budget. For example: “Website for Sharma Traders”."}
        </EmptyState>
      )}
      {data && data.projects.length > 0 && (
        <ul className="grid gap-3 md:grid-cols-2">
          {data.projects.map((p) => (
            <li key={p.id}>
              <Link
                href={`/projects/${p.id}`}
                className="grid gap-3 rounded-lg border border-line bg-card p-4 hover:border-terracotta/50 focus-visible:outline-2 focus-visible:outline-ring"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="flex items-center gap-2 text-lg font-semibold">
                      {p.name} <SampleBadge show={p.is_sample} />
                    </h2>
                    {p.client_org && <p className="text-sm text-muted-foreground">{p.client_org}</p>}
                  </div>
                  <Pill tone={STATUS_TONE[p.status]}>{p.status}</Pill>
                </div>
                <BudgetBar spent={data.spent.get(p.id) ?? 0} budget={p.budget_inr} warnPct={data.warn} compact />
                <TagChips ids={data.tagMap.get(p.id)} allTags={data.lookups.tags} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

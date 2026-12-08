"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Money, Pill, SampleBadge } from "@/components/bits";
import { TagChips } from "@/components/tag-picker";
import { formatDate } from "@/lib/format";
import { nameMap, type Lookups } from "@/lib/lookups";
import type { Expense, Income } from "@/lib/types";

const REIMB_TONE = { "Not claimable": null, Claimed: "warn", Reimbursed: "ok" } as const;

/** One line per expense; tap to open and edit. */
export function ExpenseRows({
  rows,
  lookups,
  tagMap,
}: {
  rows: Expense[];
  lookups: Lookups;
  tagMap?: Map<string, string[]>;
}) {
  const projectName = nameMap(lookups.projects);
  const categoryName = nameMap(lookups.categories);
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-card">
      {rows.map((e) => {
        const tone = REIMB_TONE[e.reimbursement_status];
        return (
          <li key={e.id}>
            <Link
              href={`/money/expenses/${e.id}`}
              className="flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
            >
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 font-medium">
                  <span className="truncate">{e.vendor || categoryName(e.category_id) || "Expense"}</span>
                  <SampleBadge show={e.is_sample} />
                  {tone && <Pill tone={tone}>{e.reimbursement_status}</Pill>}
                </p>
                <p className="truncate text-sm text-muted-foreground">
                  {[formatDate(e.date), categoryName(e.category_id), projectName(e.project_id), e.payment_method]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <TagChips ids={tagMap?.get(e.id)} allTags={lookups.tags} />
              </div>
              <Money value={e.amount_inr} className="font-semibold" />
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function IncomeRows({
  rows,
  lookups,
  tagMap,
}: {
  rows: Income[];
  lookups: Lookups;
  tagMap?: Map<string, string[]>;
}) {
  const projectName = nameMap(lookups.projects);
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-card">
      {rows.map((i) => (
        <li key={i.id}>
          <Link
            href={`/money/income/${i.id}`}
            className="flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
          >
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 font-medium">
                <span className="truncate">{i.from_name || "Income"}</span>
                <SampleBadge show={i.is_sample} />
              </p>
              <p className="truncate text-sm text-muted-foreground">
                {[formatDate(i.date), projectName(i.project_id), i.method].filter(Boolean).join(" · ")}
              </p>
              <TagChips ids={tagMap?.get(i.id)} allTags={lookups.tags} />
            </div>
            <Money value={i.amount_inr} className="font-semibold text-sage-ink" />
            <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  );
}

"use client";

import Link from "next/link";
import { Lightbulb, Plus } from "lucide-react";
import { Card } from "@/components/bits";
import { buttonVariants } from "@/components/ui/button";
import { useData } from "@/lib/use-data";
import { formatINR } from "@/lib/format";
import type { Reminder } from "@/lib/types";
import { ordinal, suggestBills } from "./logic";
import { loadRecentExpenses } from "./queries";

/** Vendors you paid in two or more of the last six months, offered as bills to add. */
export function BillSuggestions({ existing }: { existing: Reminder[] }) {
  const skip = existing.map((r) => r.title);
  const { data } = useData(async () => suggestBills(await loadRecentExpenses(), skip).slice(0, 5), [skip.join("|")]);
  if (!data?.length) return null;
  return (
    <Card>
      <h2 className="flex items-center gap-2 text-lg font-semibold">
        <Lightbulb className="size-5 text-amber-ink" aria-hidden /> Looks like regular bills
      </h2>
      <p className="mb-3 text-sm text-muted-foreground">From your expenses: you paid these in more than one month.</p>
      <ul className="divide-y divide-line">
        {data.map((s) => {
          const qs = new URLSearchParams({
            kind: "bill",
            title: s.vendor,
            amount: String(s.amount),
            day: String(s.day),
            ...(s.category_id ? { category: s.category_id } : {}),
          });
          return (
            <li key={s.vendor} className="flex flex-wrap items-center gap-3 py-2">
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{s.vendor}</span>
                <span className="block text-sm text-muted-foreground">
                  Paid in {s.months} months · last {formatINR(s.amount)} around the {ordinal(s.day)}
                </span>
              </span>
              <Link href={`/reminders/new?${qs.toString()}`} className={buttonVariants({ variant: "outline" })}>
                <Plus aria-hidden /> Add as bill
              </Link>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { TriangleAlert } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { formatDate, formatINR } from "@/lib/format";

type Match = { table: "expenses" | "incomes"; id: string; amount_inr: number; date: string };

/** Looks for an expense or income that already has this transaction ID or UTR. */
export async function findDuplicates(txnId: string, upiRef: string, ignoreId?: string): Promise<Match[]> {
  const found: Match[] = [];
  const checks = [
    ["txn_id", txnId.trim()],
    ["upi_ref", upiRef.trim()],
  ].filter(([, v]) => v);
  for (const table of ["expenses", "incomes"] as const) {
    for (const [column, value] of checks) {
      const { data } = await supabase().from(table).select("id,amount_inr,date").eq(column, value).limit(3);
      for (const row of data ?? []) {
        if (row.id !== ignoreId && !found.some((f) => f.id === row.id)) found.push({ table, ...row });
      }
    }
  }
  return found;
}

/** Warning box shown on forms when the same transaction seems to be saved already. */
export function DuplicateWarning({ txnId, upiRef, ignoreId }: { txnId: string; upiRef: string; ignoreId?: string }) {
  const [matches, setMatches] = useState<Match[]>([]);

  useEffect(() => {
    if (!txnId.trim() && !upiRef.trim()) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const result = await findDuplicates(txnId, upiRef, ignoreId);
      if (!cancelled) setMatches(result);
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [txnId, upiRef, ignoreId]);

  if (!matches.length || (!txnId.trim() && !upiRef.trim())) return null;
  return (
    <div role="alert" className="flex gap-2 rounded-lg border border-amber bg-amber/10 p-3 text-sm">
      <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-ink" aria-hidden />
      <div>
        <strong>Possible duplicate.</strong> This transaction ID / UTR is already saved:
        <ul className="mt-1 list-disc pl-5">
          {matches.map((m) => (
            <li key={m.id}>
              <Link
                className="underline"
                href={m.table === "expenses" ? `/money/expenses/${m.id}` : `/money/income/${m.id}`}
              >
                {m.table === "expenses" ? "Expense" : "Income"} of {formatINR(m.amount_inr)} on {formatDate(m.date)}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

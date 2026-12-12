"use client";

import Link from "next/link";
import { Pencil, Plus } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { ErrorBox, Loading, Money, Pill, SampleBadge } from "@/components/bits";
import { buttonVariants } from "@/components/ui/button";
import { useData } from "@/lib/use-data";
import { loadLookups, nameMap } from "@/lib/lookups";
import { formatDate, formatINR } from "@/lib/format";
import type { Reminder, ReminderKind } from "@/lib/types";
import { REPEAT_LABEL } from "./logic";
import { loadReminders } from "./queries";
import { RemindersNav } from "./reminders-nav";
import { KIND_TEXT, SECTION_FOR_KIND } from "./sections";
import { DuePill } from "./due-pill";
import { CompleteButton } from "./complete-dialog";
import { TaxPresetsButton } from "./tax-presets";
import { BillSuggestions } from "./bill-suggestions";

const EMPTY_TEXT: Partial<Record<ReminderKind, string>> = {
  bill: "Add electricity, water, internet, phone or app plans. When you mark one paid, it can be saved in your expenses and moves on to next month.",
  emi: "Add each loan with its monthly EMI and the number of instalments. You'll see how many are left and roughly how much is left to pay.",
  renewal: "Add insurance, vehicle papers, domains and hosting with their renewal date, so you hear about them before they lapse.",
  tax: "Add the GST, TDS and income tax dates that apply to you. The standard dates can be added in one go.",
};

export function ReminderListPage({ kind }: { kind: ReminderKind }) {
  const section = SECTION_FOR_KIND[kind]!;
  const text = KIND_TEXT[kind];
  const { data, loading, error, reload } = useData(async () => {
    const [rows, lookups] = await Promise.all([loadReminders(kind), loadLookups()]);
    return { rows, lookups };
  }, [kind]);

  const active = data?.rows.filter((r) => r.status === "active") ?? [];
  const finished = data?.rows.filter((r) => r.status === "done") ?? [];
  const category = nameMap(data?.lookups.categories);
  const addHref = `/reminders/new?kind=${kind}`;

  return (
    <>
      <PageHeader
        title={section.label}
        description={section.description}
        actions={
          <>
            {kind === "tax" && <TaxPresetsButton existing={data?.rows ?? []} onChange={reload} />}
            <Link href={addHref} className={buttonVariants()}>
              <Plus aria-hidden /> {text.add}
            </Link>
          </>
        }
      />
      <RemindersNav current={section.id} />

      {loading && <Loading />}
      {error && <ErrorBox message={error} />}

      {data && (
        <div className="grid gap-6">
          {kind === "bill" && <BillSuggestions existing={data.rows} />}

          {active.length === 0 ? (
            <EmptyState
              icon={section.icon}
              title={finished.length ? `No ${text.one}s left to do` : `No ${text.one}s yet`}
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  {kind === "tax" && <TaxPresetsButton existing={data.rows} onChange={reload} />}
                  <Link href={addHref} className={buttonVariants({ variant: kind === "tax" ? "outline" : "default" })}>
                    <Plus aria-hidden /> {text.add}
                  </Link>
                </div>
              }
            >
              {EMPTY_TEXT[kind]}
            </EmptyState>
          ) : (
            <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-card">
              {active.map((r) => (
                <ReminderRow key={r.id} reminder={r} categoryName={category(r.category_id)} onChange={reload} />
              ))}
            </ul>
          )}

          {finished.length > 0 && (
            <details className="rounded-lg border border-line bg-card">
              <summary className="flex min-h-11 cursor-pointer items-center px-4 font-medium">
                Finished ({finished.length})
              </summary>
              <ul className="divide-y divide-line border-t border-line">
                {finished.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{r.title}</p>
                      <p className="text-sm text-muted-foreground">
                        {[r.subtype, r.last_done_on ? `${text.doneShort} ${formatDate(r.last_done_on)}` : null].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                    <Pill tone="ok">{kind === "emi" ? "Loan finished" : "Finished"}</Pill>
                    <Link href={`/reminders/${r.id}/edit`} className={buttonVariants({ variant: "ghost" })}>
                      <Pencil aria-hidden /> Open
                    </Link>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}
    </>
  );
}

function ReminderRow({ reminder: r, categoryName, onChange }: { reminder: Reminder; categoryName: string; onChange: () => void }) {
  const left =
    r.kind === "emi" && r.total_installments ? Math.max(0, r.total_installments - r.installments_paid) : null;
  const details = [
    r.kind === "emi" ? r.lender : null,
    r.subtype,
    REPEAT_LABEL[r.repeat],
    r.kind === "emi" && r.total_installments ? `Paid ${r.installments_paid} of ${r.total_installments}` : null,
  ].filter(Boolean);

  return (
    <li className="flex flex-wrap items-center gap-3 px-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2 font-medium">
          {r.title} <SampleBadge show={r.is_sample} />
          {r.amount_inr ? <Money value={r.amount_inr} className="font-normal text-muted-foreground" /> : null}
        </p>
        <p className="text-sm text-muted-foreground">{details.join(" · ")}</p>
        {left !== null && r.amount_inr ? (
          <p className="text-sm text-muted-foreground">
            {left} {left === 1 ? "instalment" : "instalments"} left · about {formatINR(left * Number(r.amount_inr))} still to pay
          </p>
        ) : null}
      </div>
      <DuePill due={r.due_date} soonDays={r.remind_days_before} />
      <div className="flex gap-2">
        <CompleteButton reminder={r} categoryName={categoryName || undefined} onChange={onChange} />
        <Link href={`/reminders/${r.id}/edit`} className={buttonVariants({ variant: "outline", size: "icon" })} aria-label={`Edit ${r.title}`}>
          <Pencil aria-hidden />
        </Link>
      </div>
    </li>
  );
}

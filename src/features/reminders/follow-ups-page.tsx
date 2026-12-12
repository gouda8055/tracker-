"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Contact, Hourglass } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { ErrorBox, Loading, Pill, SampleBadge } from "@/components/bits";
import { Options, selectClass } from "@/components/form";
import { buttonVariants } from "@/components/ui/button";
import { supabase } from "@/lib/supabase/client";
import { selectAllPages } from "@/lib/db";
import { useData } from "@/lib/use-data";
import { useFilterParams } from "@/lib/use-filter-params";
import { formatDate, todayISO } from "@/lib/format";
import type { ContactRow } from "@/lib/types";
import { loadFollowUps } from "@/features/contacts/follow-ups";
import { FollowUpQueueView } from "@/features/contacts/contacts-page";
import { daysUntil, quietContacts } from "./logic";
import { RemindersNav } from "./reminders-nav";

const DAY_CHOICES = ["30", "60", "90", "180"];

export function FollowUpsPage() {
  const search = useSearchParams();
  const { setParam } = useFilterParams();
  const days = DAY_CHOICES.includes(search.get("days") ?? "") ? search.get("days")! : "60";

  const { data, loading, error } = useData(async () => {
    const [queue, contacts, interactions] = await Promise.all([
      loadFollowUps(),
      selectAllPages<ContactRow>((a, b) => supabase().from("contacts").select("*").order("id").range(a, b)),
      selectAllPages<{ contact_id: string; date: string }>((a, b) =>
        supabase().from("interactions").select("contact_id,date").order("id").range(a, b),
      ),
    ]);
    const quiet = quietContacts(contacts, interactions, todayISO(), Number(days));
    const byId = new Map(contacts.map((c) => [c.id, c]));
    return { queue, quiet: quiet.map((q) => ({ ...q, contact: byId.get(q.id)! })) };
  }, [days]);

  const today = todayISO();

  return (
    <>
      <PageHeader
        title="Follow-ups"
        description="People to get back to, from your contacts."
        actions={
          <Link href="/contacts" className={buttonVariants({ variant: "outline" })}>
            <Contact aria-hidden /> All contacts
          </Link>
        }
      />
      <RemindersNav current="follow-ups" />

      {loading && <Loading />}
      {error && <ErrorBox message={error} />}

      {data && (
        <div className="grid gap-8">
          <section aria-labelledby="planned-title">
            <h2 id="planned-title" className="mb-2 text-lg font-semibold">
              Planned follow-ups this week
            </h2>
            <FollowUpQueueView queue={data.queue} />
          </section>

          <section aria-labelledby="quiet-title">
            <div className="mb-2 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 id="quiet-title" className="text-lg font-semibold">
                  Not in touch for a while
                </h2>
                <p className="text-sm text-muted-foreground">
                  No call, meeting or message logged, and no follow-up date planned.
                </p>
              </div>
              <label className="grid gap-1 text-sm">
                <span className="font-medium">Not in touch for</span>
                <select className={selectClass} value={days} onChange={(e) => setParam("days", e.target.value === "60" ? "" : e.target.value)}>
                  <Options items={DAY_CHOICES.map((d) => ({ value: d, label: `${d} days or more` }))} />
                </select>
              </label>
            </div>
            {data.quiet.length === 0 ? (
              <EmptyState icon={Hourglass} title="Everyone is up to date">
                Log calls and meetings on a contact&apos;s page. People you haven&apos;t been in touch with for {days} days show
                up here.
              </EmptyState>
            ) : (
              <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-card">
                {data.quiet.map(({ contact: c, last, since }) => (
                  <li key={c.id}>
                    <Link
                      href={`/contacts/${c.id}`}
                      className="flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                    >
                      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-muted font-heading font-semibold text-terracotta-ink" aria-hidden>
                        {c.full_name.trim().charAt(0).toUpperCase()}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2 font-medium">
                          {c.full_name} <SampleBadge show={c.is_sample} />
                        </span>
                        <span className="block truncate text-sm text-muted-foreground">
                          {[c.company, last ? `Last in touch ${formatDate(last)}` : `Added ${formatDate(since)}, nothing logged yet`]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      </span>
                      <Pill tone="warn" icon={Hourglass}>
                        {daysUntil(today, since)} days
                      </Pill>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </>
  );
}

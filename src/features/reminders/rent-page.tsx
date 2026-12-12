"use client";

import Link from "next/link";
import { ChevronRight, Home, Plus } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { Card, ErrorBox, Loading, Money, SampleBadge } from "@/components/bits";
import { buttonVariants } from "@/components/ui/button";
import { supabase } from "@/lib/supabase/client";
import { must, useData } from "@/lib/use-data";
import { formatINR, todayISO } from "@/lib/format";
import type { Lease, Property, RentCharge } from "@/lib/types";
import { ordinal } from "./logic";
import { loadRentDue, RENT_SOON_DAYS, type ChargeWithLease } from "./queries";
import { RemindersNav } from "./reminders-nav";
import { DuePill } from "./due-pill";
import { RentPaidButton } from "./rent-paid-dialog";

type LeaseWithTenant = Lease & { contacts: { full_name: string } | null };

export function monthLabel(period: string) {
  const [y, m] = period.split("-").map(Number);
  return `${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m - 1]} ${y}`;
}

export function chargeLabel(c: ChargeWithLease) {
  return [c.leases?.contacts?.full_name ?? "Tenant", c.leases?.properties?.name, monthLabel(c.period)].filter(Boolean).join(" · ");
}

export function RentPage() {
  const { data, loading, error, reload } = useData(async () => {
    const due = await loadRentDue(); // also creates this month's rows
    const db = supabase();
    const thisMonth = `${todayISO().slice(0, 7)}-01`;
    const [properties, leases, monthCharges] = await Promise.all([
      db.from("properties").select("*").order("name"),
      db.from("leases").select("*, contacts(full_name)").order("start_date", { ascending: false }),
      db.from("rent_charges").select("*").eq("period", thisMonth),
    ]);
    return {
      due,
      properties: must(properties) as Property[],
      leases: must(leases) as LeaseWithTenant[],
      month: must(monthCharges) as RentCharge[],
    };
  }, []);

  const today = todayISO();
  const isCurrent = (l: Lease) => l.start_date <= today && (!l.end_date || l.end_date >= today);

  return (
    <>
      <PageHeader
        title="Rent"
        description="Rent from your tenants. Each payment you mark is saved in your income."
        actions={
          <Link href="/reminders/rent/properties/new" className={buttonVariants()}>
            <Plus aria-hidden /> Add property
          </Link>
        }
      />
      <RemindersNav current="rent" />

      {loading && <Loading />}
      {error && <ErrorBox message={error} />}

      {data && data.properties.length === 0 && (
        <EmptyState
          icon={Home}
          title="No properties yet"
          action={
            <Link href="/reminders/rent/properties/new" className={buttonVariants()}>
              <Plus aria-hidden /> Add your first property
            </Link>
          }
        >
          Add a flat, house or shop you rent out, then add the tenant. Each month&apos;s rent then shows up here until you
          mark it paid.
        </EmptyState>
      )}

      {data && data.properties.length > 0 && (
        <div className="grid gap-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <SummaryTile label="Rent expected this month" value={data.month.reduce((t, c) => t + Number(c.amount_inr), 0)} />
            <SummaryTile
              label="Received this month"
              value={data.month.reduce((t, c) => t + Number(c.paid_amount_inr ?? 0), 0)}
            />
            <SummaryTile
              label="Overdue now"
              value={data.due.filter((c) => c.due_date < today).reduce((t, c) => t + Number(c.amount_inr), 0)}
            />
          </div>

          <section aria-labelledby="due-title">
            <h2 id="due-title" className="mb-2 text-lg font-semibold">
              Rent to collect
            </h2>
            {data.due.length === 0 ? (
              <p className="rounded-lg border border-line bg-card p-4 text-muted-foreground">
                No rent is overdue or due in the next {RENT_SOON_DAYS} days.
              </p>
            ) : (
              <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-card">
                {data.due.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">
                        {c.leases?.contacts?.full_name ?? "Tenant"} <SampleBadge show={c.is_sample} />
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {c.leases?.properties?.name} · {monthLabel(c.period)} · <Money value={c.amount_inr} />
                      </p>
                    </div>
                    <DuePill due={c.due_date} soonDays={RENT_SOON_DAYS} />
                    <RentPaidButton charge={c} label={chargeLabel(c)} onChange={reload} />
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="props-title">
            <h2 id="props-title" className="mb-2 text-lg font-semibold">
              Properties
            </h2>
            <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-card">
              {data.properties.map((p) => {
                const current = data.leases.filter((l) => l.property_id === p.id && isCurrent(l));
                return (
                  <li key={p.id}>
                    <Link
                      href={`/reminders/rent/properties/${p.id}`}
                      className="flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                    >
                      <Home className="size-5 shrink-0 text-terracotta-ink" aria-hidden />
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-2 font-medium">
                          {p.name} <SampleBadge show={p.is_sample} />
                        </p>
                        <p className="truncate text-sm text-muted-foreground">
                          {current.length
                            ? current
                                .map((l) => `${l.contacts?.full_name ?? "Tenant"} · ${formatINR(l.monthly_rent_inr)} due on the ${ordinal(l.due_day)}`)
                                .join(" · ")
                            : "No tenant right now"}
                        </p>
                      </div>
                      <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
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

function SummaryTile({ label, value }: { label: string; value: number }) {
  return (
    <Card>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 font-heading text-2xl font-semibold">
        <Money value={value} />
      </p>
    </Card>
  );
}

"use client";

import Link from "next/link";
import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Pencil, Plus, Trash2, Undo2, UserRound } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { Card, Detail, ErrorBox, Loading, Money, Pill, SampleBadge } from "@/components/bits";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/lib/supabase/client";
import { friendlyError, logActivity } from "@/lib/db";
import { must, useData } from "@/lib/use-data";
import { formatDate, todayISO } from "@/lib/format";
import type { Lease, Property, RentCharge } from "@/lib/types";
import { ordinal } from "./logic";
import { generateRent, loadChargesForLeases, RENT_SOON_DAYS, undoRentPayment } from "./queries";
import { RemindersNav } from "./reminders-nav";
import { DuePill } from "./due-pill";
import { RentPaidButton } from "./rent-paid-dialog";
import { monthLabel } from "./rent-page";

type LeaseWithTenant = Lease & { contacts: { id: string; full_name: string } | null };

export function PropertyDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { data, loading, error, reload } = useData(async () => {
    await generateRent();
    const db = supabase();
    const property = must(await db.from("properties").select("*").eq("id", id).maybeSingle()) as Property | null;
    if (!property) throw new Error("This property was not found. It may have been deleted.");
    const leases = must(
      await db.from("leases").select("*, contacts(id, full_name)").eq("property_id", id).order("start_date", { ascending: false }),
    ) as LeaseWithTenant[];
    const charges = await loadChargesForLeases(leases.map((l) => l.id));
    return { property, leases, charges };
  }, [id]);

  if (loading) return <Loading />;
  if (error) return <ErrorBox message={error} />;
  if (!data) return null;
  const p = data.property;
  const today = todayISO();

  async function remove() {
    const { error: delError } = await supabase().from("properties").delete().eq("id", p.id);
    if (delError) {
      toast.error(friendlyError(delError));
      return;
    }
    await logActivity("property", p.id, "deleted", `Deleted property ${p.name}`);
    toast.success(`Deleted ${p.name}`);
    setConfirmDelete(false);
    router.push("/reminders/rent");
  }

  return (
    <>
      <PageHeader
        title={p.name}
        description={p.address ?? undefined}
        actions={
          <>
            <Link href={`/reminders/rent/properties/${p.id}/edit`} className={buttonVariants({ variant: "outline" })}>
              <Pencil aria-hidden /> Edit
            </Link>
            <Button type="button" variant="outline" onClick={() => setConfirmDelete(true)}>
              <Trash2 aria-hidden /> Delete
            </Button>
          </>
        }
      />
      <RemindersNav current="rent" />

      <div className="grid gap-6">
        {(p.monthly_rent_inr || p.notes || p.is_sample) && (
          <Card>
            <dl className="grid gap-3 sm:grid-cols-2">
              <Detail label="Usual monthly rent">{p.monthly_rent_inr ? <Money value={p.monthly_rent_inr} /> : null}</Detail>
              <Detail label="Notes">{p.notes}</Detail>
              {p.is_sample && <SampleBadge show />}
            </dl>
          </Card>
        )}

        <section aria-labelledby="leases-title">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h2 id="leases-title" className="text-lg font-semibold">
              Tenants and rent
            </h2>
            <Link href={`/reminders/rent/properties/${p.id}/leases/new`} className={buttonVariants({ variant: "outline" })}>
              <Plus aria-hidden /> Add tenant
            </Link>
          </div>

          {data.leases.length === 0 && (
            <EmptyState
              icon={UserRound}
              title="No tenant yet"
              action={
                <Link href={`/reminders/rent/properties/${p.id}/leases/new`} className={buttonVariants()}>
                  <Plus aria-hidden /> Add tenant
                </Link>
              }
            >
              Add who rents this place, the rent, the deposit and the day rent is due.
            </EmptyState>
          )}

          <div className="grid gap-4">
            {data.leases.map((l) => {
              const ended = Boolean(l.end_date && l.end_date < today);
              const charges = data.charges.filter((c) => c.lease_id === l.id);
              const tenant = l.contacts?.full_name ?? "Tenant (contact removed)";
              return (
                <Card key={l.id}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="flex flex-wrap items-center gap-2 text-lg font-semibold">
                        {l.contacts ? (
                          <Link className="underline" href={`/contacts/${l.contacts.id}`}>
                            {tenant}
                          </Link>
                        ) : (
                          tenant
                        )}
                        {ended ? <Pill tone="neutral">Lease ended</Pill> : <Pill tone="ok">Current</Pill>}
                      </h3>
                      <p className="text-sm text-muted-foreground">
                        From {formatDate(l.start_date)}
                        {l.end_date ? ` to ${formatDate(l.end_date)}` : ""} · <Money value={l.monthly_rent_inr} /> a month, due on
                        the {ordinal(l.due_day)}
                        {l.deposit_inr ? (
                          <>
                            {" "}
                            · Deposit <Money value={l.deposit_inr} />
                          </>
                        ) : null}
                      </p>
                      {l.notes && <p className="mt-1 text-sm">{l.notes}</p>}
                    </div>
                    <Link href={`/reminders/rent/leases/${l.id}/edit`} className={buttonVariants({ variant: "outline" })}>
                      <Pencil aria-hidden /> Edit lease
                    </Link>
                  </div>
                  <ChargeTable charges={charges} tenant={tenant} property={p.name} onChange={reload} />
                </Card>
              );
            })}
          </div>
        </section>
      </div>

      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-xl">Delete {p.name}?</DialogTitle>
            <DialogDescription>
              This also deletes its tenants&apos; leases and the rent history here. Rent already saved in your income stays
              there. This can&apos;t be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setConfirmDelete(false)}>
              Keep it
            </Button>
            <Button type="button" variant="destructive" onClick={remove}>
              <Trash2 aria-hidden /> Delete property
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function ChargeTable({
  charges,
  tenant,
  property,
  onChange,
}: {
  charges: RentCharge[];
  tenant: string;
  property: string;
  onChange: () => void;
}) {
  const [showAll, setShowAll] = useState(false);
  if (!charges.length) {
    return <p className="mt-3 text-sm text-muted-foreground">No rent months yet. They start from the lease start date.</p>;
  }
  const shown = showAll ? charges : charges.slice(0, 6);
  return (
    <div className="mt-4">
      <h4 className="mb-2 text-sm font-semibold text-muted-foreground">Rent by month</h4>
      <ul className="divide-y divide-line rounded-lg border border-line">
        {shown.map((c) => {
          const label = `${tenant} · ${property} · ${monthLabel(c.period)}`;
          return (
            <li key={c.id} className="flex flex-wrap items-center gap-3 px-3 py-2">
              <span className="w-24 font-medium">{monthLabel(c.period)}</span>
              <span className="flex-1 text-sm text-muted-foreground">
                <Money value={c.paid_amount_inr ?? c.amount_inr} />
                {c.paid_amount_inr && Number(c.paid_amount_inr) !== Number(c.amount_inr) ? (
                  <>
                    {" "}
                    of <Money value={c.amount_inr} />
                  </>
                ) : null}
              </span>
              <DuePill due={c.due_date} soonDays={RENT_SOON_DAYS} paidOn={c.paid_on} />
              {c.paid_on ? (
                <Button type="button" variant="ghost" onClick={() => undoRentPayment(c, label, onChange)}>
                  <Undo2 aria-hidden /> Mark unpaid
                </Button>
              ) : (
                <RentPaidButton charge={c} label={label} onChange={onChange} />
              )}
            </li>
          );
        })}
      </ul>
      {charges.length > 6 && (
        <Button type="button" variant="ghost" className="mt-2" onClick={() => setShowAll((v) => !v)}>
          {showAll ? "Show fewer months" : `Show all ${charges.length} months`}
        </Button>
      )}
    </div>
  );
}

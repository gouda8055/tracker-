"use client";

import Link from "next/link";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { CalendarDays, Check, ChevronLeft, ChevronRight, List, MapPin, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { Card, ErrorBox, Loading, Money, Pill, SampleBadge } from "@/components/bits";
import { TagChips } from "@/components/tag-picker";
import { Options, selectClass } from "@/components/form";
import { Button, buttonVariants } from "@/components/ui/button";
import { supabase } from "@/lib/supabase/client";
import { must, useData } from "@/lib/use-data";
import { idsWithTag, loadLookups, tagsFor } from "@/lib/lookups";
import { useFilterParams } from "@/lib/use-filter-params";
import { logActivity } from "@/lib/db";
import { formatDate, todayISO } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { EventRow } from "@/lib/types";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function EventsPage() {
  const search = useSearchParams();
  const { setParam, setParams } = useFilterParams();
  const tab = search.get("tab") === "attended" ? "attended" : "upcoming";
  const view = search.get("view") === "calendar" ? "calendar" : "list";
  const tag = search.get("tag") ?? "";
  const today = todayISO();

  const { data, loading, error, reload } = useData(async () => {
    const lookupsPromise = loadLookups();
    let q = supabase().from("events").select("*").order("start_date");
    if (tag) q = q.in("id", await idsWithTag("event", tag));
    const [lookups, res] = await Promise.all([lookupsPromise, q]);
    const events = must(res) as EventRow[];
    return { events, lookups, tagMap: await tagsFor("event", events.map((e) => e.id), lookups.tags) };
  }, [tag], "events");

  const isPast = (e: EventRow) => (e.end_date ?? e.start_date) < today;
  const upcoming = data?.events.filter((e) => !isPast(e)) ?? [];
  const needsAnswer = (data?.events.filter((e) => isPast(e) && e.attended === "unknown") ?? []).reverse();
  const attended = (data?.events.filter((e) => isPast(e) && e.attended === "yes") ?? []).reverse();
  const skipped = (data?.events.filter((e) => isPast(e) && e.attended === "no") ?? []).reverse();

  async function answer(e: EventRow, attendedValue: "yes" | "no") {
    const { error: err } = await supabase().from("events").update({ attended: attendedValue }).eq("id", e.id);
    if (err) return toast.error(err.message);
    await logActivity("event", e.id, "updated", `${attendedValue === "yes" ? "Went to" : "Skipped"} ${e.name}`);
    toast.success(attendedValue === "yes" ? `Marked as attended: ${e.name}` : `Marked as skipped: ${e.name}`);
    reload();
  }

  return (
    <>
      <PageHeader
        title="Events"
        description="Events you plan to attend or went to."
        actions={
          <Link href="/events/new" className={buttonVariants()}>
            <Plus aria-hidden /> Add event
          </Link>
        }
      />

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div role="tablist" aria-label="Events" className="inline-flex rounded-lg bg-muted p-1">
          {(["upcoming", "attended"] as const).map((t) => (
            <button
              key={t}
              role="tab"
              type="button"
              aria-selected={tab === t}
              onClick={() => setParam("tab", t === "attended" ? "attended" : "")}
              className={cn(
                "min-h-11 rounded-md px-4 text-sm font-medium",
                tab === t ? "bg-card font-semibold text-terracotta-ink" : "text-muted-foreground hover:text-ink",
              )}
            >
              {t === "upcoming" ? `Upcoming (${upcoming.length})` : `Attended (${attended.length})`}
            </button>
          ))}
        </div>
        <div className="inline-flex rounded-lg border border-line bg-card p-1" role="group" aria-label="View">
          <Button
            type="button"
            variant={view === "list" ? "secondary" : "ghost"}
            aria-pressed={view === "list"}
            onClick={() => setParams({ view: null })}
          >
            <List aria-hidden /> List
          </Button>
          <Button
            type="button"
            variant={view === "calendar" ? "secondary" : "ghost"}
            aria-pressed={view === "calendar"}
            onClick={() => setParams({ view: "calendar" })}
          >
            <CalendarDays aria-hidden /> Month
          </Button>
        </div>
        <label className="grid min-w-40 gap-1 text-sm">
          <span className="font-medium">Tag</span>
          <select className={selectClass} value={tag} onChange={(e) => setParam("tag", e.target.value)}>
            <Options items={(data?.lookups.tags ?? []).map((t) => ({ value: t.id, label: t.name }))} empty="All tags" />
          </select>
        </label>
      </div>

      {loading && <Loading />}
      {error && <ErrorBox message={error} />}

      {data && needsAnswer.length > 0 && (
        <Card className="mb-4 border-amber/60" title="Did you go?">
          <ul className="grid gap-2">
            {needsAnswer.slice(0, 5).map((e) => (
              <li key={e.id} className="flex flex-wrap items-center gap-2">
                <Link href={`/events/${e.id}`} className="min-w-0 flex-1 underline-offset-2 hover:underline">
                  <span className="font-medium">{e.name}</span>{" "}
                  <span className="text-sm text-muted-foreground">· {formatDate(e.start_date)}</span>
                </Link>
                <Button type="button" variant="outline" onClick={() => answer(e, "yes")}>
                  <Check aria-hidden /> Yes, I went
                </Button>
                <Button type="button" variant="ghost" onClick={() => answer(e, "no")}>
                  <X aria-hidden /> No
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {data && view === "calendar" && (
        <MonthCalendar events={tab === "upcoming" ? data.events : attended} today={today} />
      )}

      {data && view === "list" && tab === "upcoming" &&
        (upcoming.length ? (
          <EventList events={upcoming} tagMap={data.tagMap} lookups={data.lookups} />
        ) : (
          <EmptyState
            icon={CalendarDays}
            title="No upcoming events"
            action={<Link href="/events/new" className={buttonVariants()}><Plus aria-hidden /> Add event</Link>}
          >
            Add conferences, meetups and trade fairs you plan to attend. You can track their cost and who you met.
          </EmptyState>
        ))}

      {data && view === "list" && tab === "attended" && (
        <>
          {attended.length ? (
            <EventList events={attended} tagMap={data.tagMap} lookups={data.lookups} />
          ) : (
            <EmptyState icon={CalendarDays} title="No attended events yet">
              After an event&apos;s date passes, answer “Did you go?” and it will appear here.
            </EmptyState>
          )}
          {skipped.length > 0 && (
            <details className="mt-6">
              <summary className="min-h-11 cursor-pointer font-medium">Events you skipped ({skipped.length})</summary>
              <div className="mt-2">
                <EventList events={skipped} tagMap={data.tagMap} lookups={data.lookups} />
              </div>
            </details>
          )}
        </>
      )}
    </>
  );
}

function EventList({
  events,
  tagMap,
  lookups,
}: {
  events: EventRow[];
  tagMap: Map<string, string[]>;
  lookups: { tags: { id: string; name: string }[] };
}) {
  return (
    <ul className="grid gap-3">
      {events.map((e) => (
        <li key={e.id}>
          <Link
            href={`/events/${e.id}`}
            className="flex gap-4 rounded-lg border border-line bg-card p-4 hover:border-terracotta/50 focus-visible:outline-2 focus-visible:outline-ring"
          >
            <DateBadge date={e.start_date} />
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-2 font-semibold">
                {e.name} <SampleBadge show={e.is_sample} />
                {e.attended === "yes" && <Pill tone="ok">Attended</Pill>}
                {e.attended === "no" && <Pill tone="neutral" icon={X}>Skipped</Pill>}
              </p>
              <p className="text-sm text-muted-foreground">
                {formatDate(e.start_date)}
                {e.end_date && e.end_date !== e.start_date ? ` – ${formatDate(e.end_date)}` : ""}
              </p>
              {e.location && (
                <p className="flex items-center gap-1 text-sm text-muted-foreground">
                  <MapPin className="size-3.5" aria-hidden /> {e.location}
                </p>
              )}
              <TagChips ids={tagMap.get(e.id)} allTags={lookups.tags} />
            </div>
            {e.cost_inr ? <Money value={e.cost_inr} className="font-medium" /> : null}
          </Link>
        </li>
      ))}
    </ul>
  );
}

function DateBadge({ date }: { date: string }) {
  const [, m, d] = date.split("-");
  return (
    <span className="grid h-14 w-12 shrink-0 place-items-center rounded-lg border border-line bg-paper text-center leading-none">
      <span>
        <span className="block text-xs font-medium text-terracotta-ink uppercase">{MONTHS[Number(m) - 1].slice(0, 3)}</span>
        <span className="block font-heading text-xl font-semibold">{Number(d)}</span>
      </span>
    </span>
  );
}

/** Simple month grid; each event appears on every day it runs. */
function MonthCalendar({ events, today }: { events: EventRow[]; today: string }) {
  const [ty, tm] = today.split("-").map(Number);
  const [month, setMonth] = useState({ y: ty, m: tm });
  const pad = (n: number) => String(n).padStart(2, "0");
  const daysInMonth = new Date(Date.UTC(month.y, month.m, 0)).getUTCDate();
  const firstDow = (new Date(Date.UTC(month.y, month.m - 1, 1)).getUTCDay() + 6) % 7; // Monday first
  const cells: (string | null)[] = [
    ...Array(firstDow).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => `${month.y}-${pad(month.m)}-${pad(i + 1)}`),
  ];
  while (cells.length % 7) cells.push(null);
  const on = (day: string) => events.filter((e) => e.start_date <= day && (e.end_date ?? e.start_date) >= day);
  const move = (delta: number) => {
    const total = month.y * 12 + (month.m - 1) + delta;
    setMonth({ y: Math.floor(total / 12), m: (total % 12) + 1 });
  };

  return (
    <Card>
      <div className="mb-3 flex items-center justify-between">
        <Button type="button" variant="ghost" size="icon" onClick={() => move(-1)} aria-label="Previous month">
          <ChevronLeft aria-hidden />
        </Button>
        <h2 className="text-lg font-semibold" aria-live="polite">
          {MONTHS[month.m - 1]} {month.y}
        </h2>
        <Button type="button" variant="ghost" size="icon" onClick={() => move(1)} aria-label="Next month">
          <ChevronRight aria-hidden />
        </Button>
      </div>
      <div className="grid grid-cols-7 gap-px overflow-hidden rounded-lg border border-line bg-line text-sm">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
          <div key={d} className="bg-muted py-1 text-center text-xs font-medium text-muted-foreground">
            {d}
          </div>
        ))}
        {cells.map((day, i) => {
          const list = day ? on(day) : [];
          return (
            <div
              key={day ?? `empty-${i}`}
              className={cn("min-h-20 bg-card p-1", !day && "bg-paper", day === today && "ring-2 ring-terracotta ring-inset")}
            >
              {day && (
                <>
                  <span className={cn("block text-xs", day === today ? "font-bold text-terracotta-ink" : "text-muted-foreground")}>
                    {Number(day.slice(8))}
                    {day === today && <span className="sr-only"> (today)</span>}
                  </span>
                  <ul className="grid gap-0.5">
                    {list.map((e) => (
                      <li key={e.id}>
                        <Link
                          href={`/events/${e.id}`}
                          className="block truncate rounded bg-terracotta/10 px-1 py-0.5 text-[11px] text-terracotta-ink hover:bg-terracotta/20"
                          title={e.name}
                        >
                          {e.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          );
        })}
      </div>
    </Card>
  );
}

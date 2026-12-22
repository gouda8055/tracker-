"use client";

import Link from "next/link";
import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { BellRing, Check, Lightbulb, ListChecks, Pencil, Plus, Trash2, Trophy, ScanLine,
  UserPlus, X } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { Card, Detail, ErrorBox, Loading, Money, Pill, SampleBadge } from "@/components/bits";
import { TagChips } from "@/components/tag-picker";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/lib/supabase/client";
import { must, useData } from "@/lib/use-data";
import { currentTagIds, loadLookups, nameMap } from "@/lib/lookups";
import { deleteWithUndo, friendlyError, logActivity } from "@/lib/db";
import { downloadBlob } from "@/lib/download";
import { formatDate } from "@/lib/format";
import type { ContactRow, EventOutcome, EventRow, Expense, OutcomeType } from "@/lib/types";
import { ExpenseRows } from "@/features/money/money-rows";
import { sumAmounts } from "@/features/money/queries";

const OUTCOME_GROUPS: { type: OutcomeType; title: string; icon: typeof Trophy; placeholder: string }[] = [
  { type: "outcome", title: "Outcomes", icon: Trophy, placeholder: "e.g. Got 2 vendor quotes" },
  { type: "idea", title: "Ideas", icon: Lightbulb, placeholder: "e.g. Try QR codes on brochures" },
  { type: "next_step", title: "Next steps", icon: ListChecks, placeholder: "e.g. Send proposal to Asha" },
];

export function EventDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data, loading, error, reload } = useData(async () => {
    const db = supabase();
    const [found, outcomes, expenses, people, lookups, tagIds] = await Promise.all([
      db.from("events").select("*").eq("id", id).maybeSingle(),
      db.from("event_outcomes").select("*").eq("event_id", id).order("created_at"),
      db.from("expenses").select("*").eq("event_id", id).order("date", { ascending: false }),
      db.from("contacts").select("id,full_name,company,role,follow_up_status").eq("met_at_event_id", id).order("full_name"),
      loadLookups(),
      currentTagIds("event", id),
    ]);
    const event = must(found) as EventRow | null;
    if (!event) throw new Error("This event was not found. It may have been deleted.");
    return {
      event,
      outcomes: must(outcomes) as EventOutcome[],
      expenses: must(expenses) as Expense[],
      people: must(people) as Pick<ContactRow, "id" | "full_name" | "company" | "role" | "follow_up_status">[],
      lookups,
      tagIds,
    };
  }, [id]);

  if (loading) return <Loading />;
  if (error) return <ErrorBox message={error} />;
  if (!data) return null;
  const { event } = data;
  const linked = sumAmounts(data.expenses);

  async function remove() {
    const ok = await deleteWithUndo("events", event, { entity: "event", label: `event ${event.name}` });
    if (ok) router.push("/events");
  }

  async function setAttended(value: "yes" | "no") {
    const { error: err } = await supabase().from("events").update({ attended: value }).eq("id", event.id);
    if (err) return toast.error(friendlyError(err));
    await logActivity("event", event.id, "updated", `${value === "yes" ? "Went to" : "Skipped"} ${event.name}`);
    toast.success("Saved");
    reload();
  }

  return (
    <>
      <PageHeader
        title={event.name}
        description={`${formatDate(event.start_date)}${event.end_date && event.end_date !== event.start_date ? ` – ${formatDate(event.end_date)}` : ""}${event.location ? ` · ${event.location}` : ""}`}
        actions={
          <>
            <Link href={`/events/${id}/edit`} className={buttonVariants({ variant: "outline" })}>
              <Pencil aria-hidden /> Edit
            </Link>
            <Button variant="destructive" onClick={remove}>
              <Trash2 aria-hidden /> Delete
            </Button>
          </>
        }
      />

      <div className="grid gap-4 md:grid-cols-3">
        <Card title="Details" className="md:col-span-2">
          <dl className="grid gap-3 sm:grid-cols-2">
            <Detail label="Did you go?">
              <span className="flex flex-wrap items-center gap-2">
                {event.attended === "yes" && <Pill tone="ok">Attended</Pill>}
                {event.attended === "no" && <Pill tone="neutral" icon={X}>Skipped</Pill>}
                {event.attended === "unknown" && <Pill tone="neutral">Not answered</Pill>}
                <SampleBadge show={event.is_sample} />
              </span>
            </Detail>
            <Detail label="Organiser">{event.organizer}</Detail>
            <Detail label="Why going">{event.purpose}</Detail>
            <Detail label="Project">
              {event.project_id && (
                <Link className="underline" href={`/projects/${event.project_id}`}>
                  {nameMap(data.lookups.projects)(event.project_id)}
                </Link>
              )}
            </Detail>
            <Detail label="Reminder">{event.reminder_at ? new Date(event.reminder_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" }) : null}</Detail>
            <Detail label="Notes">{event.notes}</Detail>
            {data.tagIds.length > 0 && <Detail label="Tags"><TagChips ids={data.tagIds} allTags={data.lookups.tags} /></Detail>}
          </dl>
          <div className="mt-4 flex flex-wrap gap-2">
            {event.attended !== "yes" && (
              <Button variant="outline" onClick={() => setAttended("yes")}>
                <Check aria-hidden /> I went
              </Button>
            )}
            {event.attended !== "no" && (
              <Button variant="ghost" onClick={() => setAttended("no")}>
                <X aria-hidden /> I didn&apos;t go
              </Button>
            )}
            <Button variant="outline" onClick={() => downloadIcs(event)}>
              <BellRing aria-hidden /> Add to phone calendar
            </Button>
          </div>
        </Card>
        <Card title="Cost">
          <dl className="grid gap-3">
            <Detail label="Ticket / entry"><Money value={event.cost_inr ?? 0} /></Detail>
            <Detail label="Linked expenses"><Money value={linked} /></Detail>
            <Detail label="Total"><Money value={Number(event.cost_inr ?? 0) + linked} className="text-lg font-semibold" /></Detail>
          </dl>
        </Card>
      </div>

      <section className="mt-8 grid gap-4 md:grid-cols-3">
        {OUTCOME_GROUPS.map((g) => (
          <OutcomeList
            key={g.type}
            eventId={event.id}
            group={g}
            items={data.outcomes.filter((o) => o.type === g.type)}
            onChange={reload}
          />
        ))}
      </section>

      <section className="mt-8">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-semibold">People met ({data.people.length})</h2>
          <div className="flex flex-wrap gap-2">
            <Link href={`/contacts/scan?event=${event.id}`} className={buttonVariants({ variant: "outline" })}>
              <ScanLine aria-hidden /> Scan card
            </Link>
            <Link href={`/contacts/new?event=${event.id}`} className={buttonVariants({ variant: "outline" })}>
              <UserPlus aria-hidden /> Add person
            </Link>
          </div>
        </div>
        {data.people.length ? (
          <ul className="divide-y divide-line rounded-lg border border-line bg-card">
            {data.people.map((p) => (
              <li key={p.id}>
                <Link href={`/contacts/${p.id}`} className="flex min-h-14 items-center gap-3 px-4 py-2 hover:bg-muted">
                  <span className="flex-1">
                    <span className="block font-medium">{p.full_name}</span>
                    <span className="block text-sm text-muted-foreground">{[p.role, p.company].filter(Boolean).join(" · ")}</span>
                  </span>
                  <Pill tone={p.follow_up_status === "Done" ? "ok" : p.follow_up_status === "To follow up" ? "accent" : "neutral"}>
                    {p.follow_up_status}
                  </Pill>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-lg border border-dashed border-line bg-card p-4 text-muted-foreground">
            Nobody linked yet. Scan business cards from the + button and choose this event.
          </p>
        )}
      </section>

      <section className="mt-8">
        <h2 className="mb-3 text-xl font-semibold">Linked expenses</h2>
        {data.expenses.length ? (
          <ExpenseRows rows={data.expenses} lookups={data.lookups} />
        ) : (
          <p className="rounded-lg border border-dashed border-line bg-card p-4 text-muted-foreground">
            No expenses linked. When adding an expense (travel, food…), choose this event in the “Event” box.
          </p>
        )}
      </section>
    </>
  );
}

function OutcomeList({
  eventId,
  group,
  items,
  onChange,
}: {
  eventId: string;
  group: (typeof OUTCOME_GROUPS)[number];
  items: EventOutcome[];
  onChange: () => void;
}) {
  const [text, setText] = useState("");
  const Icon = group.icon;
  const inputId = `add-${group.type}`;

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    const { error } = await supabase().from("event_outcomes").insert({ event_id: eventId, type: group.type, text: text.trim() });
    if (error) return toast.error(friendlyError(error));
    setText("");
    onChange();
  }

  async function toggle(item: EventOutcome) {
    await supabase().from("event_outcomes").update({ done: !item.done }).eq("id", item.id);
    onChange();
  }

  return (
    <Card>
      <h3 className="mb-3 flex items-center gap-2 text-lg font-semibold">
        <Icon className="size-5 text-terracotta-ink" aria-hidden /> {group.title}
      </h3>
      {items.length === 0 && <p className="mb-3 text-sm text-muted-foreground">Nothing yet.</p>}
      <ul className="mb-3 grid gap-1">
        {items.map((item) => (
          <li key={item.id} className="flex items-start gap-2">
            <label className="flex min-h-11 flex-1 items-start gap-3 py-2">
              <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-sage" checked={item.done} onChange={() => toggle(item)} />
              <span className={item.done ? "text-muted-foreground line-through" : ""}>
                {item.text}
                {item.done && <span className="sr-only"> (done)</span>}
              </span>
            </label>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Delete “${item.text}”`}
              onClick={() =>
                deleteWithUndo("event_outcomes", item, { entity: "event", label: `“${item.text}”`, onChange })
              }
            >
              <Trash2 aria-hidden />
            </Button>
          </li>
        ))}
      </ul>
      <form onSubmit={add} className="flex gap-2">
        <label htmlFor={inputId} className="sr-only">
          Add to {group.title}
        </label>
        <Input id={inputId} value={text} onChange={(e) => setText(e.target.value)} placeholder={group.placeholder} />
        <Button type="submit" variant="outline" size="icon" aria-label={`Add to ${group.title}`} disabled={!text.trim()}>
          <Plus aria-hidden />
        </Button>
      </form>
    </Card>
  );
}

/** A calendar file your phone can open: adds the event with an alert at the reminder time. */
function downloadIcs(event: EventRow) {
  const d = (s: string) => s.replace(/-/g, "");
  const end = event.end_date ?? event.start_date;
  const [y, m, day] = end.split("-").map(Number);
  const after = new Date(Date.UTC(y, m - 1, day + 1)).toISOString().slice(0, 10);
  const esc = (s: string) => s.replace(/[\\,;]/g, (c) => `\\${c}`).replace(/\n/g, "\\n");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Tracker//EN",
    "BEGIN:VEVENT",
    `UID:${event.id}@tracker`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`,
    `DTSTART;VALUE=DATE:${d(event.start_date)}`,
    `DTEND;VALUE=DATE:${d(after)}`,
    `SUMMARY:${esc(event.name)}`,
    ...(event.location ? [`LOCATION:${esc(event.location)}`] : []),
    ...(event.purpose ? [`DESCRIPTION:${esc(event.purpose)}`] : []),
  ];
  if (event.reminder_at) {
    const at = new Date(event.reminder_at).toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
    lines.push("BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(event.name)}`, `TRIGGER;VALUE=DATE-TIME:${at}`, "END:VALARM");
  }
  lines.push("END:VEVENT", "END:VCALENDAR");
  downloadBlob(new Blob([lines.join("\r\n")], { type: "text/calendar" }), `${event.name.replace(/[^\w-]+/g, "_")}.ics`);
}

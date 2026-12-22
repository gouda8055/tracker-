"use client";

import { escapeLike, filterValue } from "@/lib/safe";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AlarmClock, CalendarCheck, CalendarClock, Contact, Plus, ScanLine, Search, X } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { ErrorBox, Loading, Pill, SampleBadge, type Tone } from "@/components/bits";
import { TagChips } from "@/components/tag-picker";
import { Options, selectClass } from "@/components/form";
import { Input } from "@/components/ui/input";
import { Button, buttonVariants } from "@/components/ui/button";
import { supabase } from "@/lib/supabase/client";
import { must, useData } from "@/lib/use-data";
import { idsWithTag, loadLookups, nameMap, tagsFor } from "@/lib/lookups";
import { useFilterParams } from "@/lib/use-filter-params";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { FOLLOW_UP_STATUSES, type ContactRow, type FollowUpStatus } from "@/lib/types";
import { loadFollowUps } from "./follow-ups";

export const STATUS_TONE: Record<FollowUpStatus, Tone> = {
  New: "neutral",
  "To follow up": "accent",
  Waiting: "warn",
  Done: "ok",
  "Not relevant": "neutral",
};

export function ContactsPage() {
  const search = useSearchParams();
  const { setParam, setParams } = useFilterParams();
  const tab = search.get("tab") === "followups" ? "followups" : "all";
  const q = search.get("q") ?? "";
  const status = search.get("status") ?? "";
  const event = search.get("event") ?? "";
  const tag = search.get("tag") ?? "";
  const company = search.get("company") ?? "";
  const [text, setText] = useState(q);

  // Search box updates the address after you stop typing
  useEffect(() => {
    const t = setTimeout(() => {
      if (text !== q) setParam("q", text);
    }, 350);
    return () => clearTimeout(t);
  }, [text, q, setParam]);

  const { data, loading, error } = useData(async () => {
    const lookupsPromise = loadLookups();
    if (tab === "followups") {
      const [lookups, queue] = await Promise.all([lookupsPromise, loadFollowUps()]);
      return { lookups, contacts: null, queue, tagMap: new Map<string, string[]>() };
    }
    let query = supabase().from("contacts").select("*").order("full_name");
    const term = q.trim();
    if (term) {
      // Quoted + escaped, so what's typed can only ever be a search word
      const v = filterValue(`%${escapeLike(term)}%`);
      query = query.or(`full_name.ilike.${v},company.ilike.${v},email.ilike.${v},role.ilike.${v}`);
    }
    if (company.trim()) query = query.ilike("company", `%${escapeLike(company.trim())}%`);
    if (status) query = query.eq("follow_up_status", status);
    if (event) query = query.eq("met_at_event_id", event);
    if (tag) query = query.in("id", await idsWithTag("contact", tag));
    const [lookups, res] = await Promise.all([lookupsPromise, query]);
    const contacts = must(res) as ContactRow[];
    return { lookups, contacts, queue: null, tagMap: await tagsFor("contact", contacts.map((c) => c.id), lookups.tags) };
  }, [tab, q, status, event, tag, company], "contacts");

  const filtered = Boolean(q || status || event || tag || company);

  return (
    <>
      <PageHeader
        title="Contacts"
        description="People you met and who to follow up with."
        actions={
          <>
            <Link href="/contacts/scan" className={buttonVariants({ variant: "outline" })}>
              <ScanLine aria-hidden /> Scan card
            </Link>
            <Link href="/contacts/new" className={buttonVariants()}>
              <Plus aria-hidden /> Add contact
            </Link>
          </>
        }
      />

      <div role="tablist" aria-label="Contacts" className="mb-4 inline-flex rounded-lg bg-muted p-1">
        {(["all", "followups"] as const).map((t) => (
          <button
            key={t}
            role="tab"
            type="button"
            aria-selected={tab === t}
            onClick={() => setParam("tab", t === "followups" ? "followups" : "")}
            className={cn(
              "flex min-h-11 items-center gap-2 rounded-md px-4 text-sm font-medium",
              tab === t ? "bg-card font-semibold text-terracotta-ink" : "text-muted-foreground hover:text-ink",
            )}
          >
            {t === "all" ? <Contact className="size-4" aria-hidden /> : <AlarmClock className="size-4" aria-hidden />}
            {t === "all" ? "All contacts" : "Follow-ups"}
          </button>
        ))}
      </div>

      {tab === "all" && (
        <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <label className="grid gap-1 text-sm sm:col-span-2 lg:col-span-1">
            <span className="font-medium">Search name, company, email</span>
            <span className="relative">
              <Search className="absolute top-3.5 left-3 size-4 text-muted-foreground" aria-hidden />
              <Input className="pl-9" value={text} onChange={(e) => setText(e.target.value)} placeholder="Search…" />
            </span>
          </label>
          <label className="grid gap-1 text-sm">
            <span className="font-medium">Company</span>
            <Input defaultValue={company} onBlur={(e) => setParam("company", e.target.value)} onKeyDown={(e) => e.key === "Enter" && setParam("company", e.currentTarget.value)} />
          </label>
          <label className="grid gap-1 text-sm">
            <span className="font-medium">Follow-up status</span>
            <select className={selectClass} value={status} onChange={(e) => setParam("status", e.target.value)}>
              <Options items={FOLLOW_UP_STATUSES} empty="Any status" />
            </select>
          </label>
          <label className="grid gap-1 text-sm">
            <span className="font-medium">Met at event</span>
            <select className={selectClass} value={event} onChange={(e) => setParam("event", e.target.value)}>
              <Options items={(data?.lookups.events ?? []).map((e) => ({ value: e.id, label: e.name }))} empty="Any event" />
            </select>
          </label>
          <label className="grid gap-1 text-sm">
            <span className="font-medium">Tag</span>
            <select className={selectClass} value={tag} onChange={(e) => setParam("tag", e.target.value)}>
              <Options items={(data?.lookups.tags ?? []).map((t) => ({ value: t.id, label: t.name }))} empty="All tags" />
            </select>
          </label>
          {filtered && (
            <div>
              <Button
                variant="ghost"
                onClick={() => {
                  setText("");
                  setParams({ q: null, status: null, event: null, tag: null, company: null });
                }}
              >
                <X aria-hidden /> Clear filters
              </Button>
            </div>
          )}
        </div>
      )}

      {loading && <Loading />}
      {error && <ErrorBox message={error} />}

      {data?.contacts && data.contacts.length === 0 && (
        <EmptyState
          icon={Contact}
          title={filtered ? "No contacts match" : "No contacts yet"}
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Link href="/contacts/scan" className={buttonVariants()}>
                <ScanLine aria-hidden /> Scan a business card
              </Link>
              <Link href="/contacts/new" className={buttonVariants({ variant: "outline" })}>
                Type it in
              </Link>
            </div>
          }
        >
          {filtered ? "Try a different search or clear the filters." : "Scan the business cards you collect at events — the text is read on your phone."}
        </EmptyState>
      )}
      {data?.contacts && data.contacts.length > 0 && (
        <ContactList contacts={data.contacts} eventName={nameMap(data.lookups.events)} tagMap={data.tagMap} tags={data.lookups.tags} />
      )}

      {data?.queue && <FollowUpQueueView queue={data.queue} />}
    </>
  );
}

export function ContactList({
  contacts,
  eventName,
  tagMap,
  tags,
  showDate = false,
}: {
  contacts: ContactRow[];
  eventName?: (id: string | null) => string;
  tagMap?: Map<string, string[]>;
  tags?: { id: string; name: string }[];
  showDate?: boolean;
}) {
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-card">
      {contacts.map((c) => (
        <li key={c.id}>
          <Link
            href={`/contacts/${c.id}`}
            className="flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-muted font-heading font-semibold text-terracotta-ink" aria-hidden>
              {c.full_name.trim().charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-2 font-medium">
                {c.full_name} <SampleBadge show={c.is_sample} />
              </p>
              <p className="truncate text-sm text-muted-foreground">
                {[c.role, c.company, eventName?.(c.met_at_event_id) && `Met at ${eventName(c.met_at_event_id)}`].filter(Boolean).join(" · ")}
              </p>
              {showDate && c.next_follow_up_date && (
                <p className="text-sm text-muted-foreground">
                  Follow up {formatDate(c.next_follow_up_date)}
                  {c.next_step ? ` · ${c.next_step}` : ""}
                </p>
              )}
              {tags && <TagChips ids={tagMap?.get(c.id)} allTags={tags} />}
            </div>
            <Pill tone={STATUS_TONE[c.follow_up_status]}>{c.follow_up_status}</Pill>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function FollowUpQueueView({ queue }: { queue: { overdue: ContactRow[]; today: ContactRow[]; thisWeek: ContactRow[] } }) {
  const groups = [
    { key: "overdue", title: "Overdue", rows: queue.overdue, icon: AlarmClock, tone: "bad" as Tone },
    { key: "today", title: "Today", rows: queue.today, icon: CalendarClock, tone: "warn" as Tone },
    { key: "week", title: "Later this week", rows: queue.thisWeek, icon: CalendarCheck, tone: "neutral" as Tone },
  ];
  const total = queue.overdue.length + queue.today.length + queue.thisWeek.length;
  if (!total) {
    return (
      <EmptyState icon={CalendarCheck} title="Nothing to follow up this week">
        Give contacts a “Next follow-up date” and they will show up here on the day.
      </EmptyState>
    );
  }
  return (
    <div className="grid gap-6">
      {groups.map((g) =>
        g.rows.length ? (
          <section key={g.key}>
            <h2 className="mb-2 flex items-center gap-2 text-lg font-semibold">
              <Pill tone={g.tone} icon={g.icon}>
                {g.title}
              </Pill>
              <span className="text-sm font-normal text-muted-foreground">{g.rows.length}</span>
            </h2>
            <ContactList contacts={g.rows} showDate />
          </section>
        ) : null,
      )}
    </div>
  );
}

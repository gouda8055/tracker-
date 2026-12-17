"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { AppTile } from "@/components/shell/app-switcher";
import { displayName, initials } from "@/components/shell/user-card";
import { APPS, type AppId } from "@/lib/apps";
import { supabase } from "@/lib/supabase/client";
import { todayISO } from "@/lib/format";
import { loadAttention } from "@/features/reminders/queries";
import { cn } from "@/lib/utils";

type Stat = { pill: string; meta: string; tone: "accent" | "ok" | "warn" | "neutral" };

function timeAgo(iso: string) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const h = Math.round(mins / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? "yesterday" : `${d} days ago`;
}

function greeting() {
  const hour = Number(new Intl.DateTimeFormat("en-IN", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" }).format(new Date()));
  if (hour < 5) return "Good night";
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

const noSubscribe = () => () => {};

const plural = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;

/** A live line or two per app card. Each one fails quietly, so the launcher always opens. */
async function loadStats(): Promise<Partial<Record<AppId, Stat>>> {
  const db = supabase();
  const safe = <T,>(p: PromiseLike<T>) => Promise.resolve(p).catch(() => null);
  const [projects, lastActivity, rooms, files, attention] = await Promise.all([
    safe(db.from("projects").select("id", { count: "exact", head: true }).eq("status", "Active")),
    safe(db.from("activity_log").select("created_at").order("created_at", { ascending: false }).limit(1).maybeSingle()),
    safe(db.from("rm_rooms").select("id", { count: "exact", head: true })),
    safe(db.from("rm_messages").select("id", { count: "exact", head: true }).not("file_path", "is", null)),
    safe(loadAttention()),
  ]);
  const today = todayISO();
  const due = (attention ?? []).filter((a) => a.due <= today);
  const next = (attention ?? []).filter((a) => a.due > today).sort((a, b) => a.due.localeCompare(b.due))[0];
  const last = (lastActivity?.data as { created_at?: string } | null)?.created_at;
  return {
    tracker: {
      pill: plural(projects?.count ?? 0, "active project"),
      meta: last ? `Last activity ${timeAgo(last)}` : "Track money, events and contacts",
      tone: "accent",
    },
    rooms: {
      pill: plural(rooms?.count ?? 0, "active room"),
      meta: `${plural(files?.count ?? 0, "file")} shared · files delete after 7 days`,
      tone: "ok",
    },
    reminders: {
      pill: due.length ? `${due.length} due now` : "Nothing due today",
      meta: next ? `Next: ${next.title}` : "Rent, bills, EMIs, renewals and tax dates",
      tone: due.length ? "warn" : "neutral",
    },
    settings: { pill: "Your account", meta: "Profile, password and apps", tone: "neutral" },
  };
}

const TONE: Record<Stat["tone"], string> = {
  accent: "border-terracotta/40 bg-cream text-terracotta-ink",
  ok: "border-sage/40 bg-sage/10 text-sage-ink",
  warn: "border-brick/30 bg-brick/8 text-brick",
  neutral: "border-line bg-muted text-ink",
};

/** The front door: pick an app. */
export function Launcher() {
  const [name, setName] = useState("");
  const [stats, setStats] = useState<Partial<Record<AppId, Stat>>>({});
  const [query, setQuery] = useState("");
  // Worked out in the browser (the page itself is built ahead of time)
  const hello = useSyncExternalStore(noSubscribe, greeting, () => "Hello");
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let alive = true;
    supabase()
      .auth.getUser()
      .then(({ data }) => alive && setName(displayName(data.user)));
    loadStats().then((s) => alive && setStats(s));
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      alive = false;
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? APPS.filter((a) => `${a.name} ${a.description}`.toLowerCase().includes(q)) : APPS;
  }, [query]);

  const first = name.split(" ")[0];

  return (
    <div className="flex min-h-dvh flex-col bg-linear-to-b from-card to-paper">
      <header className="flex flex-wrap items-center gap-3 border-b border-line bg-card px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))] md:px-8">
        <span className="flex items-center gap-2 pr-3 text-xl font-extrabold text-ink md:border-r md:border-line">
          <span className="grid size-8 place-items-center rounded-[9px] bg-espresso text-sm text-white" aria-hidden>RG</span>
          RG
        </span>
        <label className="relative order-last w-full md:order-none md:mx-auto md:w-auto md:max-w-md md:flex-1">
          <span className="sr-only">Search apps</span>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            ref={searchRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search apps…"
            className="h-11 w-full rounded-xl border border-line bg-paper pr-14 pl-9 text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40"
          />
          <kbd className="absolute top-1/2 right-3 hidden -translate-y-1/2 rounded-md border border-line bg-card px-1.5 py-0.5 text-xs text-muted-foreground md:block">⌘K</kbd>
        </label>
        <Link
          href="/account"
          aria-label="Your account"
          className="ml-auto grid size-11 place-items-center rounded-full bg-espresso text-sm font-bold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:ml-0"
        >
          {initials(name)}
        </Link>
      </header>

      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 pt-10 pb-12 md:px-8 md:pt-16">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-3 md:mb-10">
          <div>
            <h1 className="text-3xl font-extrabold md:text-5xl">
              {hello}
              {first ? `, ${first}` : ""}
            </h1>
            <p className="mt-2 text-base text-muted-foreground md:text-lg">Select an application or search across your workspace.</p>
          </div>
          <p className="text-sm text-muted-foreground">{plural(APPS.length, "application")} available</p>
        </div>

        {shown.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line bg-card p-8 text-center text-muted-foreground">No app matches “{query}”.</p>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2 md:gap-6">
            {shown.map((app) => {
              const s = stats[app.id];
              return (
                <li key={app.id}>
                  <Link
                    href={app.href}
                    className="flex h-full items-center gap-5 rounded-2xl border border-line bg-card p-5 transition-shadow hover:border-terracotta/50 hover:shadow-lg hover:shadow-espresso/5 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring md:gap-6 md:p-7"
                  >
                    <span className="md:hidden">
                      <AppTile id={app.id} />
                    </span>
                    <span className="hidden md:block">
                      <AppTile id={app.id} size="lg" />
                    </span>
                    <span className="flex min-w-0 flex-col gap-2">
                      <span className="text-xl font-extrabold md:text-3xl">{app.name}</span>
                      <span className="text-sm text-muted-foreground md:text-base">{app.description}</span>
                      {s ? (
                        <>
                          <span className={cn("self-start rounded-lg border px-2.5 py-1 text-sm font-medium", TONE[s.tone])}>{s.pill}</span>
                          <span className="truncate text-sm text-muted-foreground">{s.meta}</span>
                        </>
                      ) : (
                        <span className="h-7 w-32 animate-pulse rounded-lg bg-muted motion-reduce:animate-none" aria-hidden />
                      )}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        <p className="mt-10 text-center text-sm text-muted-foreground">Press ⌘K to search apps · Switch apps any time with the grid button</p>
      </main>
    </div>
  );
}

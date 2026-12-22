"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowUpRight, Search } from "lucide-react";
import { RgLogo } from "@/components/shell/rg-logo";
import { HeroVideo } from "@/components/shell/hero-video";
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
  const dueCount = stats.reminders?.tone === "warn" ? stats.reminders.pill : null;

  return (
    <div className="min-h-dvh bg-paper px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-10 text-ink md:px-10 md:pt-6">
      <header className="mx-auto flex max-w-6xl items-center gap-3">
        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-espresso text-on-espresso md:size-14">
          <RgLogo className="h-[18px] w-auto md:h-5" />
        </span>
        <span className="min-w-0 flex-1">
          <b className="block truncate text-lg font-semibold md:text-xl">Hello, Boss</b>
          <span className="text-sm text-muted-foreground">
            {hello}
            {first ? `, ${first}` : ""}
          </span>
        </span>
        <label className="relative hidden w-[380px] md:block">
          <span className="sr-only">Search apps</span>
          <Search className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2" aria-hidden />
          <input
            ref={searchRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search apps"
            className="h-13 w-full rounded-full border border-line bg-card pr-14 pl-11 text-[15px] outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40"
          />
          <kbd className="absolute top-1/2 right-4 -translate-y-1/2 text-xs text-muted-foreground">⌘K</kbd>
        </label>
        <button
          type="button"
          onClick={() => searchRef.current?.focus()}
          aria-label="Search apps"
          className="grid size-12 place-items-center rounded-full border border-line bg-card md:hidden"
        >
          <Search className="size-5" aria-hidden />
        </button>
        <Link
          href="/account"
          aria-label="Your account"
          className="grid size-12 shrink-0 place-items-center rounded-full bg-peri font-bold md:size-13"
        >
          {initials(name)}
        </Link>
      </header>

      <section
        aria-labelledby="hello"
        className="mx-auto mt-5 grid max-w-6xl gap-4 rounded-[34px] bg-peri p-3 md:mt-6 md:grid-cols-[1fr_1.1fr] md:items-center md:gap-6 md:rounded-[40px] md:p-7"
      >
        <div className="relative order-1 h-52 overflow-hidden rounded-[26px] bg-[#e9ebec] md:order-2 md:h-[440px] md:rounded-[32px]">
          <HeroVideo />
          <span className="absolute bottom-4 left-4 hidden min-h-10 items-center rounded-full bg-white/90 px-4 text-sm font-semibold md:inline-flex">
            RG suite · {plural(APPS.length, "app")}
          </span>
        </div>
        <div className="order-2 px-3 pb-3 md:order-1 md:px-4 md:pb-0">
          <span className="inline-flex min-h-9 items-center gap-2 rounded-full bg-card px-3.5 text-sm font-medium">
            <span className={cn("size-2 rounded-full", dueCount ? "bg-orange" : "bg-sage")} aria-hidden />
            {dueCount ?? "Nothing due today"}
          </span>
          <h1 id="hello" className="mt-4 text-4xl leading-[0.95] font-bold tracking-[-0.035em] md:mt-6 md:text-[88px]">
            Hello,
            <br className="hidden md:block" /> Boss*
          </h1>
          <p className="mt-3 max-w-[420px] text-[15px] leading-snug md:mt-4 md:text-lg">
            Your apps for work and life: money and contacts, shared rooms, reminders and settings. All in one place.
          </p>
          <div className="mt-5 flex flex-wrap gap-2.5 md:mt-7">
            <Link
              href="/dashboard"
              className="rg-press inline-flex min-h-12 items-center rounded-full bg-espresso px-6 text-sm font-semibold tracking-wide text-on-espresso hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:min-h-14 md:px-7"
            >
              OPEN TRACKER
            </Link>
            <Link
              href="/rooms"
              className="rg-press inline-flex min-h-12 items-center rounded-full bg-card px-6 text-sm font-semibold tracking-wide hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:min-h-14 md:px-7"
            >
              OPEN ROOMS
            </Link>
          </div>
        </div>
      </section>

      <main id="apps" className="mx-auto mt-7 max-w-6xl">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <h2 className="text-2xl font-bold md:text-[28px]">Your apps</h2>
          <p className="text-sm text-muted-foreground">Switch any time with the grid button</p>
        </div>
        {shown.length === 0 ? (
          <p className="rounded-[28px] bg-card p-8 text-center text-muted-foreground">No app matches “{query}”.</p>
        ) : (
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
            {shown.map((app) => {
              const s = stats[app.id];
              const look = CARD[app.id];
              return (
                <li key={app.id}>
                  <Link
                    href={app.href}
                    className={cn(
                      "group flex h-full min-h-36 flex-col gap-1.5 rounded-[26px] p-4 transition-transform hover:-translate-y-0.5 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none md:min-h-56 md:gap-2 md:rounded-[32px] md:p-5",
                      look.card,
                    )}
                  >
                    <span className="flex items-center justify-between">
                      <span className={cn("grid size-11 place-items-center rounded-full md:size-13", look.icon)}>
                        <app.icon className="size-5 md:size-6" aria-hidden />
                      </span>
                      <span className={cn("hidden size-11 place-items-center rounded-full border-[1.5px] md:grid", look.ring)} aria-hidden>
                        <ArrowUpRight className="size-[18px]" />
                      </span>
                    </span>
                    <span className="mt-auto text-lg font-bold md:text-[26px]">{app.name}</span>
                    <span className="hidden text-[15px] leading-snug md:block">{app.description}</span>
                    {s ? (
                      <span className={cn("mt-0.5 self-start rounded-full px-3 py-1 text-xs font-semibold md:text-[13px]", look.chip)}>{s.pill}</span>
                    ) : (
                      <span className="mt-0.5 h-6 w-28 animate-pulse rounded-full bg-black/10 motion-reduce:animate-none" aria-hidden />
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </div>
  );
}

/** Each app's card colours on the launcher (match the app tiles). */
const CARD: Record<AppId, { card: string; icon: string; ring: string; chip: string }> = {
  tracker: { card: "bg-espresso text-on-espresso", icon: "bg-peri text-ink", ring: "border-white/40", chip: "bg-white/15" },
  rooms: { card: "bg-pink text-ink", icon: "bg-espresso text-on-espresso", ring: "border-black/30", chip: "bg-white/55" },
  reminders: { card: "bg-orange text-ink", icon: "bg-espresso text-on-espresso", ring: "border-black/30", chip: "bg-white/50" },
  settings: { card: "bg-card text-ink", icon: "bg-espresso text-on-espresso", ring: "border-black/20", chip: "bg-chip" },
};

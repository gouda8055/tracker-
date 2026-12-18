"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowRight, Search } from "lucide-react";
import { ThemeToggle } from "@/components/shell/theme-toggle";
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
  accent: "border-terracotta/40 bg-terracotta/10 text-terracotta-ink",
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

  return (
    <div className="min-h-dvh bg-paper p-3 text-ink md:p-5">
      <section
        aria-label="Welcome"
        className="relative flex min-h-[560px] flex-col overflow-hidden rounded-[28px] bg-hero text-hero-text md:h-[700px]"
      >
        <div
          aria-hidden
          className="absolute inset-0 bg-[radial-gradient(110%_80%_at_85%_0%,var(--color-app-rooms)_0%,transparent_55%),radial-gradient(80%_70%_at_0%_100%,var(--color-app-rooms-2)_0%,transparent_60%)] opacity-60"
        />
        <div aria-hidden className="absolute inset-0 bg-linear-to-b from-hero-deep/35 via-transparent via-30% to-hero-deep/85" />

        <div className="relative flex items-start justify-between gap-3 p-4 pt-[max(1rem,env(safe-area-inset-top))] md:p-7">
          <span className="grid size-12 shrink-0 place-items-center rounded-[14px] bg-hero-text font-heading text-lg font-extrabold text-hero-deep" aria-hidden>
            RG
          </span>
          <nav
            aria-label="Launcher"
            className="flex items-center gap-1 rounded-full bg-hero-deep/80 p-1.5 backdrop-blur-md md:absolute md:left-1/2 md:-translate-x-1/2"
          >
            <a href="#apps" className="hidden min-h-11 items-center rounded-full px-5 text-[15px] font-medium hover:bg-hero-text/10 sm:flex">
              Apps
            </a>
            <button
              type="button"
              onClick={() => searchRef.current?.focus()}
              className="flex min-h-11 items-center gap-2 rounded-full px-4 text-[15px] font-medium hover:bg-hero-text/10 md:px-5"
            >
              <Search className="size-4" aria-hidden /> Search
              <kbd className="hidden text-xs opacity-70 md:inline">⌘K</kbd>
            </button>
            <Link href="/account" className="flex min-h-11 items-center gap-2 rounded-full px-4 text-[15px] font-medium hover:bg-hero-text/10 md:px-5">
              <span className="grid size-7 place-items-center rounded-full bg-hero-text text-xs font-bold text-hero-deep" aria-hidden>
                {initials(name)}
              </span>
              Account
            </Link>
            <ThemeToggle className="border-0 bg-hero-text/12 text-hero-text hover:bg-hero-text/20" />
          </nav>
        </div>

        <div className="relative mt-auto flex flex-wrap items-end justify-between gap-6 p-5 md:p-10">
          <h1 className="font-heading text-[clamp(64px,11vw,160px)] leading-[0.86] font-bold tracking-[-0.055em]">
            Hello, Boss<sup className="relative top-[0.1em] ml-1 align-top text-[0.35em]">*</sup>
            <span className="sr-only">. {hello}{name ? `, ${name.split(" ")[0]}` : ""}.</span>
          </h1>
          <div className="flex max-w-[400px] flex-col gap-5 pb-3">
            <p className="text-lg leading-snug md:text-[19px]">
              {hello}. Your apps for work and life: money and contacts, shared rooms, reminders and settings. All in one place.
            </p>
            <Link
              href="/dashboard"
              className="flex items-center gap-3.5 self-start rounded-full bg-hero-text py-1.5 pr-1.5 pl-6 text-[17px] font-semibold text-hero-deep hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hero-text"
            >
              Open Tracker
              <span className="grid size-11 place-items-center rounded-full bg-hero-deep text-hero-text" aria-hidden>
                <ArrowRight className="size-[18px]" />
              </span>
            </Link>
          </div>
        </div>
      </section>

      <main id="apps" className="mx-auto w-full max-w-6xl px-2 pt-12 pb-12 md:px-5 md:pt-14">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-heading text-4xl font-bold tracking-[-0.03em]">Your apps</h2>
            <p className="mt-1 text-[15px] text-muted-foreground">
              {plural(APPS.length, "app")} · switch any time with the grid button
            </p>
          </div>
          <label className="relative w-full md:w-80">
            <span className="sr-only">Search apps</span>
            <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input
              ref={searchRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search apps…"
              className="h-12 w-full rounded-full border border-line bg-card pr-14 pl-10 text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40"
            />
            <kbd className="absolute top-1/2 right-4 hidden -translate-y-1/2 rounded-md border border-line px-1.5 py-0.5 text-xs text-muted-foreground md:block">⌘K</kbd>
          </label>
        </div>

        {shown.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-line bg-card p-8 text-center text-muted-foreground">No app matches “{query}”.</p>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {shown.map((app) => {
              const s = stats[app.id];
              return (
                <li key={app.id}>
                  <Link
                    href={app.href}
                    className="group flex h-full items-center gap-5 rounded-[22px] border border-line bg-card p-5 transition-transform hover:-translate-y-0.5 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none md:gap-6 md:p-6"
                  >
                    <span className="md:hidden">
                      <AppTile id={app.id} />
                    </span>
                    <span className="hidden md:block">
                      <AppTile id={app.id} size="lg" />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                      <span className="font-heading text-xl font-bold tracking-[-0.02em] md:text-[26px]">{app.name}</span>
                      <span className="text-sm text-muted-foreground md:text-[15px]">{app.description}</span>
                      {s ? (
                        <>
                          <span className={cn("mt-1 self-start rounded-full border px-3 py-1 text-[13px] font-semibold", TONE[s.tone])}>{s.pill}</span>
                          <span className="truncate text-sm text-muted-foreground">{s.meta}</span>
                        </>
                      ) : (
                        <span className="mt-1 h-7 w-32 animate-pulse rounded-full bg-muted motion-reduce:animate-none" aria-hidden />
                      )}
                    </span>
                    <ArrowRight className="size-5 shrink-0 text-muted-foreground group-hover:text-ink" aria-hidden />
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

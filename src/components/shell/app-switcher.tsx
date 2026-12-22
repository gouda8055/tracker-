"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, Grip, LayoutGrid } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { APPS, type AppId } from "@/lib/apps";
import { cn } from "@/lib/utils";

/** The coloured square with an app's icon. */
export function AppTile({ id, size = "md" }: { id: AppId; size?: "sm" | "md" | "lg" }) {
  const app = APPS.find((a) => a.id === id)!;
  const Icon = app.icon;
  const box = { sm: "size-9 rounded-full", md: "size-13 rounded-full", lg: "size-24 rounded-full" }[size];
  const icon = { sm: "size-4.5", md: "size-6.5", lg: "size-12" }[size];
  return (
    <span className={cn("grid shrink-0 place-items-center", box, app.tile)}>
      <Icon className={icon} aria-hidden />
    </span>
  );
}

/**
 * The grid button at the top of every app. It opens a panel with all apps,
 * plus "All apps" to go back to the launcher. New apps appear here by themselves.
 */
export function AppSwitcherButton({ current, className }: { current: AppId; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Switch app"
        title="Switch app"
        className={cn(
          "grid size-12 shrink-0 place-items-center rounded-full bg-espresso text-on-espresso hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
          className,
        )}
      >
        <Grip className="size-5" aria-hidden />
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="gap-4 rounded-[28px] p-5 sm:max-w-sm">
          <div>
            <DialogTitle className="text-lg font-bold">Switch app</DialogTitle>
            <DialogDescription>New apps show up here as they are added.</DialogDescription>
          </div>
          <ul className="grid grid-cols-3 gap-2.5">
            {APPS.map((app) => {
              const isCurrent = app.id === current;
              return (
                <li key={app.id}>
                  <Link
                    href={app.href}
                    onClick={() => setOpen(false)}
                    aria-current={isCurrent ? "page" : undefined}
                    className={cn(
                      "flex min-h-28 flex-col items-center gap-2 rounded-3xl border-[1.5px] px-1 pt-3.5 pb-3 text-center focus-visible:outline-2 focus-visible:outline-ring",
                      isCurrent ? "border-peri bg-peri/30" : "border-line bg-card hover:bg-muted",
                    )}
                  >
                    <AppTile id={app.id} />
                    <span className="text-sm font-semibold">{app.name}</span>
                    {isCurrent && <span className="text-[11px] font-semibold text-peri-ink">Open now</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
          <Link
            href="/"
            onClick={() => setOpen(false)}
            className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-primary font-semibold text-primary-foreground hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <LayoutGrid className="size-5" aria-hidden />
            All apps
          </Link>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Small round icon used in the app roller pills. */
function PillIcon({ id, current }: { id: AppId; current: boolean }) {
  const app = APPS.find((a) => a.id === id)!;
  const Icon = app.icon;
  // On the black (current) pill, Tracker's black circle switches to periwinkle so it still shows
  const look = current && id === "tracker" ? "bg-peri text-ink" : app.tile;
  return (
    <span className={cn("grid size-8 shrink-0 place-items-center rounded-full", look)}>
      <Icon className="size-4" aria-hidden />
    </span>
  );
}

/**
 * The app roller: a row of pills at the top of every app (All apps, then each app). It scrolls
 * sideways when there are more apps than fit. The current app is black. New apps in
 * src/lib/apps.ts show up here by themselves.
 */
export function AppRoller({ current, className, onPick }: { current: AppId; className?: string; onPick?: () => void }) {
  const pill =
    "inline-flex min-h-11 shrink-0 snap-start items-center gap-2 rounded-full border py-1 pr-4 pl-1.5 text-[15px] font-medium whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
  return (
    <nav aria-label="Apps" className={cn("min-w-0", className)}>
      <ul className="flex snap-x gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <li>
          <Link href="/" onClick={onPick} className={cn(pill, "border-line bg-card hover:bg-muted")}>
            <span className="grid size-8 place-items-center rounded-full bg-chip">
              <LayoutGrid className="size-4" aria-hidden />
            </span>
            All apps
          </Link>
        </li>
        {APPS.map((app) => {
          const isCurrent = app.id === current;
          return (
            <li key={app.id}>
              <Link
                href={app.href}
                onClick={onPick}
                aria-current={isCurrent ? "true" : undefined}
                className={cn(pill, isCurrent ? "border-espresso bg-espresso text-on-espresso" : "border-line bg-card hover:bg-muted")}
              >
                <PillIcon id={app.id} current={isCurrent} />
                {app.name}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/**
 * Switch apps from the app's own icon: tap the icon at the top of any app and the app roller
 * rolls out from it; tap a pill to switch, or the icon again (or Esc / tap outside) to close.
 * - variant "bar": phone top bar — icon + app name, the roller opens underneath
 * - variant "rail": desktop rail — icon only, the roller opens beside it
 */
export function AppIconSwitch({ current, variant }: { current: AppId; variant: "bar" | "rail" }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const app = APPS.find((a) => a.id === current)!;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onDown = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  const label = open ? "Close app switcher" : `${app.name}: switch app`;
  return (
    <div ref={box} className={variant === "bar" ? "min-w-0 flex-1" : "relative"}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={label}
        title="Switch app"
        className={cn(
          "flex min-h-11 items-center gap-2 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
          variant === "bar" ? "max-w-full pr-2 text-lg font-bold" : "",
        )}
      >
        <span className={cn("relative transition-transform duration-300 motion-reduce:transition-none", open && "rotate-[360deg]")}>
          <AppTile id={current} />
          <span className="absolute -right-0.5 -bottom-0.5 grid size-5 place-items-center rounded-full border-2 border-paper bg-card text-ink" aria-hidden>
            <ChevronDown className={cn("size-3 transition-transform motion-reduce:transition-none", open && "rotate-180")} />
          </span>
        </span>
        {variant === "bar" && <span className="truncate">{app.name}</span>}
      </button>
      {open && (
        <div
          className={cn(
            "animate-in fade-in z-50 motion-reduce:animate-none",
            variant === "bar"
              ? "slide-in-from-top-2 absolute inset-x-0 top-full bg-paper px-4 pt-1 pb-3 shadow-lg shadow-black/5 duration-200"
              : "slide-in-from-left-3 absolute top-0 left-full ml-4 w-max max-w-[min(720px,calc(100vw-160px))] rounded-full bg-card p-1.5 shadow-xl shadow-black/10 duration-200",
          )}
        >
          <AppRoller current={current} onPick={() => setOpen(false)} />
        </div>
      )}
    </div>
  );
}

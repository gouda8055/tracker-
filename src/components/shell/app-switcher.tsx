"use client";

import { useState } from "react";
import Link from "next/link";
import { Grip, LayoutGrid } from "lucide-react";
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

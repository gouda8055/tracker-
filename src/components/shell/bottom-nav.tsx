"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MoreHorizontal, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { QuickAddSheet } from "./quick-add-sheet";
import { isActive, moreNav, primaryNav, type NavItem } from "./nav-items";

/** Mobile-only bar fixed to the bottom of the screen. Hidden on desktop (md and up). */
export function BottomNav() {
  // The current address is only known when the page is opened, so show the bar
  // without a highlighted tab until it is (this lets pages be pre-built).
  return (
    <Suspense fallback={<BottomNavView pathname="" />}>
      <BottomNavWithPath />
    </Suspense>
  );
}

function BottomNavWithPath() {
  return <BottomNavView pathname={usePathname()} />;
}

function BottomNavView({ pathname }: { pathname: string }) {
  const [addOpen, setAddOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const moreIsActive = moreNav.some((item) => isActive(pathname, item.href));

  const [first, second, third, fourth] = primaryNav;

  return (
    <>
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        <ul className="grid grid-cols-6 items-stretch">
          <NavTab item={first} active={isActive(pathname, first.href)} />
          <NavTab item={second} active={isActive(pathname, second.href)} />
          <li className="flex items-center justify-center">
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              aria-label="Add something new"
              className="grid size-12 place-items-center rounded-full bg-primary text-primary-foreground hover:bg-terracotta-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <Plus className="size-6" aria-hidden />
            </button>
          </li>
          <NavTab item={third} active={isActive(pathname, third.href)} />
          <NavTab item={fourth} active={isActive(pathname, fourth.href)} />
          <li>
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              aria-current={moreIsActive ? "page" : undefined}
              className={tabClass(moreIsActive)}
            >
              <MoreHorizontal className="size-5" aria-hidden />
              <span>More</span>
            </button>
          </li>
        </ul>
      </nav>

      <QuickAddSheet open={addOpen} onOpenChange={setAddOpen} side="bottom" />

      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" className="rounded-t-2xl pb-[env(safe-area-inset-bottom)]">
          <SheetHeader>
            <SheetTitle className="text-xl">More</SheetTitle>
          </SheetHeader>
          <ul className="grid gap-2 px-4 pb-4">
            {moreNav.map(({ href, label, icon: Icon }) => (
              <li key={href}>
                <Link
                  href={href}
                  onClick={() => setMoreOpen(false)}
                  aria-current={isActive(pathname, href) ? "page" : undefined}
                  className="flex min-h-12 items-center gap-3 rounded-lg border border-line bg-card px-3 font-medium hover:bg-muted aria-[current=page]:border-terracotta aria-[current=page]:text-terracotta-ink"
                >
                  <Icon className="size-5" aria-hidden />
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </SheetContent>
      </Sheet>
    </>
  );
}

function tabClass(active: boolean) {
  return cn(
    "relative flex min-h-14 w-full flex-col items-center justify-center gap-0.5 text-[11px] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
    // Active tab: darker colour + bold + a bar on top (not colour alone)
    active
      ? "font-semibold text-terracotta-ink before:absolute before:inset-x-3 before:top-0 before:h-0.5 before:rounded-full before:bg-terracotta"
      : "text-muted-foreground hover:text-ink"
  );
}

function NavTab({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = item.icon;
  return (
    <li>
      <Link href={item.href} aria-current={active ? "page" : undefined} className={tabClass(active)}>
        <Icon className="size-5" aria-hidden />
        <span>{item.label}</span>
      </Link>
    </li>
  );
}

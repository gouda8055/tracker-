"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { QuickAddSheet } from "./quick-add-sheet";
import { SearchButton } from "@/features/search/search-dialog";
import { isActive, moreNav, primaryNav, type NavItem } from "./nav-items";

/** Desktop-only left sidebar. Hidden on phones (below md). */
export function Sidebar() {
  // The current address is only known when the page is opened, so show the bar
  // without a highlighted tab until it is (this lets pages be pre-built).
  return (
    <Suspense fallback={<SidebarView pathname="" />}>
      <SidebarWithPath />
    </Suspense>
  );
}

function SidebarWithPath() {
  return <SidebarView pathname={usePathname()} />;
}

function SidebarView({ pathname }: { pathname: string }) {
  const [addOpen, setAddOpen] = useState(false);

  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-6 border-r border-line bg-card px-4 py-6 md:flex">
      <Link href="/" className="flex min-h-11 items-center px-2 font-heading text-2xl font-semibold text-ink">
        Tracker
      </Link>

      <button
        type="button"
        onClick={() => setAddOpen(true)}
        className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 font-medium text-primary-foreground hover:bg-terracotta-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <Plus className="size-5" aria-hidden />
        Add
      </button>

      <SearchButton />

      <nav aria-label="Main" className="flex flex-1 flex-col gap-6">
        <NavList items={primaryNav} pathname={pathname} />
        <div>
          <p className="px-3 pb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
            More
          </p>
          <NavList items={moreNav} pathname={pathname} />
        </div>
      </nav>

      <QuickAddSheet open={addOpen} onOpenChange={setAddOpen} side="right" />
    </aside>
  );
}

function NavList({ items, pathname }: { items: NavItem[]; pathname: string }) {
  return (
    <ul className="flex flex-col gap-1">
      {items.map(({ href, label, icon: Icon }) => {
        const active = isActive(pathname, href);
        return (
          <li key={href}>
            <Link
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-11 items-center gap-3 rounded-lg border-l-4 px-3 focus-visible:outline-2 focus-visible:outline-ring",
                active
                  ? "border-terracotta bg-muted font-semibold text-terracotta-ink"
                  : "border-transparent text-ink hover:bg-muted"
              )}
            >
              <Icon className="size-5" aria-hidden />
              {label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

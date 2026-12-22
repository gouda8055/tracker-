"use client";

import { useState, type ReactNode } from "react";
import { Plus } from "lucide-react";
import { SearchButton, SearchDialog } from "@/features/search/search-dialog";
import { AppShell, type ShellConfig } from "./app-shell";
import { QuickAddSheet } from "./quick-add-sheet";
import { moreNav, primaryNav } from "./nav-items";

/** Tracker's frame: its own menu, quick-add "+" and search. */
export function TrackerShell({ children }: { children: ReactNode }) {
  const [addOpen, setAddOpen] = useState(false);
  const [addSide, setAddSide] = useState<"bottom" | "right">("bottom");
  const open = (side: "bottom" | "right") => {
    setAddSide(side);
    setAddOpen(true);
  };

  const config: ShellConfig = {
    app: "tracker",
    groups: [{ items: primaryNav }, { label: "More", items: moreNav }],
    // Phone bottom bar: Dashboard, Money, +, Events, More (5 things). Contacts sits in More.
    tabs: primaryNav.filter((i) => i.href !== "/contacts"),
    more: [...primaryNav.filter((i) => i.href === "/contacts"), ...moreNav],
    sidebarExtra: (
      <>
        <button
          type="button"
          onClick={() => open("right")}
          aria-label="Add something new"
          title="Add"
          className="grid size-12 place-items-center rounded-full bg-primary text-primary-foreground hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <Plus className="size-6" aria-hidden />
        </button>
        <SearchButton compact className="size-12 rounded-2xl" />
      </>
    ),
    center: (
      <button
        type="button"
        onClick={() => open("bottom")}
        aria-label="Add something new"
        className="grid size-12 place-items-center rounded-full bg-primary text-primary-foreground hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <Plus className="size-6" aria-hidden />
      </button>
    ),
    headerRight: <SearchButton compact />,
  };

  return (
    <>
      <AppShell config={config}>{children}</AppShell>
      <QuickAddSheet open={addOpen} onOpenChange={setAddOpen} side={addSide} />
      <SearchDialog />
    </>
  );
}

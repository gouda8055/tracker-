"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { BellRing, Plus } from "lucide-react";
import { AppShell, type ShellConfig, type ShellItem } from "@/components/shell/app-shell";
import { SECTIONS } from "./sections";

const overview: ShellItem = { href: "/reminders", label: "Overview", icon: BellRing, exact: true };
const section = (id: string, label?: string): ShellItem => {
  const s = SECTIONS.find((x) => x.id === id)!;
  return { href: s.href, label: label ?? s.label, icon: s.icon };
};

/** The Reminders app's frame: Overview plus one item per section. */
export function RemindersShell({ children }: { children: ReactNode }) {
  const config: ShellConfig = {
    app: "reminders",
    groups: [{ items: [overview] }, { label: "Sections", items: SECTIONS.map((s) => section(s.id)) }],
    tabs: [overview, section("rent"), section("bills"), section("emis", "EMIs")],
    more: [section("follow-ups"), section("renewals"), section("tax")],
    sidebarExtra: (
      <Link
        href="/reminders/new"
        className="flex min-h-11 items-center justify-center gap-2 rounded-full bg-primary px-4 font-semibold text-primary-foreground hover:bg-terracotta-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <Plus className="size-5" aria-hidden />
        Add reminder
      </Link>
    ),
    center: (
      <Link
        href="/reminders/new"
        aria-label="Add reminder"
        className="grid size-12 place-items-center rounded-full bg-primary text-primary-foreground hover:bg-terracotta-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <Plus className="size-6" aria-hidden />
      </Link>
    ),
  };
  return <AppShell config={config}>{children}</AppShell>;
}

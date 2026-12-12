"use client";

import Link from "next/link";
import { BellRing } from "lucide-react";
import { cn } from "@/lib/utils";
import { SECTIONS, type SectionId } from "./sections";

/** The row of sub-section links shown at the top of every Reminders page. */
export function RemindersNav({ current }: { current: SectionId | "overview" }) {
  const items = [{ id: "overview" as const, label: "Overview", href: "/reminders", icon: BellRing }, ...SECTIONS];
  return (
    <nav aria-label="Reminders" className="-mx-4 mb-6 overflow-x-auto px-4 md:mx-0 md:px-0">
      <ul className="inline-flex gap-1 rounded-lg bg-muted p-1">
        {items.map(({ id, label, href, icon: Icon }) => (
          <li key={id}>
            <Link
              href={href}
              aria-current={current === id ? "page" : undefined}
              className={cn(
                "flex min-h-11 items-center gap-2 rounded-md px-3 text-sm font-medium whitespace-nowrap focus-visible:outline-2 focus-visible:outline-ring",
                current === id ? "bg-card font-semibold text-terracotta-ink" : "text-muted-foreground hover:text-ink",
              )}
            >
              <Icon className="size-4" aria-hidden />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

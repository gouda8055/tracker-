"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { quickAddItems } from "./nav-items";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  side?: "bottom" | "right";
};

/** The "+" menu: quick ways to add something new. */
export function QuickAddSheet({ open, onOpenChange, side = "bottom" }: Props) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={side}
        className={side === "bottom" ? "rounded-t-2xl pb-[env(safe-area-inset-bottom)]" : ""}
      >
        <SheetHeader>
          <SheetTitle className="text-xl">Add something</SheetTitle>
          <SheetDescription>Pick what you want to record.</SheetDescription>
        </SheetHeader>
        <ul className="grid gap-2 px-4 pb-4 sm:grid-cols-2 md:grid-cols-1">
          {quickAddItems.map(({ href, label, hint, icon: Icon }) => (
            <li key={href}>
              <Link
                href={href}
                onClick={() => onOpenChange(false)}
                className="flex min-h-14 items-center gap-3 rounded-lg border border-line bg-card px-3 py-2 hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-md bg-muted text-terracotta-ink">
                  <Icon className="size-5" aria-hidden />
                </span>
                <span className="flex-1">
                  <span className="block font-medium">{label}</span>
                  <span className="block text-sm text-muted-foreground">{hint}</span>
                </span>
                <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </SheetContent>
    </Sheet>
  );
}

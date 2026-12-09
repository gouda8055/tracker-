"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  Contact,
  FolderKanban,
  HandCoins,
  Loader2,
  ReceiptIndianRupee,
  Search,
  Tag,
  type LucideIcon,
} from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/lib/supabase/client";
import { formatDate, formatINR } from "@/lib/format";
import { cn } from "@/lib/utils";

type Result = {
  entity_type: "project" | "expense" | "income" | "event" | "contact" | "tag";
  id: string;
  title: string;
  subtitle: string | null;
  amount_inr: number | null;
  date: string | null;
};

const KIND: Record<Result["entity_type"], { label: string; icon: LucideIcon; href: (id: string) => string }> = {
  project: { label: "Project", icon: FolderKanban, href: (id) => `/projects/${id}` },
  expense: { label: "Expense", icon: ReceiptIndianRupee, href: (id) => `/money/expenses/${id}` },
  income: { label: "Income", icon: HandCoins, href: (id) => `/money/income/${id}` },
  event: { label: "Event", icon: CalendarDays, href: (id) => `/events/${id}` },
  contact: { label: "Contact", icon: Contact, href: (id) => `/contacts/${id}` },
  tag: { label: "Tag", icon: Tag, href: (id) => `/tags?tag=${id}` },
};

export const OPEN_SEARCH_EVENT = "tracker:open-search";

/** Search everything. Opens with Ctrl+K / ⌘K, or the search buttons. */
export function SearchDialog() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [busy, setBusy] = useState(false);
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);
  const shown = query.trim() ? results : [];

  // Keyboard shortcut + "open" requests from buttons
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(true);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_SEARCH_EVENT, onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_SEARCH_EVENT, onOpen);
    };
  }, []);

  // Search as you type (after a short pause)
  useEffect(() => {
    const q = query.trim();
    if (!q) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const { data } = await supabase().rpc("search_all", { p_query: q });
      if (!cancelled) {
        setResults((data ?? []) as Result[]);
        setActive(0);
        setBusy(false);
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  function go(r: Result) {
    setOpen(false);
    setQuery("");
    router.push(KIND[r.entity_type].href(r.id));
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (!shown.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, shown.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      go(shown[active]);
    }
  }

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="top-4 max-h-[85dvh] translate-y-0 gap-0 p-0 sm:top-[10vh] sm:max-w-xl" showCloseButton={false}>
        <DialogTitle className="sr-only">Search</DialogTitle>
        <div className="flex items-center gap-2 border-b border-line px-4">
          <Search className="size-5 text-muted-foreground" aria-hidden />
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setBusy(e.target.value.trim().length > 0);
            }}
            onKeyDown={onKeyDown}
            placeholder="Search projects, expenses, events, people, notes, tags…"
            aria-label="Search"
            role="combobox"
            aria-expanded={shown.length > 0}
            aria-controls="search-results"
            aria-activedescendant={shown.length ? `search-result-${active}` : undefined}
            className="h-14 flex-1 bg-transparent text-base outline-none"
          />
          {busy && <Loader2 className="size-4 animate-spin text-muted-foreground" aria-label="Searching" />}
          <kbd className="hidden rounded border border-line px-1.5 text-xs text-muted-foreground sm:block">Esc</kbd>
        </div>
        <ul id="search-results" role="listbox" ref={listRef} className="max-h-[60dvh] overflow-y-auto p-2">
          {query.trim() && !busy && shown.length === 0 && (
            <li className="p-4 text-center text-muted-foreground">No matches for “{query.trim()}”.</li>
          )}
          {!query.trim() && (
            <li className="p-4 text-center text-sm text-muted-foreground">
              Type a name, company, vendor, place, transaction ID or tag. Tip: press Ctrl+K (⌘K on Mac) anywhere.
            </li>
          )}
          {shown.map((r, i) => {
            const kind = KIND[r.entity_type];
            const Icon = kind.icon;
            return (
              <li
                key={`${r.entity_type}-${r.id}`}
                id={`search-result-${i}`}
                data-index={i}
                role="option"
                aria-selected={i === active}
              >
                <button
                  type="button"
                  onClick={() => go(r)}
                  onMouseEnter={() => setActive(i)}
                  className={cn("flex min-h-12 w-full items-center gap-3 rounded-md px-3 py-2 text-left", i === active && "bg-muted")}
                >
                  <Icon className="size-5 shrink-0 text-terracotta-ink" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{r.title}</span>
                    <span className="block truncate text-sm text-muted-foreground">
                      {[kind.label, r.subtitle, r.date && formatDate(r.date)].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                  {r.amount_inr !== null && <span className="tabular text-sm">{formatINR(r.amount_inr)}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      </DialogContent>
    </Dialog>
  );
}

/** A button that opens search (used in the header and sidebar). */
export function SearchButton({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(OPEN_SEARCH_EVENT))}
      aria-label="Search"
      className={cn(
        "flex min-h-11 items-center gap-2 rounded-lg border border-line bg-card px-3 text-muted-foreground hover:text-ink focus-visible:outline-2 focus-visible:outline-ring",
        compact && "size-11 justify-center border-transparent bg-transparent px-0",
        className,
      )}
    >
      <Search className="size-5" aria-hidden />
      {!compact && (
        <>
          <span className="flex-1 text-left text-sm">Search</span>
          <kbd className="rounded border border-line px-1.5 text-xs">Ctrl K</kbd>
        </>
      )}
    </button>
  );
}

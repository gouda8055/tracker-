// Little display pieces used on many pages.

import type { ReactNode } from "react";
import {
  CircleCheck,
  CircleAlert,
  OctagonAlert,
  CircleDashed,
  Loader2,
  type LucideIcon,
} from "lucide-react";
import { formatINR } from "@/lib/format";
import { cn } from "@/lib/utils";

/** A rupee amount, with digits lined up. */
export function Money({ value, className }: { value: number | string | null | undefined; className?: string }) {
  return <span className={cn("tabular whitespace-nowrap", className)}>{formatINR(value)}</span>;
}

export type Tone = "ok" | "warn" | "bad" | "neutral" | "accent";

const TONE_CLASS: Record<Tone, string> = {
  ok: "border-sage/40 bg-sage/10 text-sage-ink",
  warn: "border-amber/50 bg-amber/10 text-amber-ink",
  bad: "border-brick/40 bg-brick/10 text-brick",
  neutral: "border-line bg-muted text-muted-foreground",
  accent: "border-terracotta/40 bg-terracotta/10 text-terracotta-ink",
};

const TONE_ICON: Record<Tone, LucideIcon> = {
  ok: CircleCheck,
  warn: CircleAlert,
  bad: OctagonAlert,
  neutral: CircleDashed,
  accent: CircleDashed,
};

/** Small label with an icon AND a word, so colour is never the only signal. */
export function Pill({ tone = "neutral", icon, children }: { tone?: Tone; icon?: LucideIcon; children: ReactNode }) {
  const Icon = icon ?? TONE_ICON[tone];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap",
        TONE_CLASS[tone],
      )}
    >
      <Icon className="size-3.5" aria-hidden />
      {children}
    </span>
  );
}

/** White card with a thin border. */
export function Card({
  children,
  className,
  title,
  action,
}: {
  children: ReactNode;
  className?: string;
  title?: string;
  action?: ReactNode;
}) {
  return (
    <section className={cn("rounded-lg border border-line bg-card p-4 md:p-5", className)}>
      {(title || action) && (
        <div className="mb-3 flex items-center justify-between gap-2">
          {title && <h2 className="text-lg font-semibold">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Loading({ label = "Loading…" }: { label?: string }) {
  return (
    <p role="status" className="flex items-center gap-2 py-10 text-muted-foreground">
      <Loader2 className="size-5 animate-spin" aria-hidden />
      {label}
    </p>
  );
}

export function ErrorBox({ message }: { message: string }) {
  return (
    <p role="alert" className="flex gap-2 rounded-lg border border-brick/40 bg-brick/5 p-4 text-brick">
      <OctagonAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
      {message}
    </p>
  );
}

/** "Sample" badge shown on made-up demo records. */
export function SampleBadge({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <span className="rounded border border-line bg-muted px-1.5 py-0.5 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
      Sample
    </span>
  );
}

/** Label + value pair used on detail pages. */
export function Detail({ label, children }: { label: string; children: ReactNode }) {
  if (children === null || children === undefined || children === "") return null;
  return (
    <div>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 break-words">{children}</dd>
    </div>
  );
}

"use client";

// Small form building blocks. Every field has a visible label and shows its
// error message under it (read out by screen readers too).

import { useId, type ReactNode } from "react";
import type { FieldErrors } from "react-hook-form";
import { toast } from "sonner";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export function Field({
  label,
  error,
  hint,
  children,
  className,
}: {
  label: string;
  error?: string;
  hint?: string;
  /** Receives the id to put on the input, so the label is connected to it. */
  children: (props: { id: string; "aria-invalid"?: boolean; "aria-describedby"?: string }) => ReactNode;
  className?: string;
}) {
  const id = useId();
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className={cn("grid gap-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>
      {children({ id, "aria-invalid": error ? true : undefined, "aria-describedby": describedBy })}
      {hint && !error && (
        <p id={`${id}-hint`} className="text-sm text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-sm font-medium text-brick">
          {error}
        </p>
      )}
    </div>
  );
}

/** Native dropdown — works well on phones and with keyboards. */
export const selectClass =
  "h-11 w-full rounded-lg border border-input bg-card px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive";

export function Options({
  items,
  empty,
}: {
  items: readonly (string | { value: string; label: string })[];
  empty?: string;
}) {
  return (
    <>
      {empty !== undefined && <option value="">{empty}</option>}
      {items.map((item) =>
        typeof item === "string" ? (
          <option key={item} value={item}>
            {item}
          </option>
        ) : (
          <option key={item.value} value={item.value}>
            {item.label}
          </option>
        ),
      )}
    </>
  );
}

/** Two or three fields side by side on wide screens, stacked on phones. */
export function FieldRow({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 sm:grid-cols-2">{children}</div>;
}

/** Zod helpers for text inputs (forms keep everything as text until saving). */
export const MONEY_RE = /^\d{1,10}(\.\d{1,2})?$/;
export function toNumberOrNull(value: string | undefined | null): number | null {
  if (value === undefined || value === null || value.trim() === "") return null;
  const n = Number(value.replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
}

/**
 * Called when a form can't be sent because a field is wrong. Shows the first problem as a
 * message, so pressing Save never silently does nothing (the field may be scrolled away
 * or inside a closed section).
 */
export function showFormProblem(errors: FieldErrors) {
  const first = Object.values(errors).find((e) => e?.message);
  toast.error(first?.message ? `Please check: ${String(first.message)}` : "Please check the form and try again.");
}

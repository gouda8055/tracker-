import { budgetState } from "@/lib/budget";
import { formatINR } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Pill } from "./bits";

const BAR: Record<string, string> = {
  ok: "bg-sage",
  warn: "bg-amber",
  bad: "bg-brick",
  neutral: "bg-line",
};

/** Bar showing spent vs budget, with an icon + words (not just colour). */
export function BudgetBar({
  spent,
  budget,
  warnPct = 80,
  compact = false,
}: {
  spent: number;
  budget: number | null;
  warnPct?: number;
  compact?: boolean;
}) {
  const state = budgetState(spent, budget, warnPct);
  const width = state.pct === null ? 0 : Math.min(state.pct, 100);
  const text =
    state.pct === null
      ? `${formatINR(spent)} spent · no budget set`
      : `${formatINR(spent)} of ${formatINR(budget)} spent (${state.pct}%)`;

  return (
    <div className="grid gap-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="tabular text-muted-foreground">{text}</span>
        {!compact && <Pill tone={state.tone}>{state.label}</Pill>}
        {compact && state.pct !== null && state.tone !== "ok" && <Pill tone={state.tone}>{state.label}</Pill>}
      </div>
      <div
        className="h-2.5 overflow-hidden rounded-full bg-muted"
        role="img"
        aria-label={`${state.label}: ${text}`}
      >
        <div className={cn("h-full rounded-full", BAR[state.tone])} style={{ width: `${width}%` }} />
      </div>
    </div>
  );
}

import type { Tone } from "@/components/bits";

/**
 * How much of a budget is used, and what colour/word to show.
 *  below warn % (default 80) → green "On track"
 *  warn % to 99%             → amber "Near budget"
 *  100% or more              → red   "Over budget"
 */
export function budgetState(spent: number, budget: number | null | undefined, warnPct = 80) {
  if (!budget || budget <= 0) {
    return { pct: null as number | null, tone: "neutral" as Tone, label: "No budget set" };
  }
  const pct = Math.round((spent / budget) * 100);
  if (pct >= 100) return { pct, tone: "bad" as Tone, label: "Over budget" };
  if (pct >= warnPct) return { pct, tone: "warn" as Tone, label: "Near budget" };
  return { pct, tone: "ok" as Tone, label: "On track" };
}

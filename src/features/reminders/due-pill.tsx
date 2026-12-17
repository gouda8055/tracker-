import { AlarmClock, CalendarCheck, CalendarClock, CircleCheck } from "lucide-react";
import { Pill } from "@/components/bits";
import { formatDate, todayISO } from "@/lib/format";
import { daysUntil, dueState } from "./logic";

/** "Overdue by 3 days" / "Due today" / "Due in 2 days" / "Due 10 Jan 2027", with an icon. */
export function DuePill({ due, soonDays, paidOn, doneWord = "Paid" }: { due: string; soonDays: number; paidOn?: string | null; doneWord?: string }) {
  if (paidOn) {
    return (
      <Pill tone="ok" icon={CircleCheck}>
        {doneWord} {formatDate(paidOn)}
      </Pill>
    );
  }
  const today = todayISO();
  const state = dueState(due, today, soonDays);
  const days = daysUntil(due, today);
  if (state === "overdue") {
    return (
      <Pill tone="bad" icon={AlarmClock}>
        Overdue by {-days} {-days === 1 ? "day" : "days"}
      </Pill>
    );
  }
  if (state === "today") {
    return (
      <Pill tone="warn" icon={CalendarClock}>
        Due today
      </Pill>
    );
  }
  if (state === "soon") {
    return (
      <Pill tone="warn" icon={CalendarClock}>
        Due in {days} {days === 1 ? "day" : "days"}
      </Pill>
    );
  }
  return (
    <Pill tone="neutral" icon={CalendarCheck}>
      Due {formatDate(due)}
    </Pill>
  );
}

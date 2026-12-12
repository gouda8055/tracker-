import {
  CalendarClock,
  Contact,
  FileText,
  Home,
  Landmark,
  ReceiptIndianRupee,
  RefreshCcw,
  type LucideIcon,
} from "lucide-react";
import type { ReminderKind } from "@/lib/types";

export type SectionId = "rent" | "bills" | "emis" | "follow-ups" | "renewals" | "tax";

/**
 * The parts of the Reminders section, in the order they are shown.
 * To add a new part later: add it here, add its page under src/app/(app)/reminders/,
 * and (if it uses the reminders table) add its kind in a migration.
 */
export const SECTIONS: {
  id: SectionId;
  label: string;
  href: string;
  icon: LucideIcon;
  description: string;
  /** For parts kept in the reminders table */
  kind?: ReminderKind;
}[] = [
  { id: "rent", label: "Rent", href: "/reminders/rent", icon: Home, description: "Rent from your tenants, month by month." },
  { id: "bills", label: "Bills", href: "/reminders/bills", icon: ReceiptIndianRupee, description: "Electricity, internet, phone and app plans.", kind: "bill" },
  { id: "emis", label: "EMIs & loans", href: "/reminders/emis", icon: Landmark, description: "Monthly instalments and what is left to pay.", kind: "emi" },
  { id: "follow-ups", label: "Follow-ups", href: "/reminders/follow-ups", icon: Contact, description: "People to get back to." },
  { id: "renewals", label: "Renewals", href: "/reminders/renewals", icon: RefreshCcw, description: "Insurance, vehicle papers, domains and hosting.", kind: "renewal" },
  { id: "tax", label: "Tax dates", href: "/reminders/tax", icon: FileText, description: "GST, TDS and income tax deadlines.", kind: "tax" },
];

export const SECTION_FOR_KIND: Partial<Record<ReminderKind, (typeof SECTIONS)[number]>> = Object.fromEntries(
  SECTIONS.filter((s) => s.kind).map((s) => [s.kind, s]),
);

/** Words and choices that differ per kind of reminder. */
export const KIND_TEXT: Record<
  ReminderKind,
  { one: string; add: string; done: string; doneShort: string; subtypes: string[]; defaultRepeat: "none" | "monthly" | "yearly"; expenseByDefault: boolean }
> = {
  bill: {
    one: "bill",
    add: "Add bill",
    done: "Mark paid",
    doneShort: "Paid",
    subtypes: ["Electricity", "Water", "Gas", "Internet", "Mobile", "DTH / TV", "Software / app plan", "Other subscription", "Other"],
    defaultRepeat: "monthly",
    expenseByDefault: true,
  },
  emi: {
    one: "EMI",
    add: "Add EMI or loan",
    done: "Mark paid",
    doneShort: "Paid",
    subtypes: ["Home loan", "Car loan", "Two-wheeler loan", "Personal loan", "Business loan", "Education loan", "Gold loan", "Credit card EMI", "Other"],
    defaultRepeat: "monthly",
    expenseByDefault: true,
  },
  renewal: {
    one: "renewal",
    add: "Add renewal",
    done: "Mark renewed",
    doneShort: "Renewed",
    subtypes: ["Health insurance", "Life insurance", "Vehicle insurance", "Vehicle PUC", "Vehicle registration / FC", "Driving licence", "Domain", "Hosting", "Trade licence", "Other"],
    defaultRepeat: "yearly",
    expenseByDefault: true,
  },
  tax: {
    one: "tax date",
    add: "Add tax date",
    done: "Mark filed",
    doneShort: "Filed",
    subtypes: ["GST", "TDS", "Income tax", "Advance tax", "Professional tax", "Other"],
    defaultRepeat: "none",
    expenseByDefault: false,
  },
  custom: {
    one: "reminder",
    add: "Add reminder",
    done: "Mark done",
    doneShort: "Done",
    subtypes: [],
    defaultRepeat: "none",
    expenseByDefault: false,
  },
};

export const ATTENTION_ICON = CalendarClock;

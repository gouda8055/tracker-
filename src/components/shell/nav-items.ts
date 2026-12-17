import {
  LayoutDashboard,
  IndianRupee,
  CalendarDays,
  Contact,
  FolderKanban,
  Tags,
  Settings,
  ScanLine,
  Smartphone,
  ReceiptIndianRupee,
  HandCoins,
  CalendarPlus,
  UserPlus,
  type LucideIcon,
} from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon };

/** Tracker: shown in the phone bottom bar (the "+" button sits in the middle). */
export const primaryNav: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/money", label: "Money", icon: IndianRupee },
  { href: "/events", label: "Events", icon: CalendarDays },
  { href: "/contacts", label: "Contacts", icon: Contact },
];

/** Tracker: shown under "More" on phones, and in the sidebar on desktop. */
export const moreNav: NavItem[] = [
  { href: "/projects", label: "Projects", icon: FolderKanban },
  { href: "/tags", label: "Tags", icon: Tags },
  { href: "/settings", label: "Tracker settings", icon: Settings },
];

/** Choices in Tracker's "+" quick-add sheet. */
export const quickAddItems: (NavItem & { hint: string })[] = [
  { href: "/contacts/scan", label: "Scan business card", icon: ScanLine, hint: "Read a card with your camera" },
  { href: "/money/scan", label: "Scan payment screenshot", icon: Smartphone, hint: "PhonePe, GPay, Paytm, bank SMS" },
  { href: "/money/expenses/new", label: "Add expense", icon: ReceiptIndianRupee, hint: "Money you spent" },
  { href: "/money/income/new", label: "Add income", icon: HandCoins, hint: "Money you received" },
  { href: "/events/new", label: "Add event", icon: CalendarPlus, hint: "Something you will attend" },
  { href: "/contacts/new", label: "Add contact", icon: UserPlus, hint: "Type in a person's details" },
];

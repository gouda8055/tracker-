import { BellRing, ChartNoAxesCombined, MessagesSquare, Settings2, type LucideIcon } from "lucide-react";

/**
 * Every app in the suite. The launcher (/) and the app switcher are built from
 * this list, so a new app only needs an entry here plus its own pages + layout.
 */
export type AppId = "tracker" | "rooms" | "reminders" | "settings";

export type SuiteApp = {
  id: AppId;
  name: string;
  description: string;
  /** Where the app opens */
  href: string;
  /** Address prefixes that belong to this app (used to tell which app is open) */
  paths: string[];
  icon: LucideIcon;
  /** Tailwind classes for the coloured app tile */
  tile: string;
};

export const APPS: SuiteApp[] = [
  {
    id: "tracker",
    name: "Tracker",
    description: "Budgets, spending, contacts, events & projects",
    href: "/dashboard",
    paths: ["/dashboard", "/money", "/events", "/contacts", "/projects", "/tags", "/settings"],
    icon: ChartNoAxesCombined,
    tile: "bg-linear-to-br from-app-tracker to-app-tracker-2",
  },
  {
    id: "rooms",
    name: "Rooms",
    description: "File sharing, team chat & cross-device transfer",
    href: "/rooms",
    paths: ["/rooms"],
    icon: MessagesSquare,
    tile: "bg-linear-to-br from-app-rooms to-app-rooms-2",
  },
  {
    id: "reminders",
    name: "Reminders",
    description: "Rent, bills, EMIs, follow-ups, renewals & tax dates",
    href: "/reminders",
    paths: ["/reminders"],
    icon: BellRing,
    tile: "bg-linear-to-br from-app-reminders to-app-reminders-2",
  },
  {
    id: "settings",
    name: "Settings",
    description: "Your profile, sign-in and apps",
    href: "/account",
    paths: ["/account"],
    icon: Settings2,
    tile: "bg-linear-to-br from-app-settings to-app-settings-2",
  },
];

export const appById = (id: AppId) => APPS.find((a) => a.id === id)!;

/** Which app does this address belong to? */
export function appForPath(pathname: string): SuiteApp | undefined {
  return APPS.find((a) => a.paths.some((p) => pathname === p || pathname.startsWith(p + "/")));
}

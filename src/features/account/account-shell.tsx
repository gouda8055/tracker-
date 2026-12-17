"use client";

import type { ReactNode } from "react";
import { LayoutGrid, ShieldCheck, UserRound } from "lucide-react";
import { AppShell, type ShellConfig } from "@/components/shell/app-shell";

/** The Settings app's frame: settings for your whole account, across all apps. */
export function AccountShell({ children }: { children: ReactNode }) {
  const items = [
    { href: "/account", label: "Profile", icon: UserRound, exact: true },
    { href: "/account/security", label: "Sign-in & security", icon: ShieldCheck },
    { href: "/account/apps", label: "Apps", icon: LayoutGrid },
  ];
  const config: ShellConfig = {
    app: "settings",
    groups: [{ items }],
    tabs: [items[0], { ...items[1], label: "Security" }, items[2]],
  };
  return <AppShell config={config}>{children}</AppShell>;
}

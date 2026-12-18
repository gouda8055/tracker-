"use client";

import { useEffect, useState, type ReactNode } from "react";
import { LayoutGrid, ShieldCheck, UserCheck, UserRound } from "lucide-react";
import { AppShell, type ShellConfig } from "@/components/shell/app-shell";
import { supabase } from "@/lib/supabase/client";

/** Fired after you approve or decline a request, so the menu count updates. */
export const ACCESS_REQUESTS_CHANGED = "rg:access-requests-changed";

/** For admins: how many access requests are waiting. null = not an admin. */
async function pendingRequests(): Promise<number | null> {
  const db = supabase();
  const { data: isAdmin } = await db.rpc("app_is_admin");
  if (!isAdmin) return null;
  const { count } = await db
    .from("app_access")
    .select("user_id", { count: "exact", head: true })
    .eq("status", "pending");
  return count ?? 0;
}

/** The Settings app's frame: settings for your whole account, across all apps. */
export function AccountShell({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    const refresh = () => pendingRequests().then((n) => alive && setPending(n)).catch(() => {});
    refresh();
    window.addEventListener(ACCESS_REQUESTS_CHANGED, refresh);
    return () => {
      alive = false;
      window.removeEventListener(ACCESS_REQUESTS_CHANGED, refresh);
    };
  }, []);

  const items = [
    { href: "/account", label: "Profile", icon: UserRound, exact: true },
    { href: "/account/security", label: "Sign-in & security", icon: ShieldCheck },
    { href: "/account/apps", label: "Apps", icon: LayoutGrid },
  ];
  // Only admins see Access requests
  const admin =
    pending === null
      ? []
      : [{ href: "/account/access", label: "Access requests", icon: UserCheck, badge: pending }];
  const config: ShellConfig = {
    app: "settings",
    groups: [{ items: [...items, ...admin] }],
    tabs: [
      items[0],
      { ...items[1], label: "Security" },
      items[2],
      ...admin.map((a) => ({ ...a, label: "Access" })),
    ],
  };
  return <AppShell config={config}>{children}</AppShell>;
}

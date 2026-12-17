"use client";

import { useEffect, useState, type ReactNode } from "react";
import { FileText, Mail, MessagesSquare, Settings } from "lucide-react";
import { AppShell, type ShellConfig } from "@/components/shell/app-shell";
import { supabase } from "@/lib/supabase/client";
import { ROOMS_INVITES_CHANGED } from "./settings";

/** How many invites are waiting for the signed-in person. */
async function countPendingInvites(): Promise<number> {
  const db = supabase();
  const { data } = await db.auth.getUser();
  const email = data.user?.email?.toLowerCase();
  if (!email) return 0;
  const { count } = await db
    .from("rm_invites")
    .select("id", { count: "exact", head: true })
    .eq("email", email)
    .eq("status", "pending");
  return count ?? 0;
}

/** The Rooms app's frame: its own menu (My rooms, Shared files, Invites, Rooms settings). */
export function RoomsShell({ children }: { children: ReactNode }) {
  const [invites, setInvites] = useState(0);

  useEffect(() => {
    let alive = true;
    const refresh = () => countPendingInvites().then((n) => alive && setInvites(n)).catch(() => {});
    refresh();
    window.addEventListener(ROOMS_INVITES_CHANGED, refresh);
    return () => {
      alive = false;
      window.removeEventListener(ROOMS_INVITES_CHANGED, refresh);
    };
  }, []);

  const items = [
    { href: "/rooms", label: "My rooms", icon: MessagesSquare, exact: true },
    { href: "/rooms/files", label: "Shared files", icon: FileText },
    { href: "/rooms/invites", label: "Invites", icon: Mail, badge: invites },
    { href: "/rooms/settings", label: "Rooms settings", icon: Settings },
  ];
  const config: ShellConfig = {
    app: "rooms",
    groups: [{ items }],
    tabs: [items[0], { ...items[1], label: "Files" }, items[2], { ...items[3], label: "Settings" }],
  };
  return <AppShell config={config}>{children}</AppShell>;
}

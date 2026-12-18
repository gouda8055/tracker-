"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase/client";

/** First name (or the part before @) of the signed-in person. */
export function displayName(user: { email?: string | null; user_metadata?: Record<string, unknown> } | null) {
  const full = String(user?.user_metadata?.full_name ?? user?.user_metadata?.name ?? "").trim();
  if (full) return full;
  return user?.email ? user.email.split("@")[0] : "";
}

export function initials(name: string) {
  const parts = name.split(/[\s._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "?";
}

function useDisplayName() {
  const [name, setName] = useState("");
  useEffect(() => {
    let alive = true;
    supabase()
      .auth.getUser()
      .then(({ data }) => alive && setName(displayName(data.user)));
    return () => {
      alive = false;
    };
  }, []);
  return name;
}

/** Your initials at the bottom of the icon rail; opens the Settings app. */
export function RailAvatar() {
  const name = useDisplayName();
  return (
    <Link
      href="/account"
      aria-label={name ? `${name}: your account` : "Your account"}
      title={name || "Your account"}
      className="grid size-11 shrink-0 place-items-center rounded-full bg-espresso text-sm font-bold text-on-espresso focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      {initials(name)}
    </Link>
  );
}

/** Signed-in person card (name + initials); opens the Settings app. */
export function UserCard() {
  const name = useDisplayName();
  return (
    <Link
      href="/account"
      className="flex min-h-12 items-center gap-2.5 rounded-xl bg-espresso/6 px-3 py-2 hover:bg-espresso/10 focus-visible:outline-2 focus-visible:outline-ring"
    >
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-espresso text-xs font-bold text-on-espresso" aria-hidden>
        {initials(name)}
      </span>
      <span className="min-w-0 flex-1 truncate text-sm font-medium">{name || "Your account"}</span>
    </Link>
  );
}

"use client";

import { useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

const REDUCE = "(prefers-reduced-motion: reduce)";
function subscribe(cb: () => void) {
  const m = window.matchMedia(REDUCE);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
}

/**
 * The looping brain video behind the sign-in panel and the launcher hero.
 * Silent, plays inline on phones, shows a still frame while it loads.
 * People who turn on "reduce motion" see the still frame only.
 */
export function HeroVideo({ className }: { className?: string }) {
  const still = useSyncExternalStore(subscribe, () => window.matchMedia(REDUCE).matches, () => false);
  const cls = cn("absolute inset-0 size-full object-cover", className);
  if (still) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src="/media/hero-poster.jpg" alt="" aria-hidden className={cls} />;
  }
  return (
    <video
      src="/media/hero.mp4"
      poster="/media/hero-poster.jpg"
      autoPlay
      muted
      loop
      playsInline
      preload="auto"
      aria-hidden
      className={cls}
    />
  );
}

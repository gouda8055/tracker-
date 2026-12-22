"use client";

import { useEffect, useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

const REDUCE = "(prefers-reduced-motion: reduce)";
function subscribe(cb: () => void) {
  const m = window.matchMedia(REDUCE);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
}

// Safety net: if the browser crashed twice in a row while the video was showing, show the still
// picture for the rest of this tab's life. A crash never reaches the "all fine" reset below.
const TRIES = "rg-video-tries";
function tries(set?: number) {
  try {
    if (set !== undefined) sessionStorage.setItem(TRIES, String(set));
    return Number(sessionStorage.getItem(TRIES)) || 0;
  } catch {
    return 0;
  }
}
const crashedBefore = typeof window !== "undefined" && tries() >= 2;
const wantsStill = () => crashedBefore || window.matchMedia(REDUCE).matches;

/**
 * The looping brain video behind the sign-in panel and the launcher hero.
 * Silent, plays inline on phones, shows a still frame while it loads.
 * People who turn on "reduce motion" see the still frame only.
 */
export function HeroVideo({ className }: { className?: string }) {
  const still = useSyncExternalStore(subscribe, wantsStill, () => false);

  useEffect(() => {
    if (still || crashedBefore) return;
    tries(tries() + 1);
    const fine = () => tries(0);
    const timer = setTimeout(fine, 8000);
    window.addEventListener("pagehide", fine);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pagehide", fine);
      fine();
    };
  }, [still]);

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

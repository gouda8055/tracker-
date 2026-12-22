"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

const REDUCE = "(prefers-reduced-motion: reduce)";
function subscribe(cb: () => void) {
  const m = window.matchMedia(REDUCE);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
}

/** Still picture instead of video: "reduce motion" or the phone's data saver is on. */
function wantsStill() {
  const net = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return window.matchMedia(REDUCE).matches || Boolean(net?.saveData);
}

/**
 * The looping brain video behind the sign-in panel and the launcher hero.
 * Silent, plays inline on phones, shows a still frame while it loads.
 * Pauses when it is off screen (saves battery); phones get a smaller file.
 * With "reduce motion" or data saver on, only the still frame shows.
 */
export function HeroVideo({ className }: { className?: string }) {
  const still = useSyncExternalStore(subscribe, wantsStill, () => false);
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const watch = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) video.play().catch(() => {});
      else video.pause();
    });
    watch.observe(video);
    return () => {
      watch.disconnect();
      video.pause();
    };
  }, [still]);

  const cls = cn("absolute inset-0 size-full object-cover", className);
  if (still) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src="/media/hero-poster.jpg" alt="" aria-hidden className={cls} />;
  }
  return (
    <video
      ref={ref}
      poster="/media/hero-poster.jpg"
      autoPlay
      muted
      loop
      playsInline
      preload="metadata"
      aria-hidden
      className={cls}
    >
      <source src="/media/hero-sm.mp4" type="video/mp4" media="(max-width: 767px)" />
      <source src="/media/hero.mp4" type="video/mp4" />
    </video>
  );
}

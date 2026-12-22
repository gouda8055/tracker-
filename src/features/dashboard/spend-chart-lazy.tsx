"use client";

import dynamic from "next/dynamic";

/** The chart code is big, so it loads after the rest of the dashboard is on screen. */
export const SpendByProjectChart = dynamic(() => import("./spend-chart").then((m) => m.SpendByProjectChart), {
  ssr: false,
  loading: () => <div className="h-40 animate-pulse rounded-2xl bg-muted motion-reduce:animate-none" aria-hidden />,
});

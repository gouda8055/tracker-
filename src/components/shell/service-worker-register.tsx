"use client";

import { useEffect } from "react";

/**
 * Turns on the service worker (public/sw.js), which makes the app installable
 * and shows a friendly page when you are offline.
 * Only in the real (production) build, so it never gets in the way while developing.
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Not fatal: the app still works without it.
    });
  }, []);
  return null;
}

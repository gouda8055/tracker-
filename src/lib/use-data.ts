"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { cacheGeneration, readCache, writeCache } from "./data-cache";

/**
 * Loads data for a page and keeps track of "loading" and "error".
 * `deps` are the values the loading depends on (e.g. filters): when one changes, it loads again.
 * Call reload() after saving something to show the new data.
 * `cacheAs` (list pages only, never forms): shows what this page showed last time straight
 * away, while the newest data loads behind it.
 */
export function useData<T>(load: () => Promise<T>, deps: unknown[] = [], cacheAs?: string) {
  const key = JSON.stringify(deps);
  const cacheKey = cacheAs ? `${cacheAs}|${key}` : null;
  const [data, setData] = useState<T | null>(() => (cacheKey ? (readCache<T>(cacheKey) ?? null) : null));
  const [loading, setLoading] = useState(data === null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  // Always call the newest version of `load`, but only re-run when deps change.
  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  });

  // Filters changed: if this exact view was seen before, show it at once
  const [shownKey, setShownKey] = useState(cacheKey);
  if (cacheKey !== shownKey) {
    setShownKey(cacheKey);
    const seen = cacheKey ? readCache<T>(cacheKey) : undefined;
    if (seen !== undefined) setData(seen);
  }

  useEffect(() => {
    let cancelled = false;
    const startedIn = cacheGeneration();
    loadRef
      .current()
      .then((result) => {
        if (cacheKey) writeCache(cacheKey, result, startedIn);
        if (!cancelled) {
          setData(result);
          setError(null);
        }
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : "Could not load data.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [key, cacheKey, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { data, loading, error, reload };
}

/** Throws a readable error if a Supabase call failed, otherwise returns its data. */
export function must<T>(result: { data: T | null; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  return result.data as T;
}

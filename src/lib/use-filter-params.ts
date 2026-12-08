"use client";

import { useCallback } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

/**
 * Keeps list filters in the page address (e.g. /money?project=…&from=…),
 * so a filtered list can be bookmarked or linked from the dashboard.
 */
export function useFilterParams() {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();

  const setParams = useCallback(
    (changes: Record<string, string | null | undefined>) => {
      const next = new URLSearchParams(search.toString());
      for (const [key, value] of Object.entries(changes)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [router, pathname, search],
  );

  const setParam = useCallback((key: string, value: string) => setParams({ [key]: value }), [setParams]);
  const clear = useCallback(() => router.replace(pathname, { scroll: false }), [router, pathname]);

  return { search, setParam, setParams, clear };
}

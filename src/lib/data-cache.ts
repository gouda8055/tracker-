// Remembers what each list page showed last, so coming back to it is instant while fresh
// data loads behind it. Kept only in this tab's memory: never written to the device, gone
// when the tab closes or reloads, and wiped when the signed-in account changes.

const pages = new Map<string, unknown>();
let generation = 0;
let owner: string | null | undefined;

export const cacheGeneration = () => generation;

export function readCache<T>(key: string): T | undefined {
  return pages.get(key) as T | undefined;
}

/** Saves a page's data, unless the account changed while it was loading. */
export function writeCache(key: string, value: unknown, startedIn: number) {
  if (startedIn !== generation) return;
  pages.delete(key); // newest goes last
  pages.set(key, value);
  if (pages.size > 40) pages.delete(pages.keys().next().value!);
}

/** Called whenever the login changes; another account (or signing out) empties the memory. */
export function cacheBelongsTo(userId: string | null) {
  if (owner !== undefined && owner !== userId) {
    pages.clear();
    generation++;
  }
  owner = userId;
}

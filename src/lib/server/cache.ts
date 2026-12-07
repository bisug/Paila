// Tiny in-memory TTL cache with LRU eviction for server-side upstream
// responses (translations, place context) that are expensive or rate-limited
// to refetch and change slowly. Per-instance only — a multi-instance
// deployment would move this to a shared store.
export function createTtlCache<V>(opts: { maxEntries: number; ttlMs: number }) {
  const entries = new Map<string, { value: V; expiresAt: number }>();

  return {
    get(key: string): V | undefined {
      const hit = entries.get(key);
      if (!hit) return undefined;
      if (Date.now() > hit.expiresAt) {
        entries.delete(key);
        return undefined;
      }
      // Refresh recency for LRU eviction.
      entries.delete(key);
      entries.set(key, hit);
      return hit.value;
    },
    set(key: string, value: V): void {
      entries.delete(key);
      entries.set(key, { value, expiresAt: Date.now() + opts.ttlMs });
      while (entries.size > opts.maxEntries) {
        const oldest = entries.keys().next().value;
        if (oldest === undefined) break;
        entries.delete(oldest);
      }
    },
  };
}

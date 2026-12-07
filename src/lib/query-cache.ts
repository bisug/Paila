// Tiny query cache replacing TanStack Query for the map subtree's three queries.
// Semantics mirror what callers relied on: in-flight dedupe, staleTime freshness,
// cancellation of optimistic-write races, invalidation on mutation settle.
// shortcut: entries live for the session (no gcTime eviction); page-level cache lifetime is fine for this app, revisit if memory grows.

export type QueryKey = readonly unknown[];

type Entry = {
  data: unknown;
  error: Error | null;
  updatedAt: number;
  stale: boolean;
  promise: Promise<unknown> | null;
  generation: number;
};

const entries = new Map<string, Entry>();
const listeners = new Map<string, Set<() => void>>();

export function serializeQueryKey(key: QueryKey): string {
  return JSON.stringify(key);
}

function entryFor(serialized: string): Entry {
  let entry = entries.get(serialized);
  if (!entry) {
    entry = {
      data: undefined,
      error: null,
      updatedAt: 0,
      stale: true,
      promise: null,
      generation: 0,
    };
    entries.set(serialized, entry);
  }
  return entry;
}

function notify(serialized: string) {
  const subs = listeners.get(serialized);
  if (!subs) return;
  for (const listener of subs) listener();
}

export function subscribeQuery(key: QueryKey, listener: () => void): () => void {
  const serialized = serializeQueryKey(key);
  let subs = listeners.get(serialized);
  if (!subs) {
    subs = new Set();
    listeners.set(serialized, subs);
  }
  subs.add(listener);
  return () => {
    subs.delete(listener);
  };
}

export function getQueryData<T>(key: QueryKey): T | undefined {
  return entries.get(serializeQueryKey(key))?.data as T | undefined;
}

export function readQueryEntry(
  key: QueryKey,
): { data: unknown; error: Error | null; stale: boolean } | undefined {
  const entry = entries.get(serializeQueryKey(key));
  if (!entry) return undefined;
  return { data: entry.data, error: entry.error, stale: entry.stale };
}

export function setQueryData<T>(
  key: QueryKey,
  updater: ((old: T | undefined) => T | undefined) | T,
): void {
  const serialized = serializeQueryKey(key);
  const entry = entryFor(serialized);
  const next =
    typeof updater === "function"
      ? (updater as (old: T | undefined) => T | undefined)(entry.data as T | undefined)
      : updater;
  entry.data = next;
  entry.error = null;
  entry.updatedAt = Date.now();
  entry.stale = false;
  notify(serialized);
}

export function cancelQueries(key: QueryKey): void {
  const entry = entries.get(serializeQueryKey(key));
  if (!entry) return;
  entry.generation += 1;
  entry.promise = null;
}

export function invalidateQueries(key: QueryKey): void {
  const serialized = serializeQueryKey(key);
  const entry = entries.get(serialized);
  if (!entry) return;
  entry.stale = true;
  notify(serialized);
}

export async function fetchQuery<TData>(
  key: QueryKey,
  queryFn: () => Promise<TData>,
  opts?: { staleTimeMs?: number; now?: number },
): Promise<TData> {
  const serialized = serializeQueryKey(key);
  const entry = entryFor(serialized);
  const staleTimeMs = opts?.staleTimeMs ?? 0;
  const now = opts?.now ?? Date.now();

  if (entry.data !== undefined && !entry.stale && now - entry.updatedAt < staleTimeMs) {
    return entry.data as TData;
  }
  if (entry.promise) return entry.promise as Promise<TData>;

  const generation = entry.generation;
  const promise = (async (): Promise<TData> => {
    try {
      const data = await queryFn();
      if (entry.generation === generation) {
        entry.data = data;
        entry.error = null;
        entry.updatedAt = opts?.now ?? Date.now();
        entry.stale = false;
        notify(serialized);
      }
      return data;
    } catch (error) {
      if (entry.generation === generation) {
        entry.error = error instanceof Error ? error : new Error(String(error));
        notify(serialized);
      }
      throw error;
    } finally {
      if (entry.generation === generation) entry.promise = null;
    }
  })();
  entry.promise = promise;
  return promise;
}

export function clearQueryCache(): void {
  entries.clear();
}

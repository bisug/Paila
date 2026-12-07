"use client";

import { useEffect, useRef, useState } from "react";
import {
  cancelQueries as cancelCore,
  fetchQuery,
  getQueryData,
  invalidateQueries as invalidateCore,
  readQueryEntry,
  serializeQueryKey,
  setQueryData as setCore,
  subscribeQuery,
  type QueryKey,
} from "@/lib/query-cache";

export const queryClient = {
  getQueryData: <T>(key: QueryKey) => getQueryData<T>(key),
  setQueryData: <T>(key: QueryKey, updater: ((old: T | undefined) => T | undefined) | T) =>
    setCore<T>(key, updater),
  cancelQueries: async ({ queryKey }: { queryKey: QueryKey }) => {
    cancelCore(queryKey);
  },
  invalidateQueries: async ({ queryKey }: { queryKey: QueryKey }) => {
    invalidateCore(queryKey);
  },
};

type UseQueryOptions<TData> = {
  queryKey: QueryKey;
  queryFn: () => Promise<TData>;
  enabled?: boolean;
  staleTime?: number;
  // Accepted for API compatibility; entries are session-lived (see query-cache).
  gcTime?: number;
};

type QuerySnapshot<TData> = {
  ser: string;
  data: TData | undefined;
  error: Error | null;
};

export function useQuery<TData>(opts: UseQueryOptions<TData>) {
  const { queryKey, enabled = true } = opts;
  const serialized = serializeQueryKey(queryKey);
  const loadRef = useRef<() => Promise<void>>(async () => {});
  const [snap, setSnap] = useState<QuerySnapshot<TData>>(() => ({
    ser: serialized,
    data: getQueryData<TData>(queryKey),
    error: null,
  }));

  useEffect(() => {
    let cancelled = false;
    const key = JSON.parse(serialized) as QueryKey;

    const sync = () => {
      if (cancelled) return;
      const entry = readQueryEntry(key);
      setSnap({
        ser: serialized,
        data: entry?.data as TData | undefined,
        error: entry?.error ?? null,
      });
    };
    const load = async () => {
      try {
        await fetchQuery(key, opts.queryFn, { staleTimeMs: opts.staleTime });
      } catch {
        // Error is recorded on the cache entry and surfaced via sync().
      }
      sync();
    };
    loadRef.current = load;

    const unsubscribe = subscribeQuery(key, () => {
      sync();
      const entry = readQueryEntry(key);
      // Invalidated while mounted: refetch once. The !error guard stops a
      // failing fetch from retry-looping through its own error notification.
      if (enabled && entry?.stale && !entry.error) void load();
    });
    sync();
    if (enabled) void load();

    return () => {
      cancelled = true;
      unsubscribe();
    };
    // queryFn/staleTime are read at effect time; key change re-runs the effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serialized, enabled]);

  const current: QuerySnapshot<TData> =
    snap.ser === serialized
      ? snap
      : {
          ser: serialized,
          data: getQueryData<TData>(queryKey),
          error: readQueryEntry(queryKey)?.error ?? null,
        };
  const isPending = current.data === undefined && current.error === null;

  return {
    data: current.data,
    isPending,
    isLoading: isPending,
    isError: current.error !== null,
    error: current.error,
    refetch: async () => {
      await loadRef.current();
    },
  };
}

type UseMutationOptions<TData, TVariables, TContext> = {
  mutationFn: (variables: TVariables) => Promise<TData>;
  onMutate?: (variables: TVariables) => Promise<TContext> | TContext;
  onError?: (error: Error, variables: TVariables, context: TContext | undefined) => void;
  onSuccess?: (data: TData, variables: TVariables) => void;
  onSettled?: () => void | Promise<void>;
};

type Mutate<TVariables> = TVariables extends void ? () => void : (variables: TVariables) => void;

export function useMutation<TData, TVariables = void, TContext = void>(
  opts: UseMutationOptions<TData, TVariables, TContext>,
) {
  const [isPending, setIsPending] = useState(false);
  const optsRef = useRef(opts);
  useEffect(() => {
    optsRef.current = opts;
  });

  const mutate = (variables: TVariables) => {
    void (async () => {
      const options = optsRef.current;
      setIsPending(true);
      let context: TContext | undefined;
      try {
        context = await options.onMutate?.(variables);
        const data = await options.mutationFn(variables);
        options.onSuccess?.(data, variables);
      } catch (error) {
        options.onError?.(
          error instanceof Error ? error : new Error(String(error)),
          variables,
          context,
        );
      } finally {
        await options.onSettled?.();
        setIsPending(false);
      }
    })();
  };

  return { mutate: mutate as Mutate<TVariables>, isPending };
}

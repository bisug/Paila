import { describe, expect, test } from "bun:test";
import {
  cancelQueries,
  clearQueryCache,
  fetchQuery,
  getQueryData,
  invalidateQueries,
  setQueryData,
  subscribeQuery,
} from "@/lib/query-cache";

type Deferred<T> = {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (error: Error) => void;
};

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("fetchQuery", () => {
  test("dedupes concurrent fetches for the same key", async () => {
    clearQueryCache();
    const gate = deferred<string>();
    let calls = 0;
    const fn = () => {
      calls += 1;
      return gate.promise;
    };

    const a = fetchQuery(["k"], fn);
    const b = fetchQuery(["k"], fn);
    gate.resolve("value");

    expect(await a).toBe("value");
    expect(await b).toBe("value");
    expect(calls).toBe(1);
  });

  test("serves fresh cache within staleTime and refetches after", async () => {
    clearQueryCache();
    let calls = 0;
    const fn = async () => {
      calls += 1;
      return calls;
    };

    expect(await fetchQuery(["k"], fn, { staleTimeMs: 1000, now: 1000 })).toBe(1);
    expect(await fetchQuery(["k"], fn, { staleTimeMs: 1000, now: 1500 })).toBe(1);
    expect(await fetchQuery(["k"], fn, { staleTimeMs: 1000, now: 2500 })).toBe(2);
    expect(calls).toBe(2);
  });

  test("staleTime Infinity never refetches until invalidated", async () => {
    clearQueryCache();
    let calls = 0;
    const fn = async () => {
      calls += 1;
      return calls;
    };

    expect(await fetchQuery(["k"], fn, { staleTimeMs: Infinity, now: 1000 })).toBe(1);
    expect(await fetchQuery(["k"], fn, { staleTimeMs: Infinity, now: 999_999 })).toBe(1);
    invalidateQueries(["k"]);
    expect(await fetchQuery(["k"], fn, { staleTimeMs: Infinity, now: 999_999 })).toBe(2);
  });

  test("cancelled fetch does not write its result to the cache", async () => {
    clearQueryCache();
    const gate = deferred<string>();
    const pending = fetchQuery(["k"], () => gate.promise);
    cancelQueries(["k"]);
    gate.resolve("late");

    expect(await pending).toBe("late");
    expect(getQueryData(["k"])).toBeUndefined();
  });

  test("a failed fetch caches no data and can be retried", async () => {
    clearQueryCache();
    let calls = 0;
    const fn = async () => {
      calls += 1;
      if (calls === 1) throw new Error("boom");
      return "recovered";
    };

    await expect(fetchQuery(["k"], fn)).rejects.toThrow("boom");
    expect(getQueryData(["k"])).toBeUndefined();
    expect(await fetchQuery(["k"], fn)).toBe("recovered");
    expect(calls).toBe(2);
  });
});

describe("setQueryData / subscribeQuery", () => {
  test("updater receives previous data and subscribers are notified", () => {
    clearQueryCache();
    setQueryData<number[]>(["k"], () => [1]);

    const seen: Array<number[] | undefined> = [];
    const unsubscribe = subscribeQuery(["k"], () => {
      seen.push(getQueryData<number[]>(["k"]));
    });

    setQueryData<number[]>(["k"], (old) => [...(old ?? []), 2]);
    invalidateQueries(["k"]);

    expect(getQueryData<number[]>(["k"])).toEqual([1, 2]);
    expect(seen).toEqual([
      [1, 2],
      [1, 2],
    ]);
    unsubscribe();
  });

  test("setQueryData accepts a plain value (rollback path)", () => {
    clearQueryCache();
    setQueryData(["k"], { checkpoints: [1] });
    setQueryData(["k"], { checkpoints: [1, 2] });
    expect(getQueryData(["k"])).toEqual({ checkpoints: [1, 2] });
  });
});

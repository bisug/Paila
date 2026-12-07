import { describe, expect, test } from "bun:test";
import { createTtlCache } from "./cache";

describe("createTtlCache", () => {
  test("returns stored values", () => {
    const cache = createTtlCache<string>({ maxEntries: 10, ttlMs: 60_000 });
    cache.set("a", "alpha");
    expect(cache.get("a")).toBe("alpha");
    expect(cache.get("missing")).toBeUndefined();
  });

  test("expires entries after ttl", async () => {
    const cache = createTtlCache<string>({ maxEntries: 10, ttlMs: 20 });
    cache.set("a", "alpha");
    expect(cache.get("a")).toBe("alpha");
    await new Promise((r) => setTimeout(r, 30));
    expect(cache.get("a")).toBeUndefined();
  });

  test("evicts least recently used entry beyond capacity", () => {
    const cache = createTtlCache<number>({ maxEntries: 2, ttlMs: 60_000 });
    cache.set("a", 1);
    cache.set("b", 2);
    expect(cache.get("a")).toBe(1); // touch a -> b becomes LRU
    cache.set("c", 3);
    expect(cache.get("b")).toBeUndefined();
    expect(cache.get("a")).toBe(1);
    expect(cache.get("c")).toBe(3);
  });
});

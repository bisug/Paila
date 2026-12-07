import { describe, expect, test } from "bun:test";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

const LOCALES_DIR = join(import.meta.dir);

function flattenKeys(value: unknown, prefix = ""): string[] {
  if (typeof value !== "object" || value === null) return [prefix];
  return Object.entries(value).flatMap(([key, child]) =>
    flattenKeys(child, prefix ? `${prefix}.${key}` : key),
  );
}

async function loadLocale(locale: string): Promise<Record<string, unknown>> {
  const raw = await readFile(join(LOCALES_DIR, locale, "common.json"), "utf8");
  return JSON.parse(raw) as Record<string, unknown>;
}

describe("locale parity", () => {
  test("every locale has exactly the en-US keys, all non-empty", async () => {
    const dirs = (await readdir(LOCALES_DIR, { withFileTypes: true }))
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();

    const reference = new Set(flattenKeys(await loadLocale("en-US")));
    const problems: string[] = [];

    for (const locale of dirs) {
      const data = await loadLocale(locale);
      const keys = flattenKeys(data);
      const missing = [...reference].filter((key) => !keys.includes(key));
      const extra = keys.filter((key) => !reference.has(key));
      const empty = keys.filter((key) => {
        const leaf = key
          .split(".")
          .reduce<unknown>(
            (acc, part) => (acc as Record<string, unknown> | undefined)?.[part],
            data,
          );
        return typeof leaf !== "string" || leaf.trim() === "";
      });
      if (missing.length) problems.push(`${locale} missing: ${missing.join(", ")}`);
      if (extra.length) problems.push(`${locale} extra: ${extra.join(", ")}`);
      if (empty.length) problems.push(`${locale} empty/non-string: ${empty.join(", ")}`);
    }

    expect(problems).toEqual([]);
  });
});

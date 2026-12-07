import { describe, expect, test } from "bun:test";
import { supabase } from "./client";

async function captureWarnings(run: () => Promise<unknown>): Promise<string[]> {
  const original = console.warn;
  const warnings: string[] = [];
  console.warn = (...args: unknown[]) => warnings.push(args.map(String).join(" "));
  try {
    await run();
  } finally {
    console.warn = original;
  }
  return warnings;
}

describe("demo supabase client", () => {
  test("warns loudly when a query hits a table the demo store does not seed", async () => {
    const warnings = await captureWarnings(async () => {
      await supabase.from("definitely_not_a_seeded_table").select("*");
    });
    expect(warnings.join("\n")).toContain("definitely_not_a_seeded_table");
  });

  test("does not warn for a seeded table", async () => {
    const warnings = await captureWarnings(async () => {
      await supabase.from("profiles").select("*");
    });
    expect(warnings).toEqual([]);
  });
});

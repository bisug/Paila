// Performance budgets enforced after `next build` (see CI).
// Deterministic bundle ceilings only — lab CWV numbers are too noisy for CI.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const chunksDir = join(root, ".next/static/chunks");

// Budgets (raw bytes). Set from the Q1–Q9 baseline with ~10-70% headroom:
// next start/Turbopack chunk totals drift as features land; raise consciously.
const MAX_NON_MAPLIBRE_CHUNK = 400 * 1024; // 229KB at baseline; Node Buffer polyfill was 451KB
const MAX_TOTAL_JS = 3_000_000; // 2.75MB at baseline
const MAX_MAIN_CSS = 120 * 1024; // 105KB at baseline

let failures = 0;
const fail = (msg) => {
  failures++;
  console.error(`✗ ${msg}`);
};

if (!existsSync(chunksDir)) {
  console.error("✗ .next/static/chunks missing — run bun run build first");
  process.exit(1);
}

// 1. Public MapLibre worker must match the installed package byte-for-byte.
const md5 = (p) => createHash("md5").update(readFileSync(p)).digest("hex");
const publicWorker = join(root, "public/maplibre-gl-worker.mjs");
const installedWorker = join(root, "node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs");
if (existsSync(publicWorker) && existsSync(installedWorker)) {
  if (md5(publicWorker) !== md5(installedWorker)) {
    fail(
      "public/maplibre-gl-worker.mjs differs from installed maplibre-gl worker (run bun run build)",
    );
  }
} else {
  fail("maplibre worker file missing (public or node_modules)");
}

// 2-4. Chunk ceilings.
let totalJs = 0;
let maxMainCss = 0;
for (const name of readdirSync(chunksDir)) {
  if (!name.endsWith(".js") && !name.endsWith(".css")) continue;
  const path = join(chunksDir, name);
  const size = statSync(path).size;
  if (name.endsWith(".js")) {
    totalJs += size;
    const isMaplibre = readFileSync(path).includes("maplibre");
    if (!isMaplibre && size > MAX_NON_MAPLIBRE_CHUNK) {
      fail(`${name} is ${size}B > ${MAX_NON_MAPLIBRE_CHUNK}B per-chunk budget`);
    }
  } else {
    const isMaplibreCss = readFileSync(path).toString("utf8").includes(".maplibregl-");
    if (!isMaplibreCss) maxMainCss = Math.max(maxMainCss, size);
  }
}
if (totalJs > MAX_TOTAL_JS) fail(`total JS ${totalJs}B > ${MAX_TOTAL_JS}B budget`);
if (maxMainCss > MAX_MAIN_CSS) fail(`main CSS ${maxMainCss}B > ${MAX_MAIN_CSS}B budget`);

console.log(
  `perf-budgets: totalJs=${totalJs}B mainCss=${maxMainCss}B ` +
    `(ceilings ${MAX_TOTAL_JS}B / ${MAX_MAIN_CSS}B, per-chunk ${MAX_NON_MAPLIBRE_CHUNK}B)`,
);
if (failures) {
  console.error(`perf-budgets: ${failures} violation(s)`);
  process.exit(1);
}
console.log("perf-budgets: ok");

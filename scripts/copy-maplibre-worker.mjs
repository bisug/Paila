// Keep public/maplibre-gl-worker.mjs byte-identical to the installed
// maplibre-gl worker. A stale worker copy can break tile rendering
// (worker/main protocol must match) and bloats the payload.
import { copyFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs");
const dest = join(root, "public/maplibre-gl-worker.mjs");
copyFileSync(src, dest);
console.log(`copied maplibre-gl worker -> public/maplibre-gl-worker.mjs`);

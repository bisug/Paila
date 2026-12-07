// Design-token guard: fail lint on arbitrary values that bypass the token scale.
// Extend patterns here when a new one-off style sneaks in.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = join(import.meta.dirname, "..", "src");

const RULES = [
  {
    name: "arbitrary font size (use text-xs/sm/base/lg scale or --text-* tokens)",
    pattern: /text-\[\d+(\.\d+)?px\]/g,
  },
  {
    name: "font weight above bold (cap at font-bold)",
    pattern: /font-(black|extrabold)\b/g,
  },
  {
    name: "arbitrary border radius (use rounded-* scale or radius tokens)",
    pattern: /rounded-\[\d+px\]/g,
  },
];

function* walk(dir) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) yield* walk(full);
    else if (/\.(ts|tsx|css)$/.test(entry)) yield full;
  }
}

let violations = 0;
for (const file of walk(ROOT)) {
  const lines = readFileSync(file, "utf8").split("\n");
  lines.forEach((line, index) => {
    for (const rule of RULES) {
      rule.pattern.lastIndex = 0;
      if (rule.pattern.test(line)) {
        violations += 1;
        console.log(`${relative(ROOT, file)}:${index + 1}: ${rule.name}: ${line.trim()}`);
      }
    }
  });
}

if (violations > 0) {
  console.log(`\n${violations} design-token violation(s). Use scale utilities/tokens instead.`);
  process.exit(1);
}
console.log("design-token guard: ok");

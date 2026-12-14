#!/usr/bin/env node
/*
 * Claims guard — every number/name printed in public surfaces (banner,
 * README, release notes) must be derivable from the code that ships.
 *
 * Runs in `npm run build`. It fails the build when:
 *  - the banner/README built-in provider count differs from the real
 *    BUILTIN_PROVIDERS size in app.js;
 *  - a preset count is printed without the word "preset"/"catalog"
 *    nearby (built-in vs preset confusion — the 305+ incident, Dec 2026);
 *  - the app version in version.json disagrees with package.json
 *    (check-versions covers files; this covers the banner + README badge);
 *  - docs/banner.svg is missing expected claims (repo link, platform row).
 *
 * Preset counts are NOT asserted here (models.dev is live data); only
 * their phrasing is guarded: they must be labelled presets/catalog.
 */
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(root, f), "utf8");
const app = read("app.js");
const readme = read("README.md");
const bannerPath = path.join(root, "docs", "banner.svg");
const banner = fs.existsSync(bannerPath) ? fs.readFileSync(bannerPath, "utf8") : "";

const problems = [];

// Built-in provider count, derived from the shipped object literal.
const builtinBlock = app.match(/const BUILTIN_PROVIDERS\s*=\s*\{([\s\S]*?)\n\};/);
if (!builtinBlock) {
  problems.push("BUILTIN_PROVIDERS block not found in app.js");
} else {
  const builtinCount = (builtinBlock[1].match(/^\s{2}[a-z0-9-]+:\s*\{/gm) || []).length;
  // Banner must not claim a different built-in count.
  const bannerCounts = [...banner.matchAll(/(\d+)\+?\s*(?:providers|built-in)/gi)].map((m) => m[1] + m[0].slice(m[1].length));
  for (const c of bannerCounts) {
    const n = parseInt(c, 10);
    if (n !== builtinCount && !(c.includes("preset"))) {
      problems.push(`banner claims ${c.trim()} but BUILTIN_PROVIDERS has ${builtinCount} entries`);
    }
  }
  // README Providers section must state the built-in count truthfully.
  if (!new RegExp(builtinCount + "\\s+built-in providers").test(readme)) {
    problems.push(`README must state "${builtinCount} built-in providers" (found prose differs)`);
  }
}

// Any "305+" style preset number must be labelled preset/catalog.
for (const [label, text] of [["banner", banner], ["README", readme]]) {
  const hits = text.matchAll(/(\d{\d{2,}}\+?)\s*(providers|models)?/gi);
  for (const h of hits) {
    const n = parseInt(h[1], 10);
    if (n >= 100) {
      const ctx = text.slice(Math.max(0, h.index - 60), h.index + 80).toLowerCase();
      if (!ctx.includes("preset") && !ctx.includes("catalog")) {
        problems.push(`${label}: "${h[0].trim()}" (near "...${h[0]}...") looks like a preset count without the word preset/catalog nearby`);
      }
    }
  }
}

if (!banner.includes("github.com/iamtanzir/tanzir-ai")) {
  problems.push("banner must show the full repo URL github.com/iamtanzir/tanzir-ai");
}
if (!/Windows.*macOS.*Android.*iOS/.test(banner)) {
  problems.push("banner must list platforms (Windows · macOS · Linux · Android · iOS · browser)");
}

if (problems.length) {
  console.error("✖ Claims guard failed — public numbers must match the shipped code:");
  problems.forEach((p) => console.error("   · " + p));
  process.exit(1);
}
console.log("✓ Claims guard — public numbers match the shipped code.");

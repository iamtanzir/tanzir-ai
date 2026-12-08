#!/usr/bin/env node
/*
 * Cache-only deploy bump — for web fixes that must reach browsers without a
 * new app version.
 *
 * A version number is a release, not a build. Small fixes land as commits; the
 * service worker only needs a fresh cache name so installed PWAs pick up the
 * new files. This script changes that cache name and nothing else: no version
 * bump, no changelog entry, no "new version" popup, no store upload.
 *
 * Usage:
 *   node scripts/bump-cache.js            # bump + report next step
 *   node scripts/bump-cache.js --dry-run  # show what would change
 *
 * Then deploy as usual:
 *   npm run build && git add sw.js dist && git commit -m "chore: web cache refresh" && git push
 */
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const dryRun = process.argv.includes("--dry-run");
const swPath = path.join(root, "sw.js");
const sw = fs.readFileSync(swPath, "utf8");

const match = sw.match(/const CACHE\s*=\s*"tanzir-ai-v(\d+)"/);
if (!match) {
  console.error('✖ Could not find const CACHE = "tanzir-ai-v<N>" in sw.js');
  process.exit(1);
}

const next = "tanzir-ai-v" + (Number(match[1]) + 1);
const updated = sw.replace(/const CACHE\s*=\s*"tanzir-ai-v\d+"/, 'const CACHE = "' + next + '"');

if (dryRun) {
  console.log("Would bump SW cache: " + match[1] + " → " + next + " (no file changed)");
  process.exit(0);
}

fs.writeFileSync(swPath, updated);
console.log("✓ SW cache bumped: tanzir-ai-" + match[1] + " → " + next);
console.log("  App version unchanged on purpose — this is a web cache refresh, not a release.");
console.log("Next: npm run build && git add sw.js dist && git commit && git push");

#!/usr/bin/env node
/*
 * Permanent project rule: the sparkle emoji (U+2728) must never appear in any
 * file — app UI, docs, release notes, store listings, commits or scripts.
 * It was removed project-wide on purpose, so this guard fails the build if it
 * comes back. Run automatically by `npm run build`.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const FORBIDDEN = String.fromCodePoint(0x2728);
const BINARY = /\.(png|jpe?g|gif|webp|ico|icns|woff2?|ttf|otf|zip|apk|aab|jar|so|dylib|dll|exe|msi|dmg|gguf|pdf|docx|mp4|webm)$/i;

function trackedFiles() {
  try {
    const out = execFileSync("git", ["ls-files", "-z"], { cwd: root, encoding: "utf8" });
    return out.split("\0").filter(Boolean);
  } catch (err) {
    // Not a git checkout (e.g. an unpacked source zip): walk the tree instead.
    const found = [];
    const walk = (dir) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (["node_modules", ".git", "target", "dist", "out", "release"].includes(entry.name)) continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else found.push(path.relative(root, full).split(path.sep).join("/"));
      }
    };
    walk(root);
    return found;
  }
}

const hits = [];
const files = trackedFiles();
for (const file of files) {
  if (BINARY.test(file)) continue;
  let text;
  try {
    text = fs.readFileSync(path.join(root, file), "utf8");
  } catch (err) {
    continue; // unreadable (permissions, odd encoding) is not a hit
  }
  if (!text.includes(FORBIDDEN)) continue;
  const line = text.split(/\r?\n/).findIndex((row) => row.includes(FORBIDDEN)) + 1;
  hits.push(`${file}:${line}`);
}

if (hits.length) {
  console.error("✖ The sparkle emoji (U+2728) is banned in this project. Found in:");
  hits.forEach((hit) => console.error("   · " + hit));
  process.exit(1);
}

console.log("✓ No banned sparkle emoji in " + files.length + " tracked files.");

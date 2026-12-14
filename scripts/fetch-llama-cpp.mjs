#!/usr/bin/env node
/**
 * Fetch the pinned llama.cpp sources used by the native Android LLM runtime.
 *
 * The sources are ~200 MB, so they are never committed. This script downloads
 * the exact release tarball once (cached under android/.cache) and unpacks it
 * into android/app/src/main/cpp/third_party/llama.cpp, which is gitignored.
 *
 * Usage:  node scripts/fetch-llama-cpp.mjs [--force]
 *         npm run native:fetch
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const TAG = "v1.1.1";
// Named TARBALL_URL, not URL: a const URL here shadows the global URL class
// and breaks `new URL(import.meta.url)` below (every CI run died on this).
const TARBALL_URL = `https://github.com/ggml-org/llama.cpp/archive/refs/tags/${TAG}.tar.gz`;

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
const cppDir = path.join(root, "android", "app", "src", "main", "cpp");
const dest = path.join(cppDir, "third_party", "llama.cpp");
const cacheDir = path.join(root, "android", ".cache");
const tarball = path.join(cacheDir, `llama.cpp-${TAG}.tar.gz`);
const force = process.argv.includes("--force");

if (fs.existsSync(path.join(dest, "CMakeLists.txt")) && !force) {
  console.log(`llama.cpp ${TAG} already vendored at ${path.relative(root, dest)}`);
  process.exit(0);
}

async function download(url, file) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const res = await fetch(url, { redirect: "follow" });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const total = Number(res.headers.get("content-length") || 0);
  const out = fs.createWriteStream(file);
  let done = 0;
  let last = 0;
  for await (const chunk of res.body) {
    out.write(chunk);
    done += chunk.length;
    const now = Date.now();
    if (now - last > 1500) {
      last = now;
      const pct = total ? ((done / total) * 100).toFixed(1) + "%" : "";
      process.stdout.write(`\r  ${(done / 1048576).toFixed(1)} MB ${pct}`);
    }
  }
  await new Promise((resolve, reject) => out.end((err) => (err ? reject(err) : resolve())));
  process.stdout.write("\n");
}

if (!fs.existsSync(tarball) || force) {
  console.log(`Downloading llama.cpp ${TAG}…`);
  await download(TARBALL_URL, tarball);
}

console.log("Extracting…");
const tmp = path.join(cacheDir, "extract");
fs.rmSync(tmp, { recursive: true, force: true });
fs.mkdirSync(tmp, { recursive: true });
// Relative paths on purpose: Windows tar treats "D:\..." as a remote host
// ("Cannot connect to D:") and fails. Run tar with cwd = cacheDir instead.
execFileSync("tar", ["-xzf", path.basename(tarball), "-C", "extract"], { cwd: cacheDir, stdio: "inherit" });
const inner = fs.readdirSync(tmp).find((n) => n.startsWith("llama.cpp-"));
if (!inner) throw new Error("Unexpected archive layout");
fs.rmSync(dest, { recursive: true, force: true });
fs.mkdirSync(path.dirname(dest), { recursive: true });
fs.renameSync(path.join(tmp, inner), dest);
fs.rmSync(tmp, { recursive: true, force: true });
fs.writeFileSync(path.join(dest, "VERSION_MRROBOT"), TAG + "\n");
console.log(`✓ llama.cpp ${TAG} ready at ${path.relative(root, dest)}`);

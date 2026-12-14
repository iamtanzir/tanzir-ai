#!/usr/bin/env node
/*
 * Build the llama-server sidecar for the desktop (Tauri) app.
 *
 * The PC app runs fully offline GGUF models — including large MoE models
 * whose experts stream from disk (mmap) — through a bundled llama-server
 * binary exposed on loopback as an OpenAI-compatible endpoint. This script
 * builds that binary from the same vendored llama.cpp sources the Android
 * build uses, stages it next to the Rust crate as a Tauri sidecar, and
 * prints the JSON block to paste into tauri.conf.json.
 *
 * Usage: node scripts/build-desktop-sidecar.mjs [--target <rust-triple>]
 *   --target defaults to the host triple (x86_64-pc-windows-gnu here).
 *
 * Nothing is committed: the binary and the vendored sources are gitignored.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

const ROOT = path.resolve(import.meta.dirname, "..");
const LLAMA_DIR = path.join(ROOT, "android", "app", "src", "main", "cpp", "third_party", "llama.cpp");
const BINARIES = path.join(ROOT, "desktop", "src-tauri", "binaries");
const BUILD = path.join(ROOT, "desktop", "build-sidecar");

const args = process.argv.slice(2);
const targetIdx = args.indexOf("--target");
const TARGET = targetIdx >= 0 ? args[targetIdx + 1] : "x86_64-pc-windows-msvc";
if (!TARGET) { console.error("✖ --target needs a rust triple"); process.exit(2); }
if (!fs.existsSync(path.join(LLAMA_DIR, "CMakeLists.txt"))) {
  console.error("✖ vendored llama.cpp missing — run: node scripts/fetch-llama-cpp.mjs");
  process.exit(1);
}

function findCMake() {
  const candidates = [
    process.env.CMAKE,
    "C:/Program Files/CMake/bin/cmake.exe",
    path.join(os.homedir(), "AppData/Local/Android/Sdk/cmake/3.22.1/bin/cmake.exe"),
    "cmake",
  ].filter(Boolean);
  for (const c of candidates) {
    try { execFileSync(c, ["--version"], { stdio: "pipe" }); return c; } catch {}
  }
  throw new Error("cmake not found (install CMake or set CMAKE=...)");
}

const cmake = findCMake();
// Windows: let CMake pick the installed VS generator (windows-latest
// ships VS 18/2026, whose name differs from "17 2022" — hardcoding it
// made configure fail with "could not find any instance"). Ninja works
// everywhere a compiler exists; the MSVC env comes from the runner.
const isWin = process.platform === "win32";
const generator = isWin ? null : "Ninja";
const exeName = process.platform === "win32" ? "llama-server.exe" : "llama-server";

fs.mkdirSync(BUILD, { recursive: true });
fs.mkdirSync(BINARIES, { recursive: true });

const common = [
  "-S", LLAMA_DIR, "-B", BUILD,
  "-DCMAKE_BUILD_TYPE=Release",
  "-DLLAMA_BUILD_TESTS=OFF",
  "-DLLAMA_BUILD_EXAMPLES=OFF",
  "-DLLAMA_BUILD_COMMON=ON",
  "-DLLAMA_BUILD_TOOLS=ON",
  "-DLLAMA_BUILD_APP=OFF",
  "-DLLAMA_BUILD_MTMD=ON",
  "-DLLAMA_CURL=OFF",
  "-DLLAMA_OPENSSL=OFF",
  "-DGGML_NATIVE=ON",
  "-DCMAKE_INSTALL_PREFIX=" + path.join(BUILD, "install"),
];
if (generator) common.push("-G", generator);
if (isWin) common.push("-A", "x64");

console.log("▶ configure llama-server (" + TARGET + ", " + generator + ")");
execFileSync(cmake, common, { stdio: "inherit" });
console.log("▶ build llama-server");
const buildArgs = ["--build", BUILD, "--config", "Release", "--target", "llama-server", "-j", "4"];
execFileSync(cmake, buildArgs, { stdio: "inherit" });
// NOTE: do NOT run `cmake --install` here — with TOOLS=ON the install
// rules also cover unbuilt bench/tool targets and fail the whole step
// (run 49246111601). The recursive search below finds llama-server
// wherever the generator puts it (VS: bin/Release, Ninja/Make: bin/).

function findBuiltBinary(dir) {
  const hits = [];
  const walk = (d) => {
    if (!fs.existsSync(d)) return;
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name === exeName || e.name === "llama-server") hits.push(p);
    }
  };
  walk(dir);
  return hits.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0] || null;
}

const built = findBuiltBinary(BUILD);
if (!built) { console.error("✖ llama-server binary not found under " + BUILD); process.exit(1); }

// Tauri appends "-<target-triple>" itself when resolving externalBin
// ("binaries/llama-server" -> "llama-server-<triple>"[+.exe]), so stage
// under the full per-target name here.
const dest = path.join(BINARIES, `llama-server-${TARGET}${TARGET.includes("windows") ? ".exe" : ""}`);
fs.copyFileSync(built, dest);
const mb = (fs.statSync(dest).size / 1048576).toFixed(1);
console.log(`✓ sidecar staged: ${dest} (${mb} MB)`);
console.log("\nTauri externalBin (already set in tauri.conf.json):");
console.log(JSON.stringify({ externalBin: ["binaries/llama-server"] }, null, 2));

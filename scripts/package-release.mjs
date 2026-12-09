#!/usr/bin/env node
/*
 * Release packaging helpers shared by CI and local builds.
 *
 *   node scripts/package-release.mjs source <out.zip>
 *   node scripts/package-release.mjs checksums <folder>
 *   node scripts/package-release.mjs bundle <folder> <notes.md> <out.zip>
 *
 * `source` archives the committed tree (no node_modules, no build output),
 * `checksums` writes SHA256SUMS.txt for every file in the folder, and
 * `bundle` assembles START-HERE.md + downloads/ + source/ into one archive.
 */
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const [, , command, ...args] = process.argv;

const fail = (msg) => {
  console.error("✖ " + msg);
  process.exit(1);
};

const version = JSON.parse(fs.readFileSync(path.join(ROOT, "version.json"), "utf8")).version;

function zipDir(sourceDir, outFile) {
  // Resolve first: the zip branch below runs with cwd=sourceDir, so a relative
  // destination would land inside the staging tree (CI run 48278117777).
  const outAbs = path.resolve(outFile);
  fs.mkdirSync(path.dirname(outAbs), { recursive: true });
  if (fs.existsSync(outAbs)) fs.rmSync(outAbs);
  if (process.platform === "win32") {
    execFileSync(
      "powershell",
      ["-NoProfile", "-Command", `Compress-Archive -Path '${sourceDir}\\*' -DestinationPath '${outAbs}' -CompressionLevel Optimal`],
      { stdio: "inherit" }
    );
  } else {
    execFileSync("zip", ["-qry", outAbs, "."], { cwd: sourceDir, stdio: "inherit" });
  }
}

function copyTree(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const src = path.join(from, entry.name);
    const dest = path.join(to, entry.name);
    if (entry.isDirectory()) copyTree(src, dest);
    else fs.copyFileSync(src, dest);
  }
}

if (command === "source") {
  const outFile = args[0] || path.join(ROOT, "release", "MrRobot-Source.zip");
  fs.mkdirSync(path.dirname(path.resolve(outFile)), { recursive: true });
  if (fs.existsSync(outFile)) fs.rmSync(outFile);
  // git archive writes the committed tree only — no node_modules, no artifacts.
  execFileSync("git", ["archive", "--format=zip", `--output=${outFile}`, "HEAD"], { cwd: ROOT, stdio: "inherit" });
  console.log(`✓ source archive: ${outFile} (${(fs.statSync(outFile).size / 1024 / 1024).toFixed(2)} MB)`);
  process.exit(0);
}

if (command === "checksums") {
  const folder = args[0];
  if (!folder) fail("Usage: node scripts/package-release.mjs checksums <folder>");
  const files = fs.readdirSync(folder).filter((f) => f !== "SHA256SUMS.txt" && fs.statSync(path.join(folder, f)).isFile()).sort();
  const lines = files.map((f) => {
    const hash = crypto.createHash("sha256").update(fs.readFileSync(path.join(folder, f))).digest("hex");
    return `${hash}  ${f}`;
  });
  fs.writeFileSync(path.join(folder, "SHA256SUMS.txt"), lines.join("\n") + "\n", "utf8");
  console.log(`✓ SHA256SUMS.txt (${files.length} files)`);
  process.exit(0);
}

if (command === "bundle") {
  const [folder, notesFile, outFile] = args;
  if (!folder || !notesFile || !outFile) fail("Usage: node scripts/package-release.mjs bundle <folder> <notes.md> <out.zip>");
  const name = `MrRobot-by-Tanzir-v${version}`;
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "mrrobot-bundle-"));
  const root = path.join(work, name);
  fs.mkdirSync(path.join(root, "downloads"), { recursive: true });
  fs.mkdirSync(path.join(root, "source"), { recursive: true });
  for (const f of fs.readdirSync(folder)) {
    if (f === path.basename(outFile) || f === "SHA256SUMS.txt" || f === "START-HERE.md") continue;
    const src = path.join(folder, f);
    if (fs.statSync(src).isFile()) fs.copyFileSync(src, path.join(root, "downloads", f));
  }
  fs.copyFileSync(notesFile, path.join(root, "START-HERE.md"));
  const sourceZip = path.join(folder, "MrRobot-Source.zip");
  if (fs.existsSync(sourceZip)) {
    // Keep the bundle small: reference the source archive instead of unpacking it twice.
    fs.copyFileSync(sourceZip, path.join(root, "source", "MrRobot-Source.zip"));
  }
  const sums = path.join(folder, "SHA256SUMS.txt");
  if (fs.existsSync(sums)) fs.copyFileSync(sums, path.join(root, "downloads", "SHA256SUMS.txt"));
  zipDir(root, outFile);
  fs.rmSync(work, { recursive: true, force: true });
  console.log(`✓ all-platform bundle: ${outFile} (${(fs.statSync(outFile).size / 1024 / 1024).toFixed(2)} MB)`);
  process.exit(0);
}

fail(`Unknown command: ${command}`);

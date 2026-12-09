#!/usr/bin/env node
/*
 * Pre-publication check for a native release folder.
 *
 * Every platform artifact is opened and inspected — an APK must be a real
 * Android package with the Capacitor asset bundle inside, an EXE must start
 * with the MZ header, a DMG must carry its koly trailer, and so on. A release
 * that silently shipped an empty or mismatched file fails here instead of on
 * a user's phone.
 *
 * Usage: node scripts/verify-release.mjs <folder> [expected-version]
 *        (Android files are optional so a desktop-only run still passes.)
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const ROOT = path.resolve(import.meta.dirname, "..");
const dir = process.argv[2];
const expectedVersion = process.argv[3] || null;

if (!dir) {
  console.error("Usage: node scripts/verify-release.mjs <folder> [expected-version]");
  process.exit(2);
}

const folder = path.isAbsolute(dir) ? dir : path.resolve(ROOT, dir);
const problems = [];
const failures = [];
const require_ = (name) => {
  const file = path.join(folder, name);
  if (!fs.existsSync(file)) {
    failures.push(`missing: ${name}`);
    return null;
  }
  if (fs.statSync(file).size < 100) {
    failures.push(`empty: ${name}`);
    return null;
  }
  return file;
};
const check = (name, fn) => {
  const file = require_(name);
  if (!file) return;
  try {
    fn(file);
    problems.push(`verified ${name}`);
  } catch (err) {
    failures.push(`${name}: ${err.message}`);
  }
};

// --- Minimal zip reader (central directory only, no external dependency) ----
function zipEntries(file) {
  const buf = fs.readFileSync(file);
  let eocd = -1;
  for (let i = buf.length - 22; i >= 0 && i > buf.length - 66000; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error("not a zip archive (no end-of-central-directory)");
  const count = buf.readUInt16LE(eocd + 10);
  let offset = buf.readUInt32LE(eocd + 16);
  const entries = new Map();
  for (let i = 0; i < count; i++) {
    if (buf.readUInt32LE(offset) !== 0x02014b50) throw new Error("corrupt zip central directory");
    const method = buf.readUInt16LE(offset + 10);
    const compSize = buf.readUInt32LE(offset + 20);
    const nameLen = buf.readUInt16LE(offset + 28);
    const extraLen = buf.readUInt16LE(offset + 30);
    const commentLen = buf.readUInt16LE(offset + 32);
    const localOffset = buf.readUInt32LE(offset + 42);
    const name = buf.toString("utf8", offset + 46, offset + 46 + nameLen);
    entries.set(name, { method, compSize, localOffset });
    offset += 46 + nameLen + extraLen + commentLen;
  }
  return { buf, entries };
}

function readEntry(file, name) {
  const { buf, entries } = zipEntries(file);
  const entry = entries.get(name);
  if (!entry) throw new Error(`missing entry ${name}`);
  const local = entry.localOffset;
  if (buf.readUInt32LE(local) !== 0x04034b50) throw new Error(`bad local header for ${name}`);
  const nameLen = buf.readUInt16LE(local + 26);
  const extraLen = buf.readUInt16LE(local + 28);
  const start = local + 30 + nameLen + extraLen;
  const raw = buf.subarray(start, start + entry.compSize);
  return entry.method === 0 ? raw : zlib.inflateRawSync(raw);
}

const has = (names, predicate) => names.some(predicate);

// --- Core platform packages (always required) -------------------------------
check("MrRobot-Portable.exe", (f) => {
  const head = fs.readFileSync(f).subarray(0, 2).toString("latin1");
  if (head !== "MZ") throw new Error("not a Windows executable");
});

check("MrRobot-Setup.exe", (f) => {
  if (fs.readFileSync(f).subarray(0, 2).toString("latin1") !== "MZ") throw new Error("not a Windows executable");
});

check("MrRobot-Windows-x64.zip", (f) => {
  const names = [...zipEntries(f).entries.keys()];
  if (!has(names, (n) => /\.exe$/i.test(n))) throw new Error("no .exe inside");
});

for (const [name, arch] of [
  ["MrRobot-macOS-arm64.dmg", "arm64"],
  ["MrRobot-macOS-x64.dmg", "x64"],
]) {
  check(name, (f) => {
    const size = fs.statSync(f).size;
    const fd = fs.openSync(f, "r");
    const trailer = Buffer.alloc(4);
    fs.readSync(fd, trailer, 0, 4, size - 512);
    fs.closeSync(fd);
    if (trailer.toString("latin1") !== "koly") throw new Error(`no koly trailer (${arch})`);
  });
}

for (const [name, label] of [
  ["MrRobot-macOS-AppleSilicon.zip", "Apple Silicon"],
  ["MrRobot-macOS-Intel.zip", "Intel"],
]) {
  check(name, (f) => {
    const names = [...zipEntries(f).entries.keys()];
    if (!has(names, (n) => n.endsWith("Contents/Info.plist"))) throw new Error("Info.plist missing");
    // The executable name follows the Cargo binary, so accept any file directly
    // under Contents/MacOS/ that is not a helper bundle or a signature.
    const exe = names.find((n) => /^[^/]+\.app\/Contents\/MacOS\/[^/.]+$/.test(n));
    if (!exe) throw new Error(`no native binary in ${label} bundle`);
  });
}

check("MrRobot-Linux-x86_64.AppImage", (f) => {
  const head = fs.readFileSync(f).subarray(0, 4);
  if (head[0] !== 0x7f || head.toString("latin1", 1, 4) !== "ELF") throw new Error("not an ELF AppImage");
});

check("MrRobot-Linux-amd64.deb", (f) => {
  const head = fs.readFileSync(f).subarray(0, 8).toString("latin1");
  if (head !== "!<arch>\n") throw new Error("not a Debian archive");
});

check("MrRobot-Linux-x64.tar.gz", (f) => {
  const tar = zlib.gunzipSync(fs.readFileSync(f));
  // tar stores file names verbatim in 512-byte headers.
  const text = tar.toString("latin1");
  if (!text.includes("mrrobot-desktop")) throw new Error("native binary missing from tarball");
});

check("MrRobot-iOS.ipa", (f) => {
  const names = [...zipEntries(f).entries.keys()];
  if (!has(names, (n) => /^Payload\/[^/]+\.app\/Info\.plist$/.test(n))) throw new Error("IPA has no Info.plist");
  if (!has(names, (n) => /^Payload\/[^/]+\.app\/public\/index\.html$/.test(n))) throw new Error("IPA has no bundled web app");
  // CFBundleExecutable is "App" in the Capacitor project; accept that or any
  // other dot-free file sitting directly in the .app folder.
  if (!has(names, (n) => /^Payload\/[^/]+\.app\/[^/.]+$/.test(n))) throw new Error("IPA has no native executable");
});

check("MrRobot-iOS.xcarchive.zip", (f) => {
  const names = [...zipEntries(f).entries.keys()];
  if (!has(names, (n) => n.endsWith("Info.plist") && n.split("/").length === 2)) throw new Error("archive missing Info.plist");
  if (!has(names, (n) => n.endsWith("Products/Applications/App.app/App"))) throw new Error("archive missing built app");
});

check("MrRobot-Web.zip", (f) => {
  const names = [...zipEntries(f).entries.keys()];
  if (!names.includes("index.html")) throw new Error("web bundle has no index.html");
  if (!has(names, (n) => n.endsWith("dist/app.bundle.js"))) throw new Error("web bundle has no compiled app");
});

check("MrRobot-Source.zip", (f) => {
  const names = [...zipEntries(f).entries.keys()];
  if (!names.includes("package.json")) throw new Error("source bundle has no package.json");
  if (!names.includes("src-tauri/Cargo.toml") && !names.includes("desktop/src-tauri/Cargo.toml")) {
    throw new Error("source bundle has no desktop shell");
  }
  const forbidden = names.filter((n) =>
    n.split("/").some((part) => [".git", ".jj", "node_modules", "target"].includes(part))
  );
  if (forbidden.length) throw new Error(`source bundle contains ${forbidden[0]}`);
});

// --- Android package: rebuilt in CI only when the signing key is present ----
const apk = path.join(folder, "MrRobot.apk");
const aab = path.join(folder, "MrRobot.aab");
let androidChecked = 0;
if (fs.existsSync(apk)) {
  androidChecked++;
  check("MrRobot.apk", (f) => {
    const names = [...zipEntries(f).entries.keys()];
    for (const required of ["AndroidManifest.xml", "classes.dex"]) {
      if (!names.includes(required)) throw new Error(`APK missing ${required}`);
    }
    if (!has(names, (n) => n.endsWith("assets/public/index.html"))) throw new Error("APK missing bundled web app");
    if (!has(names, (n) => /^lib\/[^/]+\/libmrrobot_llama\.so$/.test(n))) throw new Error("APK missing native llama.cpp library");
    if (!has(names, (n) => n.startsWith("assets/public/"))) throw new Error("APK missing Capacitor assets");
    if (expectedVersion) {
      const meta = readEntry(f, "assets/public/version.json").toString("utf8");
      const version = JSON.parse(meta).version;
      if (version !== expectedVersion) throw new Error(`APK version ${version} != ${expectedVersion}`);
    }
  });
}
if (fs.existsSync(aab)) {
  androidChecked++;
  check("MrRobot.aab", (f) => {
    const names = [...zipEntries(f).entries.keys()];
    for (const required of ["BundleConfig.pb", "base/manifest/AndroidManifest.xml"]) {
      if (!names.includes(required)) throw new Error(`AAB missing ${required}`);
    }
    if (expectedVersion) {
      const meta = readEntry(f, "base/assets/public/version.json").toString("utf8");
      const version = JSON.parse(meta).version;
      if (version !== expectedVersion) throw new Error(`AAB version ${version} != ${expectedVersion}`);
    }
  });
}
if (!androidChecked) {
  problems.push("Android APK/AAB not part of this run (kept from the earlier signed build)");
}

for (const line of problems) console.log("  ok   " + line);
for (const line of failures) console.error("  FAIL " + line);

if (failures.length) {
  console.error(`\n✖ ${failures.length} release check(s) failed`);
  process.exit(1);
}
console.log(`\n✓ All present release artifacts verified (${problems.length} checks)`);

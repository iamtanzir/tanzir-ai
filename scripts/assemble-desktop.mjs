#!/usr/bin/env node
/*
 * Turns one platform's Tauri output into the release file names used by
 * release-all.yml, then verifies each file exists before CI uploads it.
 *
 *   node scripts/assemble-desktop.mjs <rust-target>
 *
 * Runs on that platform's own runner, so it may call platform tools
 * (signtool on Windows, ditto on macOS, tar on Linux).
 */
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const TARGET = process.argv[2];
if (!TARGET) {
  console.error("Usage: node scripts/assemble-desktop.mjs <rust-target>");
  process.exit(2);
}

const OUT = path.join(ROOT, "out");
const RELEASE = path.join(ROOT, "desktop", "src-tauri", "target", TARGET, "release");
fs.mkdirSync(OUT, { recursive: true });

const must = (dir, pattern) => {
  if (!fs.existsSync(dir)) throw new Error(`missing folder ${dir}`);
  const hit = fs.readdirSync(dir).find((f) => pattern.test(f));
  if (!hit) throw new Error(`no ${pattern} inside ${dir}`);
  return path.join(dir, hit);
};
const copy = (from, name) => {
  fs.copyFileSync(from, path.join(OUT, name));
  const mb = (fs.statSync(path.join(OUT, name)).size / 1024 / 1024).toFixed(2);
  console.log(`  ${name}  ${mb} MB`);
};

function zipFiles(entries, outName) {
  const staging = fs.mkdtempSync(path.join(os.tmpdir(), "mrrobot-zip-"));
  for (const [src, name] of entries) fs.copyFileSync(src, path.join(staging, name));
  const out = path.join(OUT, outName);
  if (fs.existsSync(out)) fs.rmSync(out);
  if (process.platform === "win32") {
    execFileSync("powershell", ["-NoProfile", "-Command",
      `Compress-Archive -Path '${staging}\\*' -DestinationPath '${out}' -CompressionLevel Optimal`]);
  } else {
    execFileSync("zip", ["-qry", out, "."], { cwd: staging });
  }
  fs.rmSync(staging, { recursive: true, force: true });
  console.log(`  ${outName}  ${(fs.statSync(out).size / 1024 / 1024).toFixed(2)} MB`);
}

switch (TARGET) {
  case "x86_64-pc-windows-msvc":
  case "x86_64-pc-windows-gnu": {
    const setup = must(path.join(RELEASE, "bundle", "nsis"), /\.exe$/i);
    const portable = path.join(RELEASE, "mrrobot-desktop.exe");
    if (!fs.existsSync(portable)) throw new Error("missing desktop binary");
    const thumbprint = process.env.WINDOWS_CERT_THUMBPRINT || "";
    copy(setup, "MrRobot-Setup.exe");
    copy(portable, "MrRobot-Portable.exe");
    if (thumbprint) {
      const kits = "C:/Program Files (x86)/Windows Kits/10/bin";
      const versions = fs.existsSync(kits) ? fs.readdirSync(kits).sort((a, b) => Number(a.split(".")[0]) - Number(b.split(".")[0])) : [];
      const signtool = versions.map((v) => path.join(kits, v, "x64", "signtool.exe")).filter((p) => fs.existsSync(p)).pop();
      if (!signtool) throw new Error("signtool not found");
      for (const f of ["MrRobot-Portable.exe", "MrRobot-Setup.exe"]) {
        execFileSync(signtool, ["sign", "/sha1", thumbprint, "/fd", "sha256", "/tr", "http://timestamp.digicert.com", "/td", "sha256", path.join(OUT, f)], { stdio: "inherit" });
        const status = execFileSync("powershell", ["-NoProfile", "-Command", `(Get-AuthenticodeSignature '${path.join(OUT, f)}').Status`]).toString().trim();
        console.log(`  signature ${f}: ${status}`);
        if (status !== "Valid") throw new Error(`signature not valid: ${f}`);
      }
    }
    zipFiles([[path.join(OUT, "MrRobot-Portable.exe"), "MrRobot.exe"]], "MrRobot-Windows-x64.zip");
    break;
  }
  case "aarch64-apple-darwin":
  case "x86_64-apple-darwin": {
    const arch = TARGET.startsWith("aarch64") ? "arm64" : "x64";
    const label = arch === "arm64" ? "AppleSilicon" : "Intel";
    const dmg = must(path.join(RELEASE, "bundle", "dmg"), /\.dmg$/i);
    copy(dmg, `MrRobot-macOS-${arch}.dmg`);
    // With only the dmg bundle requested, Tauri deletes the .app it created
    // while packaging (run 48275982131). Requesting the app bundle too keeps
    // it; if it is still missing, extract the .app back out of the DMG.
    const macosBundleDir = path.join(RELEASE, "bundle", "macos");
    let appDir = fs.existsSync(macosBundleDir)
      ? fs.readdirSync(macosBundleDir).find((f) => f.endsWith(".app"))
      : null;
    let extractedRoot = null;
    if (appDir) {
      appDir = path.join(macosBundleDir, appDir);
    } else {
      extractedRoot = fs.mkdtempSync(path.join(os.tmpdir(), "mrrobot-app-"));
      let mount = null;
      try {
        const plist = execFileSync("hdiutil", ["attach", "-nobrowse", "-readonly", "-plist", path.join(OUT, `MrRobot-macOS-${arch}.dmg`)]).toString();
        const hit = plist.match(/<key>mount-point<\/key>\s*<string>([^<]+)<\/string>/);
        if (!hit) throw new Error("could not find the DMG mount point");
        mount = hit[1];
        const appName = fs.readdirSync(mount).find((f) => f.endsWith(".app"));
        if (!appName) throw new Error("DMG contains no .app");
        appDir = path.join(extractedRoot, appName);
        execFileSync("ditto", [path.join(mount, appName), appDir]);
      } finally {
        if (mount) {
          try { execFileSync("hdiutil", ["detach", mount, "-force"]); } catch { /* already detached */ }
        }
      }
    }
    const macosExeDir = path.join(appDir, "Contents", "MacOS");
    if (!fs.existsSync(macosExeDir) || !fs.readdirSync(macosExeDir).length) {
      throw new Error("macOS bundle has no binary in Contents/MacOS");
    }
    const out = path.join(OUT, `MrRobot-macOS-${label}.zip`);
    if (fs.existsSync(out)) fs.rmSync(out);
    execFileSync("ditto", ["-c", "-k", "--keepParent", appDir, out]);
    console.log(`  MrRobot-macOS-${label}.zip  ${(fs.statSync(out).size / 1024 / 1024).toFixed(2)} MB`);
    const signed = Boolean(process.env.APPLE_CERTIFICATE || process.env.MATCH_SIGNING_IDENTITY);
    if (signed) {
      execFileSync("codesign", ["--verify", "--deep", "--strict", "--verbose=2", appDir], { stdio: "inherit" });
      // `codesign -dv` reports on stderr; the authority must be Developer ID.
      const dv = spawnSync("codesign", ["-dv", "--verbose=4", appDir], { encoding: "utf8" });
      const details = `${dv.stdout || ""}\n${dv.stderr || ""}`;
      if (!details.includes("Authority=Developer ID Application")) {
        throw new Error("codesign authority is not Developer ID Application");
      }
      console.log("  codesign: valid (Developer ID Application)");
      const notarized = Boolean(process.env.APPLE_ID && process.env.APPLE_PASSWORD && process.env.APPLE_TEAM_ID);
      if (notarized) {
        execFileSync("xcrun", ["stapler", "validate", appDir], { stdio: "inherit" });
        execFileSync("spctl", ["--assess", "--type", "execute", "-vv", appDir], { stdio: "inherit" });
        console.log("  notarization: staple valid, Gatekeeper accepts the app");
      }
    } else {
      console.log("  codesign: unsigned build (no signing secrets configured)");
    }
    if (extractedRoot) fs.rmSync(extractedRoot, { recursive: true, force: true });
    break;
  }
  case "x86_64-unknown-linux-gnu": {
    const appimage = must(path.join(RELEASE, "bundle", "appimage"), /\.AppImage$/i);
    const deb = must(path.join(RELEASE, "bundle", "deb"), /\.deb$/i);
    const binary = path.join(RELEASE, "mrrobot-desktop");
    if (!fs.existsSync(binary)) throw new Error("missing Linux binary");
    copy(appimage, "MrRobot-Linux-x86_64.AppImage");
    copy(deb, "MrRobot-Linux-amd64.deb");
    execFileSync("chmod", ["+x", path.join(OUT, "MrRobot-Linux-x86_64.AppImage")]);
    execFileSync("tar", ["czf", path.join(OUT, "MrRobot-Linux-x64.tar.gz"), "-C", RELEASE, "mrrobot-desktop"]);
    console.log(`  MrRobot-Linux-x64.tar.gz  ${(fs.statSync(path.join(OUT, "MrRobot-Linux-x64.tar.gz")).size / 1024 / 1024).toFixed(2)} MB`);
    break;
  }
  default:
    console.error(`Unsupported target: ${TARGET}`);
    process.exit(2);
}

const produced = fs.readdirSync(OUT).filter((f) => f !== "MrRobot-Web.zip" && f !== "MrRobot-Source.zip");
console.log(`\n✓ ${produced.length} package(s) for ${TARGET}: ${produced.join(", ")}`);

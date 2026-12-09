#!/usr/bin/env node
/*
 * Writes the release notes / START-HERE guide, describing each platform as
 * signed or unsigned based on the signing secrets the build ran with.
 *
 * Usage: node scripts/release-notes.mjs <out.md>
 * Environment: WINDOWS_SIGNED, MACOS_SIGNED, MACOS_NOTARIZED, IOS_SIGNED ("true"/"false")
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const out = process.argv[2];
if (!out) {
  console.error("Usage: node scripts/release-notes.mjs <out.md>");
  process.exit(2);
}

const flag = (name) => String(process.env[name] || "false").toLowerCase() === "true";
const win = flag("WINDOWS_SIGNED");
const mac = flag("MACOS_SIGNED");
const notarized = flag("MACOS_NOTARIZED");
const ios = flag("IOS_SIGNED");

const meta = JSON.parse(fs.readFileSync(path.join(ROOT, "version.json"), "utf8"));
const version = meta.version;

const windowsText = win
  ? "`MrRobot-Setup.exe` installs the app (and the WebView2 runtime if needed). `MrRobot-Portable.exe` runs without installing. Both are code-signed by the developer, so SmartScreen trusts them."
  : "`MrRobot-Setup.exe` installs the app (and the WebView2 runtime if needed). `MrRobot-Portable.exe` runs without installing. This build is not code-signed yet, so SmartScreen may ask you to choose More info → Run anyway.";

const macosText =
  mac && notarized
    ? "`MrRobot-macOS-arm64.dmg` is for Apple Silicon, `MrRobot-macOS-x64.dmg` for Intel. Drag Mr.Robot to Applications. Signed with Developer ID and notarized by Apple, so it opens normally."
    : mac
      ? "`MrRobot-macOS-arm64.dmg` is for Apple Silicon, `MrRobot-macOS-x64.dmg` for Intel. Drag Mr.Robot to Applications. Signed with Developer ID but not notarized, so the first launch may need right-click → Open."
      : "`MrRobot-macOS-arm64.dmg` is for Apple Silicon, `MrRobot-macOS-x64.dmg` for Intel. Drag Mr.Robot to Applications. This build is not signed yet, so the first launch needs right-click → Open. The plain `.zip` builds behave the same way.";

const iosText = ios
  ? "`MrRobot-iOS.ipa` is a signed build for the devices in the developer's provisioning profile. `MrRobot-iOS.xcarchive.zip` is the Xcode archive."
  : "`MrRobot-iOS.ipa` is an unsigned Capacitor app built from `MrRobot-iOS.xcarchive.zip`. Install it with AltStore or Sideloadly, which sign it with your own Apple ID. Or use Safari → Share → Add to Home Screen for the web app.";

const notes = `# Mr.Robot by Tanzir — v${version} — All Platform Builds

Bengali-first AI chat console. Developer: **Tanzir Ahmed** — https://github.com/iamtanzir

Licensed under GPL-3.0. Source and per-platform downloads are attached below.

## Install

- **Android (direct):** \`MrRobot.apk\` is the Capacitor build with the native llama.cpp engine. Allow installation from your browser. It also updates itself from GitHub releases, so future versions install over it. \`MrRobot.aab\` is the Google Play bundle.
- **iPhone/iPad:** ${iosText}
- **Windows 10/11 x64:** ${windowsText}
- **macOS:** ${macosText}
- **Linux x64:** run \`MrRobot-Linux-x86_64.AppImage\` (mark it executable first), or install \`MrRobot-Linux-amd64.deb\` on Debian/Ubuntu. The tarball needs the GTK/WebKit libraries installed.
- **Web / PWA:** \`MrRobot-Web.zip\` is the static site — unzip it behind any web server, or use the hosted app.

## Good to know

- Everything is local-first: API keys and chat history stay on the device. FLM Free works with no key at all.
- Offline AI runs on-device with GGUF models. Download them inside Settings → Offline AI.
- \`SHA256SUMS.txt\` lets you verify every download.
- \`MrRobot-All-Platform-Builds.zip\` contains this guide, every package and the source, mirroring this page.

_Release automation compiles on each platform's own runner and verifies package contents, signatures and checksums. That is not physical-device testing or store certification._
`;

fs.writeFileSync(out, notes, "utf8");
console.log(notes);

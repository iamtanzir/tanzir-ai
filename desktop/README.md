# Mr.Robot desktop app (Windows / Linux / macOS)

A [Tauri 2](https://v2.tauri.app/) shell around the same web app in `dist/`.
The UI is the single source of truth: run `npm run build` in the repo root
first, then build the desktop bundle.

## Requirements

- Rust (stable) + Cargo
- Node.js 18+ (only to build the web assets)
- Platform toolchain:
  - **Windows**: WebView2 runtime (preinstalled on Windows 10/11) and a linker.
    MSVC is the default, but the GNU toolchain also works:
    `rustup default stable-x86_64-pc-windows-gnu` plus a `windres` (the Android
    NDK ships `llvm-windres.exe`; copy it as `windres.exe` into a folder on
    `PATH`).
  - **Linux**: `libwebkit2gtk-4.1-dev`, `build-essential`, `libssl-dev`,
    `libayatana-appindicator3-dev`, `librsvg2-dev`.
  - **macOS**: Xcode command line tools.

## Build

```powershell
# 1. Web assets (repo root)
npm run build

# 2. Native bundle for this OS
cd desktop/src-tauri
npx tauri build --bundles nsis        # Windows installer + app binary
npx tauri build --bundles app,dmg       # macOS .app and .dmg (dmg-only deletes the .app)
npx tauri build --bundles appimage,deb  # Linux
```

Output lands in `desktop/src-tauri/target/<rust-target>/release/` (the raw
binary is `mrrobot-desktop.exe` on Windows, `mrrobot-desktop` elsewhere) and
in `release/bundle/<nsis|dmg|appimage|deb>/`.

## Turning a local build into release files

`scripts/assemble-desktop.mjs` copies each bundle to the exact file names the
release page expects, so all platforms look alike:

```powershell
node scripts/assemble-desktop.mjs x86_64-pc-windows-msvc
node scripts/assemble-desktop.mjs aarch64-apple-darwin
node scripts/assemble-desktop.mjs x86_64-apple-darwin
node scripts/assemble-desktop.mjs x86_64-unknown-linux-gnu
```

| Platform | Files written to `out/` |
|---|---|
| Windows | `MrRobot-Setup.exe`, `MrRobot-Portable.exe`, `MrRobot-Windows-x64.zip` |
| macOS | `MrRobot-macOS-arm64.dmg` + `MrRobot-macOS-AppleSilicon.zip` (or the Intel pair) |
| Linux | `MrRobot-Linux-x86_64.AppImage`, `MrRobot-Linux-amd64.deb`, `MrRobot-Linux-x64.tar.gz` |

Run `node scripts/verify-release.mjs out <version>` afterwards: it opens every
archive and fails if a package is empty, corrupt or built from another version.

## Signing (optional, read by CI)

- **Windows:** `WINDOWS_CERTIFICATE` (base64 PFX) + `WINDOWS_CERTIFICATE_PASSWORD`.
  The workflow imports it, signs the installer and portable EXE, then checks
  the signature with `Get-AuthenticodeSignature`.
- **macOS / iOS (preferred):** fastlane `match` — set `APPLE_TEAM_ID`,
  `MATCH_GIT_URL`, `MATCH_PASSWORD` (certificates repo) and CI installs the
  Developer ID / App Store certificates read-only. Setup guide:
  [`docs/SIGNING.md`](../docs/SIGNING.md). For notarization also set
  `APPLE_ID` + `APPLE_PASSWORD` (app-specific password).
- **macOS (legacy manual):** `APPLE_CERTIFICATE`, `APPLE_CERTIFICATE_PASSWORD`,
  `APPLE_SIGNING_IDENTITY`. Unsigned builds still produce a working DMG that
  opens with right-click → Open when no signing secrets are set. Creating the
  certificate (CSR → Developer ID Application cert → `.p12` export → base64)
  is documented step-by-step in [`docs/SIGNING.md`](../docs/SIGNING.md) (Path A).

## What works on desktop

- The full web app UI and all online providers.
- Offline AI in the browser engine (WebLLM + WebGPU) where WebView2/WebKitGTK
  supports WebGPU.
- GGUF models are **not** executed by this desktop shell yet; the PC model list
  in Settings links to Hugging Face. The Android app is the fully offline
  native build (llama.cpp).

# Mr.Robot desktop app (Windows / Linux / macOS)

A [Tauri 2](https://v2.tauri.app/) shell around the same web app in `dist/`.
The UI is the single source of truth: run `npm run build` in the repo root
first, then build the desktop binary.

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

# 2. Desktop binary
cd desktop/src-tauri
cargo build --release
```

The binary is written to `desktop/src-tauri/target/release/` (`mrrobot-desktop.exe`
on Windows).

Installers (`msi`/`nsis` on Windows, `deb`/`appimage` on Linux, `dmg` on macOS)
need the Tauri CLI:

```powershell
npm install -g @tauri-apps/cli
cd desktop/src-tauri
tauri build
```

## What works on desktop

- The full web app UI and all online providers.
- Offline AI in the browser engine (WebLLM + WebGPU) where WebView2/WebKitGTK
  supports WebGPU.
- GGUF models are **not** executed by this desktop shell yet; the PC model list
  in Settings links to Hugging Face. Adding llama.cpp as a Tauri sidecar is the
  next step for fully offline GGUF chat on PC.

# Mr.Robot mobile app (Android)

The same app, packaged as an installable Android app with **Capacitor**. The
web app stays the single source of truth: `npm run build` produces `dist/`,
Capacitor copies it into the Android project, and Gradle builds the APK.

**Download the latest APK:**
https://iamtanzir.github.io/tanzir-ai/downloads/MrRobot.apk

## One-time setup

Requirements:

- Node.js 18+
- JDK 21 (Capacitor 8+ requires it; e.g. `C:\Users\User\AppData\Local\Temp\opencode\jdk21\...`)
- Android SDK (platform 35 + build-tools), e.g. `%LOCALAPPDATA%\Android\Sdk`
- Android NDK `28.2.13676358` and CMake `3.22.1` (needed to compile llama.cpp)

```powershell
npm install
npm run native:fetch     # once: download pinned llama.cpp sources (~200 MB)
npx cap add android      # creates android/ (already in the repo after this release)
```

## Build an APK

```powershell
# 1. Build the web app
npm run build

# 2. Copy web assets + plugins into the Android project
npx cap sync android

# 3. Build the debug APK
$env:JAVA_HOME = "C:\Users\User\AppData\Local\Temp\opencode\jdk21\jdk-21.0.x+..."
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
cd android
.\gradlew.bat assembleDebug
```

The APK is written to:

```
android/app/build/outputs/apk/debug/app-debug.apk
```

Debug builds are for local testing only (no in-app updates, different
signature). Use the signed release build for real devices.

### Build without a local Android setup

Push a `v*` tag or run the **Build Android APK** workflow from the Actions tab;
the debug APK is uploaded as the `mr-robot-debug-apk` artifact.

## Release build (signed)

The distributed APK is a **release** build signed with a real keystore, which is
why Android no longer shows it as an unverified debug app.

Signing lives outside the repo:

```
C:\Users\User\.android-keys\mrrobot-release.jks   # keystore (BACK THIS UP)
android/keystore.properties                        # passwords (gitignored)
```

```powershell
.\gradlew.bat assembleRelease
```

Output: `android/app/build/outputs/apk/release/app-release.apk`.

Rules:

- **The APK in `downloads/MrRobot.apk` must be rebuilt for every version bump.**
  The in-app updater downloads that file; if it is stale, Android reports
  "App not installed".
- **Never lose the keystore or its password.** Android only installs an update
  when it is signed with the same key, so a lost keystore means every user must
  uninstall and reinstall.
- Version comes from `version.json` (`versionCode = major*10000 + minor*100 +
  patch`), so always run `npm run bump` before building a release.
- The old debug-signed APK cannot be updated in place. Uninstall it once, then
  install the release APK.

## In-app updates

The Android app checks `https://iamtanzir.github.io/tanzir-ai/version.json`.
When a newer version exists it downloads
`https://iamtanzir.github.io/tanzir-ai/downloads/MrRobot.apk` automatically and
opens Android's installer.

Android does not allow a normal app to install silently: the user confirms once
in the system installer ("Install / Update"). That confirmation cannot be
removed without device-owner privileges.

If Android shows a Play Protect warning for the sideloaded APK, tap **More
details → Install anyway**, or temporarily turn off Play Protect scanning in
the Play Store. This warning appears for every app not distributed through Play
and is not caused by a virus.

## Offline AI inside the app

The APK contains a **native AI engine** (`llama.cpp`, compiled for `arm64-v8a`
and `x86_64`), so Android does not need WebGPU for on-device chat. The model
file is downloaded once and kept in the app's private storage.

1. Open **Settings → Offline AI — built into the app (native)**.
2. Pick a model from the live **Hugging Face (LlamaPal)** catalog and download
   it once (Wi-Fi recommended; sizes are shown per file).
3. Tap **Use**, then chat with **Offline AI (on-device, native)** — no internet.

The catalog is fetched from `huggingface.co/api` (`author=LlamaPal`, GGUF chat
models only, cached for 6 hours). New models in the organisation therefore
appear without an app update. When Hugging Face cannot be reached, three
curated models stay available as a fallback:

| Model | Size | Notes |
|---|---|---|
| SmolLM2 360M Q4_K_M | ~258 MB | fastest, smallest answers |
| Qwen2.5 0.5B Q4_K_M | ~469 MB | good Bangla + English mix |
| Llama 3.2 1B Q4_K_M | ~770 MB | smartest, needs ~5 GB RAM |

Notes:

- The model runs on the CPU with llama.cpp; no server, no analytics, no network
  after the download. **Test AI** in the same screen proves the engine works.
- Anything with ~3 GB free RAM runs the 360M model; the 1B model needs a phone
  with roughly 5 GB of RAM.
- Models are stored in `filesDir/models` inside the app's private storage.
  Uninstalling the app (or clearing app storage) removes them.
- The **browser** build keeps using WebLLM + WebGPU for offline AI. That path
  needs Chrome/Edge 121+ and is unchanged.

### Native build prerequisites

The llama.cpp sources are ~200 MB and are **not** committed. Fetch them once:

```powershell
npm run native:fetch      # downloads llama.cpp v1.1.1 into android/.../cpp/third_party
```

Then the normal Gradle build compiles the native library automatically
(NDK 28.2.13676358 + CMake 3.22.1 are required and already installed here).


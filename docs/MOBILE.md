# Mr.Robot mobile app (Android)

The same app, packaged as an installable Android app with **Capacitor**. The
web app stays the single source of truth: `npm run build` produces `dist/`,
Capacitor copies it into the Android project, and Gradle builds the APK.

**Download the latest APK:**
https://iamtanzir.github.io/tanzir-ai/downloads/MrRobot.apk

## One-time setup

Requirements:

- Node.js 18+
- JDK 21 (Capacitor 8 requires it; e.g. `C:\Users\User\AppData\Local\Temp\opencode\jdk21\...`)
- Android SDK (platform 35 + build-tools), e.g. `%LOCALAPPDATA%\Android\Sdk`

```powershell
npm install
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

The offline model hub is included in the APK. After installing:

1. Open **Settings → Offline AI models**.
2. Download a model once (Wi-Fi recommended).
3. Chat with **Offline AI (on-device)** with no internet.

WebGPU is required by the WebLLM runtime. Android System WebView / Chrome
121+ on Android provides it; on very old devices the app shows a clear message
instead of failing silently.

Model files live inside the app's WebView storage. Uninstalling the app removes
them; clearing app storage also removes them.

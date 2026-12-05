# Mr.Robot mobile app (Android)

The same app, packaged as an installable Android app with **Capacitor**. The
web app stays the single source of truth: `npm run build` produces `dist/`,
Capacitor copies it into the Android project, and Gradle builds the APK.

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

Install it on a phone with `adb install -r app-debug.apk` (or copy the file to
the phone and open it, allowing "install unknown apps").

### Build without a local Android setup

Push a `v*` tag or run the **Build Android APK** workflow from the Actions tab;
the debug APK is uploaded as the `mr-robot-debug-apk` artifact.

## Release build

```powershell
.\gradlew.bat assembleRelease
```

A release build needs a signing keystore (`android/keystore.properties` +
`build.gradle` signing config). Keep the keystore out of git.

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

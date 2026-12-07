# 📱 Google Play Store — upload guide

> Uploading to **other stores too** (Amazon, Samsung, Huawei, F-Droid,
> APKPure…)? Start from [`store/STORES.md`](store/STORES.md) — per-store
> file choices and steps, same release files.

Everything technical is already prepared. The only steps that **only you**
can do are the Google-account ones (developer account, payment, identity
verification) — the app bundle, permissions and policy answers below are
done.

## What to upload

- **File:** `MrRobot.aab` from the GitHub release (same release page as the APK).
- It is built with the `play` flavor (`gradlew bundlePlayRelease`):
  - **No `REQUEST_INSTALL_PACKAGES` permission** — Play forbids apps that
    install APKs from inside. Updates for Play installs go through the
    Play Store automatically (by the app's installer-source check).
  - Signed with the project's release key → enroll in **Play App Signing**
    when uploading, Google keeps the final signing key.
- Because the app then comes from Google Play, Play Protect shows **no
  "unknown app / virus scan" warning** — that warning only appears for
  APKs sideloaded from outside the store.

Rebuild it any time with:

```powershell
cd android
.\gradlew.bat bundlePlayRelease --no-daemon
# output: app/build/outputs/bundle/playRelease/app-play-release.aab
```

## One-time account steps (yours only)

1. [Google Play Console](https://play.google.com/console) → create a
   **Personal** developer account (one-off US$25), complete identity
   verification and the payments profile.
2. **Create app** → name: `Mr.Robot by Tanzir`, language: English,
   category: **Productivity**, type: **Free**.
3. **Production release** → upload `MrRobot.aab`, enroll in Play App Signing.
4. Fill the policies below, submit for review (first review can take a few days).

## Store listing

- **Short description (80 chars):**
  `Free AI chat: offline on-device models + 30 free providers. Bengali-first.`
- **Long description:** copy the *Highlights* section from `README.md`.
- **Screenshots:** use the images in `docs/` (chat, providers, settings).
- **Feature graphic:** `docs/banner.svg` exported to 1024×500 PNG.
- **App icon:** `android/app/src/main/res/mipmap-*/ic_launcher*.png` (512×512 version).

## Policy answers (copy these)

**Data safety**

- Data collected by the developer: **None.** No account, no analytics, no ads.
- Data sent off-device *at the user's own direction*: chat prompts and the
  user's own API keys are sent only to the provider **the user selects**
  (e.g. OpenAI, Gemini, FLM Free). API keys and chat history are stored
  **only on the device** and are never sent to the developer.
- Offline models run fully on-device; nothing leaves the phone.
- Encryption: **Yes** (HTTPS/TLS for all network traffic).
- Data deletion: users can delete every chat and key inside the app;
  nothing is held server-side to delete.

**Content rating questionnaire**

- Violence / sexual content / profanity / gambling / controlled substances: **No**
- Users can generate content (AI chat replies): **Yes**
- Social features / location sharing / purchases: **No**
- Target audience: **18 and over** (avoids Families policy requirements)

**Declarations**

- Ads: **No**
- News app: **No**
- Foreground service (`dataSync`): used only for **user-initiated model
  downloads** (Settings → Offline AI → Download), so models keep
  downloading with the screen off. Stop/cancel controls are in-app.
- Privacy policy URL: https://iamtanzir.github.io/tanzir-ai/privacy.html

**Permissions in the Play build** (minimal on purpose)

| Permission | Why |
|---|---|
| `INTERNET` | User-chosen AI providers, model/product downloads |
| `POST_NOTIFICATIONS` | Download progress/completion notices |
| `FOREGROUND_SERVICE` + `..._DATA_SYNC` | User-initiated model downloads in background |
| `WAKE_LOCK` | Keeps the CPU during those downloads |

No camera, microphone, location, contacts or storage permissions.

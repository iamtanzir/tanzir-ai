# 📦 All stores — upload guide

Every release on the [Releases page](https://github.com/iamtanzir/tanzir-ai/releases)
carries the same two files. Pick the version (tag), download the file for
the store you are uploading to — nothing is renamed per store:

| Release file | Upload to |
|---|---|
| `MrRobot.aab` | Google Play · Amazon Appstore |
| `MrRobot.apk` (universal, arm64 + x86_64) | Samsung Galaxy Store · Huawei AppGallery · APKPure · Uptodown · Aptoide · direct download |
| Git tag / source | F-Droid family (IzzyOnDroid builds from the release APK; see below) |

Latest-version direct links (always current, no version number needed):

- APK: https://github.com/iamtanzir/tanzir-ai/releases/latest/download/MrRobot.apk
- AAB (Play/Amazon): https://github.com/iamtanzir/tanzir-ai/releases/latest/download/MrRobot.aab

Copy-paste listing texts: `store/listing-short.txt` /
`store/listing-long.txt`. Privacy policy (required by most stores):
https://iamtanzir.github.io/tanzir-ai/privacy.html
Screenshots + banner: `docs/` in this repo.

---

## 1. Google Play (primary)

See **[PLAY_STORE.md](../PLAY_STORE.md)** — upload `MrRobot.aab`, enroll in
Play App Signing. Free-account steps, data-safety answers and content-rating
answers are already written there. This is the only store where updates
arrive silently with no “virus scan” prompt.

## 2. Amazon Appstore

1. https://developer.amazon.com/apps-and-games → create a (free) developer account.
2. **Add a new app** → upload `MrRobot.aab` (AAB accepted) or `MrRobot.apk`.
3. Fill the listing from `listing-short.txt` / `listing-long.txt`; category:
   Productivity. Privacy policy URL above.
4. Content rating: complete the questionnaire (no violence etc.; user-generated
   AI chat content = yes). Submit for certification (usually a few days).
5. Monetization (optional): Amazon IAP or Amazon Ads. Audience is mostly
   Amazon devices/US-EU tablets.

## 3. Samsung Galaxy Store

1. https://seller.samsungapps.com → free Samsung seller account (ID verification).
2. **Add new application** → upload `MrRobot.apk` (universal APK accepted).
3. Listing texts as above; category Productivity. Privacy policy URL above.
4. Certification review (can take several days). Audience: Samsung phones only.
5. Monetization (optional): Samsung IAP / ads.

## 4. Huawei AppGallery

1. https://developer.huawei.com → AppGallery Connect, free developer account
   (identity verification required).
2. **Create app** → upload `MrRobot.apk`.
3. Listing texts as above; privacy policy URL is mandatory.
4. Review is strict about permissions — the Play build already declares only
   INTERNET, notifications, foreground-service dataSync and wake lock.
5. Monetization (optional): Huawei Ads / IAP. Strong in some regions, weaker
   in Bangladesh.

## 5. F-Droid / IzzyOnDroid (open-source stores)

The app is GPL-3.0, so it qualifies.

- **IzzyOnDroid (recommended here):** accepts the release APK binary from
  GitHub. Submit via https://gitlab.com/IzzyOnDroid/apprave — the fastlane
  metadata in `metadata/ai.tanzir.mrrobot/` at repo root is ready to copy.
- **Official f-droid.org:** builds must work **offline** from source.
  Our build currently downloads llama.cpp during the build
  (`scripts/fetch-llama-cpp.mjs`), which f-droid.org's network-isolated
  builder rejects. Official submission therefore needs the llama.cpp
  sources vendored into the source tarball first (future work; the
  metadata in this repo is ready for that day).
- No per-download payment exists on F-Droid; income there = donations via
  the support link in the listing.

## 6. APKPure / Uptodown / Aptoide (APK mirrors)

1. APKPure: https://developer.apkpure.com → upload `MrRobot.apk` per version.
2. Uptodown: https://www.uptodown.com/developers → upload `MrRobot.apk`.
3. Aptoide: create your own store at https://www.aptoide.com → upload the APK.
4. These are discovery mirrors — no meaningful per-download income. Installs
   from them are ordinary sideloads, so Android may still show its scan
   prompt on some devices.

## Updating every store for a new version

1. Pick the release tag on the Releases page → download `MrRobot.apk` /
   `MrRobot.aab` of exactly that version.
2. In each console: **Release / Production → Create new release (or
   “Add new version”) → upload the file.** Version codes increase with
   every release (101xx), so consoles accept them as upgrades.
3. F-Droid family: bump `metadata/.../changelogs/<versionCode>.txt` and let
   the repo pipeline resync (IzzyOnDroid), or open the submission MR update.

## Money — honest summary

No store pays per download (Play included). Income comes from ads,
in-app purchases/subscriptions, donations, or selling a Pro build/license
directly (e.g. Gumroad/Stripe, or manual bKash activation). Stores above
support ads/IAP except F-Droid (donations only) and the mirrors (none).

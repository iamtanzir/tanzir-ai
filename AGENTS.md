# Project instructions

## Emoji rule (permanent)

**Never use the sparkle emoji (U+2728) anywhere in this project** — not in the
app UI, README, docs, release notes, changelog, store listings, commit
messages, or any other file. This was removed project-wide on purpose;
do not reintroduce it, and do not quote the character here either.
`scripts/check-no-sparkle.mjs` scans every tracked file and fails
`npm run build` if it ever comes back.

## Standing repo rules

- **README carries no version number.** Versions live in GitHub tags /
  releases (branch/tag switcher). Badges must stay dynamic (latest-release
  badges), never hardcoded numbers. `scripts/check-versions.js` enforces this.
- **No Deploy section in README.** Hosting/deploy details belong in
  `PLAY_STORE.md` / `store/STORES.md`, not the README.
- **Releases section stays at the top of the README.**
- Batch fixes into single releases — do not bump the version for every
  small fix; docs-only changes ride along without a bump.

## Release cadence (permanent)

`Encrypted-DNS` is the standard for this account: work lands as ordinary
commits, and one version tag marks a finished batch. MrRobot must follow
the same rule.

- **A version number is a shipped release, not a build.** Bump only when a
  batch of user-facing work is ready to ship with binaries for every
  platform. Never bump for one small fix, a typo, a docs edit, a
  dependency/config tweak or a single provider URL change.
- **Fixes accumulate on `main`.** Ship them together: one bump, one
  CHANGELOG entry, one tag, one release, then all platform builds.
- **Web-only fix that must reach users before the next release:** run
  `node scripts/bump-cache.js` (or `npm run cache:bump`), rebuild, push.
  This refreshes the service-worker cache with **no** version change, no
  "new version" popup and no store upload.
- **12-hour minimum between tags**, and at least two commits since the
  last tag. `scripts/bump-version.js` enforces both; `--force` is allowed
  only for a genuine security/crash hotfix or one deliberately large
  release.
- **Never raise the version number just to re-ship a fix.** If a release
  that shipped today turns out broken, fix forward on `main` and replace
  that release's binaries under the **same** version/tag (rebuild, then
  `gh release upload --clobber` for APK/AAB, delete + re-run
  `release-all.yml` for the same tag for the other platforms). A new
  number is only for a new batch — the count must not grow because of one
  fix. (Learned 08 Dec 2026: a visual model-hub bug briefly got a same-day
  1.1.46 bump; it was undone and fixed inside v1.1.45 instead.)
- Commit messages carry the change; they must not imply a version bump.
  Users see version changes only in GitHub tags/releases and in the app's
  update note when a release actually ships.
- When in doubt: if the update note would read like a bug-fix list for
  today's work, it is not a release yet — keep committing.

## All-platform release pipeline (permanent)

Every release attaches a real native package per platform, built on that
platform's own runner — never one web wrapper pretending to be several:

| Platform | Artifact |
|---|---|
| Android direct | `MrRobot.apk` (Capacitor + native llama.cpp, in-app updates) |
| Android Play | `MrRobot.aab` |
| Windows | `MrRobot-Setup.exe`, `MrRobot-Portable.exe`, `MrRobot-Windows-x64.zip` |
| Linux | `MrRobot-Linux-x86_64.AppImage`, `MrRobot-Linux-amd64.deb`, `MrRobot-Linux-x64.tar.gz` |
| macOS | `MrRobot-macOS-arm64.dmg`, `MrRobot-macOS-x64.dmg`, plus `MrRobot-macOS-AppleSilicon.zip` / `MrRobot-macOS-Intel.zip` |
| iOS | unsigned `MrRobot-iOS.ipa` + `MrRobot-iOS.xcarchive.zip` |
| Web / source | `MrRobot-Web.zip`, `MrRobot-Source.zip` |
| Convenience | `START-HERE.md`, `SHA256SUMS.txt`, `MrRobot-All-Platform-Builds.zip` |

- The build matrix lives in `.github/workflows/release-all.yml` and runs per
  OS: NSIS on Windows, DMG on macOS (both architectures), AppImage + DEB on
  Linux, Xcode archive → IPA on macOS, Capacitor → APK/AAB on Linux.
- `scripts/verify-release.mjs` must pass before publishing: it opens every
  archive and checks real contents (Android manifest + `classes.dex` +
  `libmrrobot_llama.so`, PE `MZ` header, DMG `koly` trailer, ELF AppImage,
  `!<arch>` deb, IPA `.app/App`, bundled web assets, version match).
- `scripts/assemble-desktop.mjs` renames each Tauri bundle to the release
  names above and verifies signatures when certificates are configured.
- `scripts/package-release.mjs` writes `SHA256SUMS.txt`, the clean source
  archive (`git archive HEAD`) and the all-platform bundle.
- Apple signing is opt-in via fastlane `match` (`fastlane/Fastfile`, secrets
  `APPLE_TEAM_ID` + `MATCH_GIT_URL` + `MATCH_PASSWORD`, setup in
  `docs/SIGNING.md`): CI installs certificates read-only from the private
  certs repo and signs macOS/iOS. Without those secrets builds stay unsigned.
  Never apply empty `APPLE_*` variables — Tauri treats empty as configured
  and fails codesign import; unset them (see release-all.yml).
- Published release assets are the source of truth for downloads. Never add
  a separate hosted mirror of a binary that the release already carries.
- After a signed local Android build, refresh **both** copies together:
  `downloads/MrRobot.apk` + `downloads/MrRobot.aab` are committed because
  GitHub Pages serves them to the in-app updater, and the same two files are
  uploaded to the release. A release whose `downloads/` files are stale will
  offer Android users the old build.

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

## Design workflow (Impeccable — permanent)

Design work in this repo follows the Impeccable skill installed at
`.opencode/skills/impeccable/` (Apache-2.0, pbakaus/impeccable). It is
available to every future session in this project.

- **Source of truth:** `PRODUCT.md` (product truth) and `DESIGN.md`
  (incumbent visual system) at the repo root. Read both before any UI
  change; keep them updated when the system changes.
- **Before UI edits:** load the relevant playbook from
  `.opencode/skills/impeccable/reference/` (craft-floor is mandatory
  reading before editing UI) and design within the documented tokens —
  accent-driven colour, Noto Sans Bengali first in every font stack,
  glass recipes with perf-lite/reduced-motion off-ramps.
- **After UI edits:** run the deterministic detector on changed files
  (`.opencode/skills/impeccable/scripts/impeccable.cmd detect <files>`)
  and fix findings before calling the work done; use `critique` for a
  scored UX review and `audit` for accessibility/performance/responsive
  checks on larger changes. Detector findings that are intentional brand
  decisions (e.g. micro-labels, brand gradient) get an ignore comment or
  `.impeccable/critique/ignore.md` entry with a reason — never silence
  them wholesale.
- **Deploy guardrail:** UI changes still ship through the normal channels
  (web push → Pages, mobile/PC → release workflow); Impeccable changes
  nothing about the hosting formula above.

## Hosting / deploy formula (fixed — verified 10 Dec 2026, do not break)

Three independent channels; pushing code never auto-builds mobile/PC:

- **Web — GitHub Pages (primary):** branch deploy from the repo root on push
  to `main`. No build step; serves root files + `dist/` + `downloads/`.
- **Web — Cloudflare Worker `ai` (Workers Builds):** the dashboard build
  runs `npm run build`, then `npx wrangler deploy`. `wrangler.toml` at the
  repo root is authoritative and MUST stay:
  - `name = "ai"` with a current `compatibility_date`.
  - `[assets] directory = "./dist"` — **never `"."`**: the repo root
    contains `downloads/MrRobot.apk` (39 MiB), over the 25 MiB Workers
    per-asset limit; deploying the root fails every build since the APK
    grew past the limit (ML Kit, 09 Dec 2026).
  - **No `binding = "ASSETS"`** — assets-only workers reject bindings
    ("Cannot use assets with a binding in an assets-only Worker"). Add a
    binding only together with a real `main` worker script.
  - Before pushing hosting changes, verify: `npx wrangler deploy --dry-run`
    passes (reads the dist files, checks sizes), and no file in `dist/`
    exceeds 25 MiB.
- **Web — Vercel (optional):** `vercel.json` (build `npm run build`, output
  `dist/`, `api/` functions) for manual CLI deploys. A failing Vercel check
  with a green clean-tree build (`npm ci && npm run build` in a fresh copy)
  is a dashboard/integration issue — read the deployment log (Details link,
  or `vercel inspect <id> --logs` with a token) before changing repo code.
- **Mobile + PC:** manual `gh workflow run release-all.yml -f tag=<tag>`
  only (see pipeline section above). The Android test-APK workflow is
  tag/manual only. The monthly model-catalog sync is the only scheduled
  workflow.

Instant same-second check failures with no annotations are external
trigger-level failures (Cloudflare/Vercel side), not code — confirm via
the dashboard build log before touching repo code for them. (Learned
09–10 Dec 2026: Workers Builds failed on consecutive commits while
Actions/Pages/local builds were all green; root cause was the assets
directory above, and the fix verified with a wrangler dry-run.)

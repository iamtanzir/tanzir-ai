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
- **Big system changes DO get a new version (owner rule, 14 Dec 2026).**
  New engine capabilities (vision, voice, sidecar), major behavior
  changes (device tiers, persona system, preset catalog), or a batch
  that materially changes how offline models run/feel = bump and ship
  as the next version with one CHANGELOG entry and one tag. Small fixes
  still ride the current version via same-tag clobber. When in doubt
  between "fix" and "system change", ask which files/systems changed:
  engine, hub logic, provider system or UX flow = version; copy, color,
  typo, single URL = no bump.

## Mistakes ledger (permanent — never repeat)

Hard-won lessons, 09–14 Dec 2026. Check here before building/uploading.

- **Version churn (21 Dec 2026).** Five tags went out in one day
  (v1.1.49 → v1.1.53) by repeatedly forcing the cadence guard; every tag
  paid for a full all-platform CI run. Owner feedback: this is the exact
  churn the cadence rule exists to stop. Prevention is mechanical:
  `scripts/bump-version.js` now refuses `--force` when any tag was
  created in the last 24h unless `RELEASE_FORCE_OWNER=1` is set (only
  after the owner explicitly asks for a release). Batch work on the
  current version; refresh binaries of the same version for small fixes.
  Owner rule: the owner decides every version bump. If a change truly
  cannot reach users without a new version (e.g. something delivered
  through the updater), do NOT bump: note it and ask the owner.
- **JAVA_HOME does not persist across tool shells.** Every shell that
  runs Gradle MUST set `$env:JAVA_HOME` + `$env:ANDROID_HOME` at the top
  and verify `java.exe` exists first. Windows Temp wipes can delete the
  JDK between sessions — if `java.exe` is missing, re-download Temurin 21
  to `jdk21\jdk-21.0.13.1+2` (already set as a User env var as a floor).
- **Incremental Gradle can silently pack stale web assets.** After any JS
  change, prove freshness: unzip the built APK and grep the bundle for
  the new symbol before committing `downloads/`. If missing → `gradlew
  clean` rebuild. (Learned: tier code absent from a "successful" build.)
- **GitHub asset uploads fail transiently** (HTTP2 body-length, 404).
  Upload assets **one file per call with 3 retries + backoff**, then
  verify the release asset count AND per-asset digests against
  SHA256SUMS. Never batch-upload APK+AAB and trust exit codes alone.
- **Release assets can partially disappear** (16/19 seen once). Always
  end a release cycle with `gh release view --json assets` count check.
- **Empty `APPLE_*` env vars are "configured" to Tauri** and break
  codesign import. Unset every empty one before `tauri build`
  (see release-all.yml).
- **CSS `color-mix()` breaks pre-2023 WebViews** (whole background
  invalid). Use translucent surface tokens instead.
- **Strict CSP (`script-src 'self'`) blocks inline `<script>`.** The
  pre-paint theme bootstrap must stay an external file (`theme-boot.js`).
- **Hidden generation looks like a hang.** Reasoning models' `<think>`
  text must stream as a dimmed preview with a live status label; the
  preview callback must stay separate from the saved-answer callback
  (mixing them corrupts history).
- **Java 8 streams (`Stream.findFirst` etc.) crash below API 26**
  (minSdk 24, no desugaring). Use plain loops.
- **ML Kit OCR classes live at `vision.text.latin.*`**
  (`TextRecognizerOptions`), not `vision.text.*`. Verify class paths
  with `javap` against the cached AAR before compiling against them.
- **PowerShell corrupts binary tar pipes.** Archive via
  `scripts/package-release.mjs` (zip) or `git archive --format=zip`;
  never pipe `git archive --format=tar` into `tar` through PowerShell.
- **adb needs absolute APK paths** and a booted device: check
  `sys.boot_completed` first; relative paths fail silently mid-chain.
- **SVG logos clip at viewBox edges.** Always leave ≥6 units of margin
  and verify a rendered screenshot at shipping size (banner 1200×630,
  title logo ~38px) before committing geometry changes.
- **Provider counts drift.** Built-in count (42, derived by parser) ≠
  preset catalog count (models.dev, 305+, live). Banner/README numbers
  must say which system they mean. Enforced by
  `scripts/check-claims.js` in every `npm run build`: built-in count is
  derived from `BUILTIN_PROVIDERS` in app.js, preset-sized numbers must
  carry a preset/catalog label, banner must show the full repo URL +
  platform row. Never print a count not derived from shipped code or a
  live source in the same session.
- **One throwing render blocked a whole modal (Android, 15 Dec 2026).**
  `renderNativeHub()` read `ram` inside `fitOf` before `const ram` was
  initialised (temporal dead zone) → ReferenceError only on the native
  path, and Settings never opened because `display = flex` ran after the
  renders. Web builds stayed green, so only a phone could see it.
  Rules: (1) modal opening goes through `openModal()` — show first, then
  each render isolated in try/catch; (2) every native-path render needs a
  fake-DOM regression test (`tests/native-hub.test.mjs`); (3) never call
  a closure that reads a `const` declared later in the same scope.
- **A catalog entry can outlive its service.** OmniRoute's public API
  (`https://omniroute.online/v1/*`) silently became a marketing site (404
  HTML) and the FLM failover still pointed at it. Prevention is now
  mechanical: `node scripts/probe-providers.mjs --chat` probes every
  keyless public built-in (CORS + /models + a tiny chat) and
  `npm test` covers the pure routing/filtering functions. Run the probe
  before touching the provider catalog or claiming a provider is free.
- **Guards must survive deployment filters (Vercel, 14 Dec 2026).**
  `.vercelignore` excludes `docs/`, so on Vercel `docs/banner.svg` is
  absent and any build guard that unconditionally requires files
  outside the deployed set fails the deployment (`npm run build`
  exited 1) even though the same build passes locally and in CI.
  Rules: every file a build guard reads must either be inside the
  deployed set (never in an ignored `docs/`) or the guard must degrade
  to a warning when the file/env is absent (`VERCEL` env, missing
  file) while staying strict in a full checkout. Before adding a new
  guard, simulate the Vercel upload (respect `.vercelignore`) and run
  the build there. Same class of bug: guards reading `docs/`, git
  history, or network in environments that lack them.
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

## URL inventory rule (permanent, 21 Dec 2026)

When the user sends any link/URL, inventory the WHOLE offering before
concluding anything:

- open every product/API page it links to, not just the landing page;
- list each service with: free tier (and its limit), key required or not,
  API shape (OpenAI-compatible / JSON / MCP / plain text), and whether it
  is callable from our origin (CORS probe, not a guess);
- only then say what can be integrated, and label each service
  integrated / key-gated / needs-a-feature / not-applicable.

Never present a partial look as a complete conclusion, and never skip a
service because it "looks unrelated" — check it first. (Owner feedback,
21 Dec 2026: Jina's reader/search/embeddings/rerank/decisions/MCP surface
was half-reported; the real endpoints were `/v1/decisions`, `/v1/rerank`,
`/v1/embeddings`, `/v1/chat/completions`, all key-gated except
`r.jina.ai`.)

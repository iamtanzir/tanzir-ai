# Project instructions

## Emoji rule (permanent)

**Never use the sparkle emoji (U+2728) anywhere in this project** — not in the
app UI, README, docs, release notes, changelog, store listings, commit
messages, or any other file. This was removed project-wide on purpose;
do not reintroduce it, and do not quote the character here either.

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

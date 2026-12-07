# Project instructions

## Emoji rule (permanent)

**Never use the sparkle emoji ✨ anywhere in this project** — not in the
app UI, README, docs, release notes, changelog, store listings, commit
messages, or any other file. This was removed project-wide on purpose;
do not reintroduce it.

## Standing repo rules

- **README carries no version number.** Versions live in GitHub tags /
  releases (branch/tag switcher). Badges must stay dynamic (latest-release
  badges), never hardcoded numbers. `scripts/check-versions.js` enforces this.
- **No Deploy section in README.** Hosting/deploy details belong in
  `PLAY_STORE.md` / `store/STORES.md`, not the README.
- **Releases section stays at the top of the README.**
- Batch fixes into single releases — do not bump the version for every
  small fix; docs-only changes ride along without a bump.

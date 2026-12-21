# HANDOFF

- **Date:** 2026-12-21
- **Commit:** 7e76a7e (tag `v1.1.51`)

## Done

- v1.1.51 shipped: model-fallback chain, verified FreeAI model list, updater flow hardened, continuity/language guardrails, durable chat history, Android Settings TDZ fix, Kilo provider, OmniRoute corrected to a local gateway.
- Test + tooling: `npm test` (17 tests), `scripts/probe-providers.mjs`, claims guard.

## Verified

- CI run `50281060690` success; release has 19 assets.
- APK/AAB SHA256 match the release `SHA256SUMS.txt` (see `ARTIFACTS.md`).
- Guards pass: `check-versions`, `check-claims`, `check-no-sparkle` in `npm run build`.
- Play Protect clean on the sideloaded APK (owner's phone, 15 Dec 2026).

## Not verified

- Update button end-to-end on a real phone (download → installer → browser fallback) — needs the owner's device.
- PC offline sidecar chat with a real GGUF on a physical desktop.
- Vision photo test inside the installed app (the API was verified directly).

## Next move

1. Install `v1.1.51` on the phone and exercise the update button once.
2. Upload the AAB to a Play track when the owner's Play Console is available.
3. Add signing secrets to CI (Android keystore, Apple) for signed builds.

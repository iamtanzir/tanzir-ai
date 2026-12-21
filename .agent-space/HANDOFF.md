# HANDOFF

- **Date:** 2026-12-21
- **Commit:** 61c148e (tag `v1.1.53`; a docs cleanup follows on main)

## Done

- v1.1.53 shipped: Jina AI vision provider (jina-vlm), pasted links read automatically via the keyless Jina Reader, model-fallback chain, durable history, continuity guardrails.
- Owner rule recorded: the owner decides every version bump; `bump-version.js` refuses `--force` within 24h of any tag unless `RELEASE_FORCE_OWNER=1`.
- `.agent-space/` created and kept current (this file).

## Verified

- CI run `50806295349` success; release has 19 assets.
- APK/AAB SHA256 match the release `SHA256SUMS.txt` (see `ARTIFACTS.md`).
- `npm test` 19/19 and the build guards pass.
- Play Protect clean on the sideloaded APK (owner's phone, 15 Dec 2026).
- Browser TTS pipeline: start/end events fired; no Bengali system voice on this PC.

## Not verified

- Voice end-to-end on a device (microphone) — owner will test.
- Update button end-to-end on a phone (download → installer → browser fallback).
- Jina Search / embeddings / rerank / decisions (need the owner's Jina key).
- PC offline sidecar chat with a real GGUF on a physical desktop.

## Next move

1. Owner: install v1.1.53 and test the update button + voice loop.
2. Owner: provide a Jina API key if the key-gated Jina services should be added.
3. Owner: Play Console track upload when available.

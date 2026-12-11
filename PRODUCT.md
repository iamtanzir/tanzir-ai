# Product

<!-- impeccable:product-schema 1 -->

> Facts are taken from the repository and the owner's brief (Dec 2026).
> Anything not directly confirmed in code or docs is marked *(inferred)*.

## Platform

web

## Users

Bengali-first general users — students, professionals and curious readers in
Bangladesh and the diaspora — often on modest Android phones with
intermittent connectivity and tight data budgets. Secondary audience:
technical users who bring their own API keys or self-hosted
OpenAI-compatible endpoints. *(primary-user detail inferred from repo
positioning and owner brief)*

## Product Purpose

Mr.Robot by Tanzir is a multi-provider AI chat console. One conversation can
switch between 38+ online providers and fully offline on-device GGUF models
at any time — even mid-answer — without losing history. FLM Free works with
no signup and no API key, so the first useful answer is seconds away.
Success means: a correct, complete answer in the user's own language and
script (Bengali shaping identical on every device), delivered fast on
modest hardware, free or fully offline.

## Positioning

Bengali-first correctness (bundled Noto Sans Bengali shapes conjuncts
identically everywhere, offline included), a real native llama.cpp engine
inside the Android app (no WebGPU or server needed), a keyless free default
gateway, and one device-wide conversation history that follows the user
across providers and offline mode. Generic chat wrappers cannot truthfully
claim that combination. *(inferred)*

## Operating Context

Mobile-first: the Android APK is the primary surface, with the installable
PWA, Tauri desktop apps and an unsigned iOS build from the same codebase.
Typical session: download a model once on Wi-Fi, then chat in airplane mode;
or switch between free online providers as quotas come and go. API keys and
chat history never leave the device except to the provider the user picked.

## Capabilities and Constraints

- Static PWA (no CDN — fonts and libraries are bundled), Capacitor
  Android/iOS shells, Tauri 2 desktop shells; one web codebase ships
  everywhere (`dist/` is the shared web bundle; native Android strips the
  WebLLM bundle and uses llama.cpp instead).
- Storage is device-local only: IndexedDB (chats, Learn corrections) and
  localStorage (keys, settings, appearance). The optional `/api/learn`
  cloud sync is off unless deployed by the user; without it the app is
  fully local.
- Strict CSP everywhere (`script-src 'self'`): no inline scripts — the
  pre-paint theme bootstrap lives in external `theme-boot.js`.
- Performance budgets are hard constraints: decorative layers (orbs,
  scanline, glass blur) are dropped under reduced-motion, low-RAM
  (`perf-lite`) and small-screen profiles; message bubbles use
  `content-visibility`.
- Release discipline lives in `AGENTS.md` (batch releases, no version bump
  per fix, same-tag binary replacement for hotfixes).

## Brand Commitments

- Name: **Mr.Robot by Tanzir**; developer Tanzir Ahmed (publisher name in
  installers). Cyberpunk/neon heritage, but the product UI itself is an
  Operate surface: calm, scannable, task-first.
- Bengali-first voice: interface and answers default to the user's
  language and script; Roman Bengali stays Roman, Bengali script stays
  Bengali — never mixed inside a word.
- Accent-driven identity: the user's chosen accent (8 presets + custom)
  re-skins every glow, gradient and highlight through tokens.
- The sparkle emoji (U+2728) is banned project-wide (`AGENTS.md`,
  enforced by `scripts/check-no-sparkle.mjs`).

## Evidence on Hand

- Live deployments: GitHub Pages (`iamtanzir.github.io/tanzir-ai`) and
  `ai.tanzir-ahmed.workers.dev` (see `docs/HOSTING.md`).
- Product screenshots in `docs/`, banner in `docs/banner.svg`, privacy
  policy in `privacy.html`, store listings in `store/` + `PLAY_STORE.md`.
- Full release history in `CHANGELOG.md` and GitHub Releases (19 verified
  assets per release since v1.1.46's all-platform pipeline).
- No testimonials or benchmarks are claimed anywhere; speed figures on
  model cards are size/RAM estimates, not measurements. *(absence noted so
  future work does not invent them)*

## Product Principles

1. Answer in the user's exact language and script, in complete sentences —
   never fragments, never meta-commentary about the request. *(inferred)*
2. Free and offline first: keyless online works instantly; offline works in
   airplane mode. *(inferred)*
3. Private by design: keys and history stay on the device unless the user
   explicitly sends a message to a provider they chose.
4. Fast on modest phones: every decorative cost has a low-end off-ramp.
5. One conversation, any model: switching engines never loses history.

## Accessibility & Inclusion

- OS-level and in-app reduce-motion support (animations collapse to
  near-instant), reduced-transparency fallback for glass surfaces.
- Paper (light) theme with darkened ink tokens for contrast; themes and
  accent are persisted per device and applied before first paint.
- Touch-first mobile layout with safe-area insets; Bengali text shaping via
  the bundled font so conjuncts render identically on every device.

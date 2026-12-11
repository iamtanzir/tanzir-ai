# Impeccable detector — intentional exceptions

Baseline scan (2026-12-10, `impeccable detect index.html styles.css`):
98 warnings, all category `slop`/style by design. The patterns below are
pinned brand/system decisions recorded in `DESIGN.md` — the brief wins
over generic detector heuristics. Everything else the detector reports
should be fixed.

- **Undersized functional text / tiny body text** — mono micro-labels
  (9–11px, letterspaced) are the documented labelling system; body text
  stays 13px+.
- **Glowing shadow accents** — neon glow is the cyberpunk identity
  (accent-token driven, perf-lite off-ramp exists).
- **Gradient text** — brand headings and the primary-button gradient are
  the product identity (accent → accent-2 → accent-3), pinned in
  `DESIGN.md`.
- **Overused font (Space Grotesk)** — brand UI font, bundled locally with
  Orbitron display + JetBrains Mono; Noto Sans Bengali always first.
- **Side-tab accent border** — the active-conversation indicator bar.
- **Kicker/eyebrow labels** — modal kickers and the banner eyebrow are
  the documented micro-label system.
- **Decorative grid-line background / radial-gradient halo** — the
  deep-space backdrop layers, both removed under perf-lite/mobile.
- **Em-dash overuse (in docs copy)** — Bengali/English mixed changelog
  voice; subjective, revisit in a copy pass if desired.

# Design — Mr.Robot by Tanzir (incumbent system, documented 2026-12-10)

> Source of truth for the current visual system, recorded with
> `/impeccable document` conventions. Tokens and component recipes below
> describe `styles.css` as shipped; change the tokens, not one-off copies.
> Product truth lives in `PRODUCT.md`; process rules live in `AGENTS.md`.

## Identity

Cyberpunk dark-first console, operated calmly: deep-space backgrounds,
neon accent glows, glass surfaces — but dense, scannable product UI
(Operate mode), never a marketing page. The user's accent colour is the
brand: every glow, gradient, chart and highlight derives from it.

## Color

Token-driven only (never hardcode hex in components):

- `--accent` / `--accent-rgb` — primary accent (default cyan `#22d3ee`);
  `--accent-2` / `--accent-2-rgb` — secondary (default violet `#8b5cf6`);
  `--accent-ink` / `--accent-2-ink` / `--accent-soft-ink` — text-safe
  variants mixed toward white (dark themes) or black (Paper).
- `--accent-3` — pink `#f472b6`; `--lime`, `--danger`, `--warn` semantic.
- `--gradient` (accent → accent-2) and the three-stop variant
  (accent → accent-2 → accent-3) on primary actions are the **intentional
  brand exception** to generic purple-blue slop warnings — pinned by the
  product identity, do not "fix" toward neutral without owner approval.
- Surfaces: `--surface/-2/-3` (translucent), `--line`, `--text/-soft/-strong`,
  `--muted`. Skins swap tokens only: Deep Space (default), OLED Black
  (true `#000`), Paper (light, surfaces near-white, ink tokens darkened).
- Glass recipe: `--glass-bg` (surface-2 → surface at 145°), `--glass-hi`
  (top inner highlight), `--glass-shadow`, `--lift-shadow` (hover lift).
  Paper overrides `--glass-hi`/shadows to light values.

## Typography

- Display: Orbitron (`--display`) — logo/headings only, letterspaced.
- UI: Space Grotesk (`--ui`); Mono: JetBrains Mono (`--mono`) for
  micro-labels, chips, versions.
- **Noto Sans Bengali is first in every font stack** so Bengali always uses
  the bundled font and shapes identically on every device. Never remove it
  or reorder it behind Latin fonts. Bundled locally — no CDN fonts.
- Micro-labels (9–10px mono, letterspaced, uppercase) are an intentional
  system element; body text is 13–16px.

## Surfaces & depth

- Glassmorphism: sidebar, topbar, welcome card, suggestion cards,
  composer, modal cards, message bubbles (desktop widths), model/provider
  cards. Recipe: `var(--glass-bg)` + `backdrop-filter: blur(14–20px)
  saturate(140–160%)` + 1px top inner highlight + layered soft shadow.
- 3D: hover lifts (`translateY(-2px/-3px)`, suggestion cards add
  `rotateX(5deg)` inside a `perspective` parent), brand-mark tile tilt,
  layered button shadows (inset top light + colored drop). All hover
  transforms gated on `prefers-reduced-motion: no-preference`.
- Backdrop: layered radial accent glows (`--body-backdrop`), faint grid
  (`body::after`, masked), three blurred accent orbs (hidden in
  perf-lite/mobile/reduced-motion).
- Radius scale: `--radius` 14px, `--radius-sm` 9px; cards 11–18px, welcome
  22px. Gradient top rule on modal/welcome headers.

## Motion

- Theme cross-fade via view transitions with veil fallback; title slide-in
  on the brand; orb drift; token/stream reveals.
- `prefers-reduced-motion` collapses animation/transition durations
  globally; `html.perf-lite` and the in-app Reduce motion toggle do the
  same perceptually. Decorations pause when the tab is hidden.

## Components

- **Sidebar:** glass rail, gradient brand mark, conversation list with
  accent bar on active item, footer status/version.
- **Topbar:** glass bar with gradient underline rule; provider/model
  selects.
- **Welcome/empty state:** glass card, gradient headline span, pill badge,
  suggestion grid (2-col), mono meta row.
- **Messages:** user = violet-wash glass bubble (right), assistant =
  cyan-edged glass bubble (left); avatar tiles, mono role labels,
  hover actions (Copy/Speak/Learn). Markdown via DOMPurify; reasoning
  (`<think>`) markup is held back on-device and never shown raw.
- **Composer:** floating glass shell, gradient focus ring; primary send
  button uses the brand gradient.
- **Modals:** frosted backdrop blur, sticky glass header, gradient top
  rule; model cards with avatar, chips (quant/size/RAM/Photos), and
  Download/Use/Unload/Delete actions.
- **Buttons:** primary = brand gradient + inset highlight + colored drop
  shadow; secondary/icon = glassy bordered; heights ≥ 36px touch targets.

## Iconography

Inline stroke SVGs (1.7–1.8px, round caps) drawn from Lucide-style paths;
no emoji as icons, no icon font, no external icon CDN. Platform logos in
README are local files under `docs/icons/` (Simple Icons, CC0; Windows
mark drawn locally).

## Anti-slop rules for this product

- No Inter-everything typography; keep the Display/UI/Mono trio above.
- No cards nested inside cards; no gray text on colored backgrounds
  (use ink tokens); no rounded-square emoji tiles as icons.
- No repeating greetings in continuing conversations (prompt-enforced);
  UI copy is Bengali-first and direct.
- No purple-to-blue generic gradient as a default background — colour
  comes from the user's accent tokens and the documented brand gradient.
- Every decorative layer must have its perf-lite/reduced-motion off-ramp
  verified before shipping (see `AGENTS.md` performance rules).

## Performance & accessibility budgets

- `content-visibility: auto` on long message lists; streaming paints are
  coalesced (≤ ~10 fps full re-renders, first chunk immediate).
- Backdrop blur only on large stationary surfaces; messages get it only
  ≥861px; `perf-lite` and `prefers-reduced-transparency` remove it.
- Contrast: ink tokens are mixed per theme (light theme mixes toward
  black); Paper overrides keep small text readable on white glass.

# DECISIONS

Append-only. Newest first. Never rewrite an old entry; supersede it with a new one.

## 2026-12-21 — The owner decides every version bump

Why: five tags went out in one day (v1.1.49 → v1.1.53) by repeatedly forcing
the cadence guard; each tag paid for a full all-platform CI run. Owner
feedback: they will say when the version should be updated.
How: work accumulates as plain commits on the current version.
`scripts/bump-version.js` refuses `--force` within 24h of any tag unless
`RELEASE_FORCE_OWNER=1` is set. If a change truly cannot reach users without
a new version (e.g. it ships through the updater), note it and ask the owner
instead of bumping.
Rejected: bump-per-feature; `--force` as a habit.

## 2026-12-21 — Adopt Agent Space + Agent Harness as the working discipline

Why: the project ships many artifacts and the session context is disposable;
state, hashes, decisions and handoff must live in the repo where the next agent
can resume from them.
Rejected: chat-only memory; duplicating state into README.

## 2026-12-18 — FreeAI added as a built-in provider despite CORS

Why: owner asked for it after being told the caveat. Its API is a real free
OpenAI-compatible service (free token, 9 selectable free model ids verified
live), but it sends no CORS headers for this app's origin, so the provider has
failover to FLM Free and an explicit hint/README warning.
Rejected: pretending it works in-browser; dropping it silently.

## 2026-12-18 — Model-fallback chain inside a provider (v1.1.51)

Why: one model hitting a 429/5xx/network error must not end the chat; retry on
the provider's next free model, max 3 per turn, discarding partial streamed
text between attempts so two models' answers never mix.
Rejected: retrying auth/validation errors (identical on every model);
unbounded fan-out.

## 2026-12-15/16 — Remove REQUEST_INSTALL_PACKAGES from the Android build

Why: Play Protect flagged the sideloaded APK; a Play-flavor APK without the
permission was clean on the owner's phone. The app never installs silently:
it hands the APK to the system installer (ACTION_VIEW). Without the permission
the handoff can be blocked, so the updater then offers the browser route.
Rejected: obfuscation/evasion tricks; dropping the updater entirely.
Evidence: F-Droid (an app that installs APKs) also declares the permission.

## 2026-12-15 — Vision turns auto-route to a vision model

Why: Kilo's default is Nemotron 3 Nano Omni (`:free`, vision, verified with
real photos); a photo attached while a text model is selected routes that turn
to the provider's vision model with a notice, keeping the user's text selection.
Rejected: blocking with an alert; silently switching the saved selection.

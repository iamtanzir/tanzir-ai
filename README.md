<div align="center">

<img src="./docs/banner.svg" alt="Mr.Robot by Tanzir — multi-provider AI chat console" width="100%" />

# Mr.Robot by Tanzir

**A multi-provider AI chat console — cyberpunk UI, Bengali-first, free by default.**

[![Live App](https://img.shields.io/badge/🚀_LIVE_APP-iamtanzir.github.io%2Ftanzir--ai-22d3ee?style=for-the-badge&logo=googlechrome&logoColor=white)](https://iamtanzir.github.io/tanzir-ai/)
[![Version](https://img.shields.io/github/v/release/iamtanzir/tanzir-ai?style=for-the-badge)](https://github.com/iamtanzir/tanzir-ai/releases)
[![Released](https://img.shields.io/github/release-date-pre/iamtanzir/tanzir-ai?style=for-the-badge)](https://github.com/iamtanzir/tanzir-ai/releases)
[![Channel](https://img.shields.io/badge/channel-stable-0ea5e9?style=for-the-badge)](#-release-channel)
[![License](https://img.shields.io/badge/license-GPL--3.0-blue?style=for-the-badge)](./LICENSE)
[![Providers](https://img.shields.io/badge/providers-31-f472b6?style=for-the-badge)](#-31-built-in-providers)
[![PWA](https://img.shields.io/badge/PWA-installable-0ea5e9?style=for-the-badge)](#-pwa--offline)
[![No key](https://img.shields.io/badge/default-FLM_Free_·_no_key-FFDD00?style=for-the-badge&labelColor=111827)](#-free-ai-without-a-key)

[**🚀 Live App**](https://iamtanzir.github.io/tanzir-ai/) · [**📘 বাংলা সেটআপ গাইড**](./Mr.Robot%20by%20Tanzir_Chat_Setup_Guide_Bangla.docx) · [**🗒️ Changelog**](./CHANGELOG.md) · [**🐞 Report a bug**](https://github.com/iamtanzir/tanzir-ai/issues) · [**💖 Support the developer**](https://www.supportkori.com/tanzirahmed)

</div>

---

## 📅 Release channel

| | |
|---|---|
| **Latest version** | [GitHub Releases / Tags](https://github.com/iamtanzir/tanzir-ai/releases/latest) — use the branch/tag switcher above to view any version |
| **Channel** | `Stable` (production) |
| **Live app** | https://iamtanzir.github.io/tanzir-ai/ |

The version lives in the app files (`package.json`, `manifest.json`, `version.json`, `app.js`, `index.html`) and in **GitHub tags/releases** — use the branch/tag switcher at the top of this repo to view any version. This README intentionally carries **no hardcoded version number** (the badges above read the latest release tag automatically). `npm run build` runs `scripts/check-versions.js` first and **fails the build** if any app file disagrees, so a stable release can never be published with a mismatched version number.

---

## 🖼️ Preview

<table>
  <tr>
    <td align="center" width="34%"><img src="./docs/screenshot-chat.png" alt="Chat with তানজীর" width="100%" /><br/><sub><b>Chat</b> — streaming Markdown replies</sub></td>
    <td align="center" width="34%"><img src="./docs/screenshot-providers.png" alt="Providers & API keys" width="100%" /><br/><sub><b>Providers</b> — 31 built-in + custom</sub></td>
    <td align="center" width="34%"><img src="./docs/screenshot-settings.png" alt="Settings" width="100%" /><br/><sub><b>Settings</b> — locked identity, temperature, streaming</sub></td>
  </tr>
</table>

---

## Highlights

| | |
|---|---|
| ⚡ **Zero-setup start** — open the app and chat with **FLM Free**; no key, no signup. | 🔑 **31 AI providers** — OpenAI-compatible + native Anthropic, plus custom endpoints. |
| 🌐 **Bengali-first UI** — Bengali + English replies, Bengali setup guide included. | 🧠 **Smart replies** — streaming output, Markdown tables, code highlighting, reasoning blocks. |
| 💾 **Local-first history** — IndexedDB by default; Puter KV when signed in; isolated per browser + provider + key. | 📎 **Attachments** — images downscaled to 1280px, text files read (8k chars), Puter FS uploads. |
| 🔊 **Voice in & out** — 🎤 speak to type (bn/en/hi/ur/ar) and the **Speak** button reads replies aloud. | 🎓 **“Learn” corrections** — saved locally, and optionally synced to Turso/Supabase when deployed on Vercel so replies keep improving. |
| 📱 **PWA + mobile** — installable, offline shell, responsive layout, safe-area aware. | 🔒 **Privacy-first** — keys stay in `localStorage`; no analytics. Cloud sync is opt-in (server-side env vars) and sends only a hashed profile id + your correction text. |

---

## 🤖 Meet Mr.Robot

The app is **Mr.Robot by Tanzir**. The assistant you chat with is **তানজীর** (long ঈ) — locked into the system prompt and enforced in Settings so it can never be renamed to টানজির / তানজির / টানজীর.

- First reply of a new chat starts with **“Assalamu Alaikum”** — never repeated afterwards.
- The reply language follows yours exactly: Bengali in → Bengali out, English in → English out. No mixed-language replies.
- Footer shows only **“Powered by Tanzir”**.

---

## ⚡ Quick Start

```bash
git clone https://github.com/iamtanzir/tanzir-ai.git
cd tanzir-ai
npm start
```

Open **http://localhost:3000** → the default provider is already **FLM Free (no key)** → type a message.

> ✅ **No `npm install` needed to run.** `server.js` uses only Node's built-in modules.
> Installing dependencies is only for rebuilding the optional Rollup bundle:
>
> ```bash
> npm install
> npm run build
> ```

> ⚠️ Serve over HTTP, not `file://`. Puter.js requires an HTTP origin.

<details>
<summary><b>Change the port</b></summary>

```bash
# PowerShell
$env:PORT=3001; npm start

# CMD
set PORT=3001 && npm start

# macOS / Linux
PORT=3001 npm start
```
</details>

---

## 🆓 Free AI Without a Key

> **Default path is keyless.** Mr.Robot does **not** need a separate Agnes key.
> **FLM Free → Auto** sends `model: "auto"` to `flm.stonech.at` with no auth,
> and the gateway picks an online free model (it has served Agnes 3.0 Flash).
> The separate **Agnes AI** entry is an optional direct integration; only that
> entry needs its own key.

| Option | Key needed? | Notes |
|---|---|---|
| **FLM Free** *(default)* | ❌ | `https://flm.stonech.at/v1/chat/completions`, model `auto`, no auth. Verified: 60 req/min, 20,000 req/day, 10M tokens/day, 64k in / 8k out. |
| **OpenCode Zen** | ✅ | `https://opencode.ai/zen/v1/chat/completions` (key from opencode.ai/auth). The model list is pulled live from Zen, so new free models appear without an app update. |
| **OmniRoute Gateway** | ❌ | `https://omniroute.online/v1/chat/completions`, model `auto`. Auto-failover across free models when one is rate-limited. |
| **Puter (cloud)** | ❌* | Click **Continue with Puter** — a free temporary account can be created automatically. |
| **Ollama / LM Studio** | ❌ | Local endpoints at `localhost:11434` / `localhost:1234`. |
| **Laya Decision (local)** | ❌ | On-device typed decision router at `127.0.0.1:8765`; see [laya/README.md](laya/README.md). |
| **Offline AI (on-device)** | ❌ | Two engines: the **Android APK** runs GGUF models natively with llama.cpp (no WebGPU needed); in the browser WebLLM + WebGPU runs small open models. Download once in **Settings → Offline AI**, then chat with no internet. Browser needs Chrome/Edge 121+. |

> \* Puter may ask you to sign in for cloud models; no payment or API key is required for the free flow.

<details>
<summary><b>Bring your own free key (no card)</b></summary>

1. Open **https://aistudio.google.com** → **Get API key**.
2. In the app, select **Google Gemini (FREE)**.
3. Paste the key → **Save key** → pick **Gemini 2.5 Flash** → chat.

Other free-key providers: **Agnes AI** (optional direct entry; `agnes-2.5-flash` / `agnes-3.0-flash` currently $0 trial — the keyless FLM `auto` path already reaches free Agnes models), **Groq**, **OpenRouter** (free models), **Pollinations**, **Cerebras**, **SambaNova**, **NVIDIA NIM**, **Z.ai**, **Hugging Face**, **DeepInfra**, **Novita**, **Hyperbolic**, **AIML API**.

> ℹ️ **Pollinations requires a key** in this app — keyless browser POSTs are blocked by Turnstile (`Missing Turnstile token`).
>
> ⚠️ **OpenCode Zen** free models only work inside the OpenCode app, so they are **not** integrated here.
</details>

---

## 🧩 31 Built-in Providers

<details open>
<summary><b>No key required (5)</b></summary>

| Provider | Endpoint |
|---|---|
| FLM Free (default) | `flm.stonech.at/v1/chat/completions` |
| OmniRoute Gateway (auto-failover) | `omniroute.online/v1/chat/completions` |
| Puter (cloud) | Puter.js |
| Ollama (local) | `localhost:11434/v1/chat/completions` |
| LM Studio (local) | `localhost:1234/v1/chat/completions` |
| Laya Decision (local) | `127.0.0.1:8765/v1/chat/completions` |
| Offline AI (on-device) | Android APK: native llama.cpp (CPU, no WebGPU); browser: WebLLM + WebGPU |
| SubQ (Savant) | `api.subq.ai/v1/chat/completions` |

</details>

<details>
<summary><b>Free API key (14)</b></summary>

| Provider | Get a key |
|---|---|
| Agnes AI (FREE) — second option in the picker | platform.agnes-ai.com |
| Google Gemini (FREE) | aistudio.google.com |
| Groq (FREE, fastest) | console.groq.com |
| OpenRouter (FREE models) | openrouter.ai |
| Pollinations (FREE) | enter.pollinations.ai/keys |
| Cerebras (FREE) | cerebras.ai |
| SambaNova (FREE) | sambanova.ai |
| NVIDIA NIM (FREE) | build.nvidia.com |
| Z.ai (FREE GLM) | z.ai |
| Hugging Face (FREE) | huggingface.co |
| DeepInfra (FREE credits) | deepinfra.com |
| Novita AI (FREE credits) | novita.ai |
| Hyperbolic (FREE tier) | hyperbolic.ai |
| AIML API (FREE tier) | aimlapi.com |

</details>

<details>
<summary><b>Bring your own key (9)</b></summary>

| Provider | Provider | Provider |
|---|---|---|
| OpenAI | Anthropic (Claude) | Mistral |
| DeepSeek | xAI (Grok) | Together AI |
| Fireworks AI | Perplexity | Cohere |

</details>

**+ Custom providers** — add any OpenAI-compatible or Anthropic endpoint from **Providers & API keys** (name, base URL, models, auth style). Keys are stored only in your browser.

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| Frontend | HTML5, CSS3, vanilla JavaScript |
| AI SDK | Puter.js v2 *(optional)* |
| Markdown | marked.js + DOMPurify (sanitized) |
| Code highlighting | highlight.js |
| Storage | IndexedDB (local) / Puter KV (signed in) |
| Optional cloud “Learn” sync | Vercel Functions + Turso (libSQL) or Supabase Postgres |
| Settings & keys | `localStorage` |
| Local server | Node.js `http` — zero runtime dependencies |
| Optional build | Rollup → `dist/app.bundle.js` |
| Hosting | Vercel (static + API) / GitHub Pages / Render / any static host |

---

## 🌐 Deploy

### Vercel (recommended — static app + cloud “Learn”)

Vercel serves the app and the two serverless endpoints in `api/` from the same
domain, so “Learn” corrections can sync across devices.

1. Import the repo on [vercel.com/new](https://vercel.com/new). `vercel.json`
   already sets **Build Command** `npm run build` and **Output Directory** `dist`.
2. Pick **one** database (both are optional — without one the app stays
   local-only):

   **Turso / libSQL (preferred)**
   ```bash
   turso db create tanzir-ai
   turso db shell tanzir-ai < db/turso-schema.sql
   turso db show tanzir-ai --url        # libsql://…
   turso db tokens create tanzir-ai     # auth token
   ```
   Add `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` in
   **Vercel → Settings → Environment Variables** (Production + Preview).

   **Supabase Postgres (fallback)**
   1. Run `supabase/schema.sql` in the Supabase **SQL Editor**.
   2. Add `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in Vercel.
   3. Keep the service-role key **server-side only** — never put it in
      `index.html` or a public repo.

3. Redeploy. Check `https://<your-app>.vercel.app/api/health` — it should show
   `{"ok":true,"learn":{"enabled":true,"backend":"turso"}}` (or `supabase`).
   If it shows `enabled:false`, the environment variables are missing; the app
   still works and saves everything in IndexedDB.
4. Use the **Learn** button on a reply, then reload or open another device with
   the same browser profile — the correction is merged back automatically.

`@libsql/client` is a server dependency only; it is never shipped to the
browser. `/api/learn` accepts GET/POST/DELETE, validates every field (profile
id `[a-z0-9_-]{8,64}`, ≤240-char topic, ≤2000-char correction, 32 KB body cap),
and rate-limits each IP to 120 requests/minute.

### GitHub Pages (free, local-only)

1. Push to `main`.
2. **Settings → Pages → Deploy from a branch → `main` → `/ (root)`**.
3. Open **https://iamtanzir.github.io/tanzir-ai/**.

The repo includes `.nojekyll`, so files are served as-is. GitHub Pages cannot
run `/api/*`, so cloud sync is skipped and “Learn” corrections stay in
IndexedDB on that device.

### Render

`render.yaml` is included (build: `npm install && npm run build`, start: `node server.js`). Create a Blueprint from the repo, or run locally.

### Any static host

Upload the root files — `index.html`, `styles.css`, `db.js`, `dist/app.bundle.js`, `manifest.json`, `sw.js`, icons, and `version.json`. No build step required.

### Local server extras

`npm start` also provides security headers, a PWA-friendly static server, the
same `/api/learn` + `/api/health` handlers as Vercel, and **GitWatcher** (logs
new commit hashes every 10s). Copy `.env.example` to `.env` to test Turso or
Supabase locally, or set `LEARN_DEV=1` for an in-memory store:

```powershell
# PowerShell
Copy-Item .env.example .env
$env:LEARN_DEV="1"; npm start
```

The experimental `/proxy-api` is **disabled by default**; enable with
`ENABLE_PROXY=1`, which still blocks loopback, link-local and LAN targets.

---

## 📱 PWA & Offline

- `manifest.json` + service worker (`sw.js`, network-first with cache fallback).
- **Install App** button appears when the browser supports it.
- `version.json` is polled so a **new-update popup** appears after a deploy — it shows the new version, release notes, and a one-click **Reload**.
- Cache version is bumped on every release; the popup's **Reload** fetches the new service worker, then reloads. Chat history is preserved.
- Version is also declared in `manifest.json` (`version` / `version_name`) so an installed Android PWA shows the correct version in **App info** after its next update check.
- Mobile: 16px inputs (no iOS zoom), safe-area padding, touch-friendly controls, responsive sidebar drawer.

### Android app (APK)

The same app is packaged as a native Android app with **Capacitor** (`android/`),
and the APK contains a **real on-device AI engine** — llama.cpp is compiled into
the app for `arm64-v8a` (phones) and `x86_64` (emulator), so a downloaded GGUF
model runs natively with no WebGPU and no internet.

Build it with `npm run native:fetch` (once), `npm run build`,
`npx cap sync android`, then `.\gradlew.bat assembleRelease` inside `android/`
(JDK 21 + Android SDK + NDK 28 + CMake required).
Full steps: [docs/MOBILE.md](docs/MOBILE.md). In the app, open
**Settings → Offline AI (native)**, download a model once, tap **Use**, then chat
in airplane mode.

**Download:** https://iamtanzir.github.io/tanzir-ai/downloads/MrRobot.apk

**GitHub Release:** https://github.com/iamtanzir/tanzir-ai/releases/latest/download/MrRobot.apk

The Android app checks the deployed `version.json` and updates itself in-app
(downloads the new APK and opens the installer). Since the move from a debug to
a release signature, uninstall any older debug APK once before installing this
one.

---

## 🔐 Security & Privacy

- **API keys stay in your browser** (`localStorage`) and go directly to the provider you choose.
- **No analytics.** The static app has no third-party backend. If *you* deploy
  the optional Vercel + database setup, only the “Learn” corrections, a
  16-character hash derived from (browser id + provider + API key), and
  timestamps are stored — never the raw API key or chat history.
- **Chat history** lives in IndexedDB (or your Puter account's KV when signed in).
- **Markdown is sanitized** with DOMPurify before rendering.
- **Local server** sends CSP, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, and `no-store` caching.
- **Path traversal is blocked** (normalized paths + trailing-separator check; malformed URLs → `400`).
- **`/proxy-api` is opt-in** and SSRF-guarded — never expose the local server to the internet.
- On a shared PC: sign out of Puter and clear site data to remove keys and local history.

---

## 🧱 Project Structure

```text
tanzir-ai/
├─ index.html              # app shell (loads db.js + dist/app.bundle.js)
├─ styles.css              # cyberpunk theme, responsive + PWA safe areas
├─ app.js                  # main app source (31 providers, chat, PWA, update watcher)
├─ db.js                   # IndexedDB wrapper + optional cloud "Learn" sync
├─ server.js               # zero-dependency static server + local /api routes
├─ api/                    # Vercel Functions: /api/learn, /api/health
├─ lib/learn-store.js      # Turso / Supabase / dev adapters (server-only)
├─ db/turso-schema.sql     # Turso (libSQL) table + index
├─ supabase/schema.sql     # Supabase table + RLS
├─ vercel.json · .env.example
├─ git-watcher.js          # optional local commit watcher
├─ laya/                   # optional local Laya decision service (Python)
├─ sw.js · manifest.json   # PWA shell
├─ version.json            # update notice (bumped per release)
├─ dist/                   # built bundle + deployable copy
├─ docs/                   # README banner + screenshots
└─ render.yaml             # one-click Render blueprint
```

---

## 📦 Build the Bundle

```bash
npm install
npm run build
```

This regenerates `dist/app.bundle.js` and copies the app assets into `dist/`. The root `index.html` loads **`dist/app.bundle.js` + `db.js`** (single-file bundle for broad mobile compatibility), so run the build after changing `app.js`.

---

## 🐞 Troubleshooting

| Symptom | Fix |
|---|---|
| Blank page / old version after deploy | Hard refresh once; the service worker cache is versioned and network-first. |
| History looks empty after reload | Already fixed (the local index is awaited before rendering). Update to the latest release — see GitHub Tags. |
| `Missing Turnstile token` | Pollinations blocks keyless browser calls — add a free key. |
| `API key missing for …` | Open **Providers & API keys**, select the provider, paste the key, **Save key**. |
| `Port 3000 is already in use` | Set `PORT=3001` or free the port. |
| `/api/learn` returns `503 not-configured` | Expected on GitHub Pages/static hosts. On Vercel add `TURSO_DATABASE_URL` + `TURSO_AUTH_TOKEN`, or `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY`, then redeploy. |
| Cloud “Learn” sync is on but empty | Run the schema SQL once (`db/turso-schema.sql` or `supabase/schema.sql`) and confirm `/api/health` shows the backend name. Corrections still work locally regardless. |

---

## 🗓️ Changelog & releases

Version history is kept in **GitHub Tags / Releases** — use the branch/tag switcher at the top of this repository (or open [Releases](https://github.com/iamtanzir/tanzir-ai/releases) / [Tags](https://github.com/iamtanzir/tanzir-ai/tags)) to view the code and release notes of any version. The full written changelog stays in [CHANGELOG.md](./CHANGELOG.md).

---

## 💖 Support the Developer

<div align="center">

[![Support on SupportKori](https://img.shields.io/badge/💖_SUPPORT_THE_DEVELOPER-SupportKori-FFDD00?style=for-the-badge&labelColor=111827)](https://www.supportkori.com/tanzirahmed)

**Mr.Robot built by Tanzir Ahmed** · *Optimized for free AI providers*

</div>

---

## 📄 License

**GNU General Public License v3.0** (GPL-3.0) — free to use, modify, and share.
If you distribute a modified version, it must stay open source under the same
license. See [LICENSE](./LICENSE) for the full text.

<div align="center">

© 2026 Tanzir Ahmed — **Mr.Robot by Tanzir**

**Powered by Tanzir**

[Live App](https://iamtanzir.github.io/tanzir-ai/) · [Repository](https://github.com/iamtanzir/tanzir-ai) · [Issues](https://github.com/iamtanzir/tanzir-ai/issues) · [Support](https://www.supportkori.com/tanzirahmed)

</div>

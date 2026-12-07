<div align="center">

<img src="./docs/banner.svg" alt="Mr.Robot by Tanzir — multi-provider AI chat console" width="100%" />

# Mr.Robot by Tanzir

**A multi-provider AI chat console — cyberpunk UI, Bengali-first, free by default.**

[![Live App](https://img.shields.io/badge/🚀_LIVE_APP-iamtanzir.github.io%2Ftanzir--ai-22d3ee?style=for-the-badge&logo=googlechrome&logoColor=white)](https://iamtanzir.github.io/tanzir-ai/)
[![Version](https://img.shields.io/badge/version-1.1.37-8b5cf6?style=for-the-badge)](https://github.com/iamtanzir/tanzir-ai/releases)
[![Release](https://img.shields.io/badge/released-07_Dec_2026-22c55e?style=for-the-badge)](#-release-channel)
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
| **Current stable version** | `1.1.37` |
| **Channel** | `Stable` (production) |
| **Release date** | **17 November 2026** |
| **Service worker cache** | `tanzir-ai-v41` |
| **Live app** | https://iamtanzir.github.io/tanzir-ai/ |

Every release keeps the version in `package.json`, `manifest.json`, `version.json`, `app.js`, `index.html` and the README in sync. `npm run build` runs `scripts/check-versions.js` first and **fails the build** if any file disagrees, so a stable release can never be published with a mismatched version number.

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
| Blank page / old version after deploy | Hard refresh once; the service worker cache is versioned (`tanzir-ai-v17`) and network-first. |
| History looks empty after reload | Fixed in **v1.1.2** (local index is now awaited before rendering). Update to the latest files. |
| `Missing Turnstile token` | Pollinations blocks keyless browser calls — add a free key. |
| `API key missing for …` | Open **Providers & API keys**, select the provider, paste the key, **Save key**. |
| `Port 3000 is already in use` | Set `PORT=3001` or free the port. |
| Puter sign-in fails | Serve over HTTP/HTTPS (not `file://`) and allow the Puter popup. |
| `/api/learn` returns `503 not-configured` | Expected on GitHub Pages/static hosts. On Vercel add `TURSO_DATABASE_URL` + `TURSO_AUTH_TOKEN`, or `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY`, then redeploy. |
| Cloud “Learn” sync is on but empty | Run the schema SQL once (`db/turso-schema.sql` or `supabase/schema.sql`) and confirm `/api/health` shows the backend name. Corrections still work locally regardless. |

---

## 🗓️ Changelog

<details open>
<summary><b>v1.1.37 — current stable · 07 Dec 2026</b></summary>

- 🧠 **Offline AI এখন সত্যিই উত্তর দেয়** — কোনো CDN লাগে না: marked + DOMPurify আর সব UI ফন্ট অ্যাপের ভেতরেই বান্ডল করা। অফলাইন মোডে জায়গায় ছোট সিস্টেম প্রম্পট, লাইভ প্রগ্রেস % — আর খালি/ব্যর্থ উত্তর মডেলকে আবার পাঠানো হয় না।
- 🔄 **একই চ্যাটে যেকোনো সময় প্রোভাইডার/মডেল বদলান** — হিস্ট্রি এখন ডিভাইস-ভিত্তিক (পুরোনো চ্যাট অটো-মাইগ্রেট)। Offline ⇄ FLM Free / OpenCode Zen / যেকোনো প্রোভাইডার — উত্তর চলার মাঝখানেও বদলানো যায়, চ্যাট হারায় না।
- 📦 **মডেল হাবে সব মডেল দেখায়** — SmolLM2 360M, Qwen2.5 0.5B, Llama 3.2 1B এখন HF লিস্টের সাথেই থাকে; RAM সতর্কতা এখন মোট RAM দেখে, Download আর ভুলভাবে বন্ধ হয় না।
- 🔤 **বাংলা ফন্ট ঠিক করা** — বান্ডল করা Noto Sans Bengali এখন ফন্ট স্ট্যাকের প্রথমে; শব্দ আর ভাঙবে না।
- 🧹 **CSS ডুপ্লিকেট পরিষ্কার** — সব ডুপ্লিকেট সিলেক্টর মার্জ করা হয়েছে, মৃত রুল বাদ, অনুপস্থিত স্টাইল যোগ — 393px-এ কোনো ওভারফ্লো নেই (যাচাই করা)।
- 🛠️ Service worker cache bumped to **tanzir-ai-v41**.

</details>

<details>
<summary><b>v1.1.36 — 06 Dec 2026</b></summary>

- 🔤 **বাংলা লেখা আর ভাঙবে না** — Noto Sans Bengali ফন্ট অ্যাপের সাথে বান্ডল করা; সব ফোনে conjuncts ঠিকভাবে আঁকে, ইন্টারনেট ছাড়াও।
- ⬇️ **APK আপডেট আর নিজে থেকে ডাউনলোড হয় না** — আপনি চাপলে তবেই।
- ↩️ **রিজিউমযোগ্য আপডেট ডাউনলোড** — নেট গেলে/বাতিল করলে আবার সেখান থেকেই শুরু, ৪ বার অটো-রিট্রাই।
- 🛠️ Service worker cache bumped to **tanzir-ai-v40**.

</details>

<details>
<summary><b>v1.1.35 — 06 Dec 2026</b></summary>

- 🔤 **Sidebar-এর ফন্ট ঠিক** — 1.1.34-এ নতুন hub CSS সাইডবারের `.link-btn` class override করায় লিংকগুলো বড় ও নীল হয়েছিল; এখন আলাদা `.hub-link` class।
- 🛠️ Service worker cache bumped to **tanzir-ai-v39**.

</details>

<details>
<summary><b>v1.1.34 — 06 Dec 2026</b></summary>

- 🟣 **OpenCode Zen provider** — free মডেলসহ; তালিকা OpenCode-এর API থেকে লাইভ সিঙ্ক হয় (৬ ঘণ্টা ক্যাশ), তাই তারা মডেল বদলালে অ্যাপ আপডেট ছাড়াই দেখা যাবে।
- 📱 **Mobile CSS ঠিক** — মডেল কার্ড ছোট স্ক্রিনে overflow করে না, লিস্ট উচ্চতা ফোন অনুযায়ী।
- 🔄 **Provider switch নিরাপদ** — চলমান উত্তর abort হয়, পুরোনো generation নতুন চ্যাটে লেখে না।
- 🧠 **Offline RAM guard** এখন ফোনের ফ্রি RAM দেখে; লোড ব্যর্থ হলে কার্ডে কারণ দেখায়।
- 🛠️ Service worker cache bumped to **tanzir-ai-v38**.

</details>

<details>
<summary><b>v1.1.33 — 06 Dec 2026</b></summary>

- 🧠 **নতুন Model Hub** — LlamaPal-এর মডেল কার্ড (নাম, সাইজ, RAM, চিপ), storage bar, সার্চ, Download % ও Cancel, Import model।
- ⬇️ **রিজিউমযোগ্য ডাউনলোড** — Cancel/সংযোগ কাটলে আগের অংশ থাকে, আবার চালু করলে সেখান থেকেই শুরু; ৪ বার অটো-রিট্রাই।
- 📲 **Background ডাউনলোড** — foreground service, অ্যাপ ছেড়ে গেলেও ডাউনলোড চলে।
- 🗣 **মডেলের নিজের chat template** ব্যবহার হয় (GGUF metadata) — MiniCPM/Gemma/Nemotron-এর এলোমেলো উত্তর ঠিক হয়েছে।
- 🔊 **Android অ্যাপে Voice output** — ফোনের Text-to-speech engine, ভাষা/voice/speed/pitch সহ; ৯০ সেকেন্ড নীরব থাকলে থেমে যায়।
- 🧹 **Puter সরানো হয়েছে**।
- 🛠️ Service worker cache bumped to **tanzir-ai-v37**.

</details>

<details>
<summary><b>v1.1.32 — 06 Dec 2026</b></summary>

- 🤗 **মডেল তালিকা Hugging Face থেকে লাইভ** — মোবাইলে শুধু LlamaPal organisation-এর GGUF চ্যাট মডেল, সাইজসহ; ৬ ঘণ্টা ক্যাশ থাকে, নতুন মডেল এলে অ্যাপ আপডেট ছাড়াই দেখা যায়।
- 💻 **PC-তে** Hugging Face-এর জনপ্রিয় GGUF মডেলের তালিকা (llama.cpp / LM Studio / Ollama-র জন্য লিংকসহ)।
- 🖥️ **Tauri 2 desktop app** — `desktop/` ফোল্ডারে Windows/Linux/macOS-এর জন্য একই অ্যাপ।
- 🛠️ Service worker cache bumped to **tanzir-ai-v36**.

</details>

<details>
<summary><b>v1.1.31 — 06 Dec 2026</b></summary>

- 🔊 **Android অ্যাপেও Voice output চালু** — WebView-এ browser speech synthesis নেই; নতুন `NativeTts` plugin এখন ফোনের নিজের Text-to-speech engine ব্যবহার করে।
- 🗣 Voice বাছাই, Speed (0.5×–1.5×) ও Tone/pitch Settings → Voice output থেকেই; প্রতি বাক্য নিজের ভাষায় পড়া হয় (বাংলা বাংলা voice-এ, English English voice-এ), শব্দ মাঝখানে ভাঙে না।
- 🌐 ব্রাউজার ভার্সন আগের মতোই browser speech synthesis ব্যবহার করে।
- 🛠️ Service worker cache bumped to **tanzir-ai-v35**.

</details>

<details>
<summary><b>v1.1.30 — 06 Dec 2026</b></summary>

- 🧠 **নিজের ভেতরেই AI ইঞ্জিন** — APK-এর ভেতরে llama.cpp কম্পাইল করা (arm64), তাই WebGPU নেই এমন ফোনেও offline AI চলবে।
- 📥 Settings → Offline AI (native): মডেল ডাউনলোড, Use, Delete, re-download — সব এক জায়গায়।
- 🧪 **Test AI** বাটন: ফোনেই একটি ছোট উত্তর তৈরি করে ইঞ্জিন যাচাই করা যায়।
- 🛑 Stop সত্যিই থামায় (generation llama.cpp-এর ভেতরেই abort হয়)।
- 🔊 Voice ঠিক: Settings → Voice output-এ voice বাছাই, Speed ও Tone/pitch — বাংলা শব্দ ভাঙে না, প্রতি বাক্য নিজের ভাষায় পড়া হয়।
- 🛠️ Service worker cache bumped to **tanzir-ai-v34**.

</details>

<details>
<summary><b>v1.1.29 — 05 Dec 2026</b></summary>

- 🔄 **In-app APK updates** on Android: checks the deployed site, downloads the new APK and opens the installer.
- 🔌 **Connections form rebuilt** — Base URL (`/v1` or full endpoint), Load available models, Test connection, context limit.
- 🧠 **Auto-compact** for long chats (summarize or trim at a configurable % of the context window).
- 🔒 **Release-signed APK** (keystore outside the repo) instead of a debug build.
- 🛠️ Service worker cache bumped to **tanzir-ai-v33**.

</details>

<details>
<summary><b>v1.1.28 — 05 Dec 2026</b></summary>

- 🎨 **Real app icon** — Android launcher/round/adaptive icons and splash screens are generated from the app logo, and the sidebar brand mark uses the same artwork.
- 🤖 **APK versioning** matches the web app (`1.1.28`).
- 🛠️ Service worker cache bumped to **tanzir-ai-v32**.

</details>

<details>
<summary><b>v1.1.27 — 05 Dec 2026</b></summary>

- 📱 **Android app (APK)** — packaged with Capacitor (`android/`); installs like a normal mobile app and includes the offline model hub.
- 🏗️ **Mobile build** — `npm run mobile:sync` + Gradle, or the GitHub Actions APK workflow; see `docs/MOBILE.md`.
- 🛠️ Service worker cache bumped to **tanzir-ai-v31**.

</details>

<details>
<summary><b>v1.1.26 — 05 Dec 2026</b></summary>

- 📴 **Offline AI (on-device)** — new provider: download a small open model once in Settings → Offline AI models, then chat with no internet, no key and no server (WebLLM + WebGPU; Android Chrome 121+ / desktop Chrome-Edge).
- 📦 **Truly offline runtime** — the WebLLM runtime is now served from this app itself (`dist/webllm.js`) instead of a CDN, so reopening the app after the model download needs zero network.
- 📥 **Model hub** with RAM estimates, download progress, re-download and delete; storage usage is shown and the browser is asked to keep model files permanently.
- 📱 **Mobile-first** — "Add to Home screen" guidance, WebGPU check with a clear message, and a 512-token default cap so tiny models cannot loop forever.
- ⏹️ **Stop works immediately** even while a model is still loading.
- 🧭 **SubQ (Savant)** added as a provider (`api.subq.ai`, 4M-token context) for long-document work when you have a key.
- 🛡️ CSP updated for model downloads (Hugging Face / hf.co), blob workers and SubQ; the service worker never caches model weights.
- 🛠️ Service worker cache bumped to **tanzir-ai-v30**.

</details>

<details>
<summary><b>v1.1.25 — 30 Nov 2026</b></summary>

- 🧠 **Laya Decision Engine** — optional 29th provider: keyless, on-device typed decisions (task, generation need, injection risk, route) via `laya/laya_service.py`; see [laya/README.md](laya/README.md).
- 🛡️ Gate on Laya's calibrated `route`, not a raw confidence number; ambiguous inputs go to review/generative fallback.
- 🛠️ Service worker cache bumped to **tanzir-ai-v29**.

</details>

<details>
<summary><b>v1.1.24 — 19 Nov 2026</b></summary>

- 🐛 **Agnes AI “not working” fixed** — the direct Agnes entry is optional; the default **FLM Free → Auto** path needs no key and already reaches free Agnes models. If you select direct Agnes without a key, Send now focuses the key field and explains both choices, and the failed attempt stays out of history. A pasted-but-unsaved key is saved automatically when you press Send.
- 💬 **Specific error messages** — missing key, invalid key (401/403 with provider detail), HTTP 400, rate limit, server and stream errors, and empty replies each explain the cause and the next step.
- 🫧 **No blank replies** — empty completions are detected in streaming and non-streaming modes; JSON returned by a gateway that ignores `stream: true` is displayed normally.
- 🛡️ **Gateway compatibility** — `stream_options` is retried once without the field on HTTP 400/422, and never sent to Agnes. Agnes free-trial models keep their free label plus 524K context / 65.5K output metadata.
- 🔁 **Automatic keyless failover** — FLM Free failures (network, HTTP 429/5xx, empty reply) retry through the built-in **OmniRoute Free** gateway with `model: "auto"`; bad keys and 400/401/403 errors still show immediately. Partial output is discarded and a small notice identifies the fallback.
- 🛠️ Service worker cache bumped to **tanzir-ai-v28**.

</details>

<details>
<summary><b>v1.1.23 — 19 Nov 2026</b></summary>

- 🆓 **Agnes AI built in as the second provider** — OpenAI-compatible chat (`apihub.agnes-ai.com/v1`), Bearer key. `agnes-2.5-flash` and `agnes-3.0-flash` are included as the currently free text models. Provider picker now offers FLM Free, then Agnes AI (28 built-ins total).
- 🔐 **CSP updated** for Agnes AI in both local and Vercel deployments.
- 📘 Provider catalogue, badges and docs updated.
- 🛠️ Service worker cache bumped to **tanzir-ai-v27**.

</details>

<details>
<summary><b>v1.1.22 — 18 Nov 2026</b></summary>

- ☁️ **Optional cloud “Learn” sync** — Vercel Functions (`/api/learn`, `/api/health`) store corrections in **Turso (libSQL)** or **Supabase Postgres**. See the [Vercel section](#vercel-recommended--static-app--cloud-learn); without a database the app stays local-only.
- 🔒 **Local-first unchanged** — IndexedDB is written first; only a 16-char profile hash, correction text and timestamps reach the optional server. API keys never leave the browser.
- 🧠 **Smarter corrections** — each correction is paired with the question that produced that reply, sanitized, capped and injected as `topic → correction` context for future answers.
- 🛡️ **Hardened API** — field validation, 32 KB body cap, 120 req/min/IP, `no-store`.
- 🐛 **Vercel static build fix** — `dist/index.html` / `dist/sw.js` now reference `app.bundle.js` instead of the broken `dist/app.bundle.js` path when `dist/` is the deployment root.
- 🐛 **Service worker** no longer caches `/api/*`, so sync status and corrections are always fresh.
- 🛠️ Service worker cache bumped to **tanzir-ai-v26**.

</details>

<details>
<summary><b>v1.1.21 — 17 Nov 2026</b></summary>

- 🧹 **Dead gaps removed** — the topbar is a single compact row (provider → model → tools → status → actions) with no empty hole in the middle.
- 📐 **Denser spacing** — tighter sidebar header/list/footer links (Free Private AI got a globe icon and now lines up with the other rows), composer, hints and footer.
- 📱 **Responsive reflow** — 769–980 px puts the model picker on its own full-width line; ≤1100 px hides the READY pill; phones keep the drawer layout.
- ⚡ **Faster rendering on phones** — no backdrop blur on the sidebar/topbar on small screens; solid surfaces instead, plus `prefers-reduced-transparency` support.
- 🧩 Fluidity & stability: `clamp()` topbar padding, `scrollbar-gutter: stable`, balanced welcome heading.
- 🛠️ Service worker cache bumped to **tanzir-ai-v25**.

</details>

<details>
<summary><b>v1.1.20 — 17 Nov 2026</b></summary>

- 🦆 **“Free Private AI” now opens [Duck.ai](https://duck.ai/)** — the sidebar button is a direct link that opens in a new tab. Duck.ai's `frame-ancestors` CSP blocks embedding, so a real link is the only working option. FLM Free remains the in-app default provider.
- 🐛 **Provider + model persist across reload** — the chosen provider and model are saved (previously a refresh reverted to FLM).
- 🐛 **Saved model kept at boot** — the bundled `models-free.json` catalogue loads before the first render, so bundled-only models are no longer replaced on reload.
- 🐛 **Update popup** — visible even when the tab loads in the background, and a pending hide timer can no longer hide it.
- 🐛 **Bengali IME** — Enter while Avro/Ridmik is composing no longer sends the message early.
- 🐛 **Custom provider delete** — asks for confirmation, removes its saved key, and restores a built-in history scope.
- ♿ Accessible names on Speak/Learn and icon buttons (Lighthouse accessibility 100).
- 🔧 Monthly model workflow commits `dist/models-free.json` too; bundled catalogue refreshed to 38 free text models.
- 🛠️ Service worker cache bumped to **tanzir-ai-v24**.

</details>

<details>
<summary><b>v1.1.19 — 17 Nov 2026</b></summary>

- 🐛 **Free Private AI button fix** — on ≤768px screens the button threw `closeSidebar is not defined`; the sidebar now closes directly and Free Private AI opens cleanly on mobile.
- 🛠️ Service worker cache bumped to **tanzir-ai-v23**.

</details>

<details>
<summary><b>v1.1.18 — 17 Nov 2026</b></summary>

- 🆓 **Free Private AI** — one tap in the sidebar starts the built-in free, no-key, no-account provider (FLM Free, `auto` model) **inside the app** — no new tab opens. 64k context · 60 req/min · 20k req/day.
- 🔒 **History stays in this browser** — chats are saved locally (IndexedDB) and listed/managed like any other chat; only your query goes to FLM, never your history.
- 🧹 **Duck.ai external link removed** — duck.ai-এর API cross-origin ব্লক এবং anti-abuse PoW-এর কারণে embed করা সম্ভব নয়; তাই আগের "Duck.ai ↗" বাটন সরিয়ে দেওয়া হয়েছে।
- 🛠️ **Release tooling** — `npm run bump -- <x.y.z> "<date>"` bumps every version file and runs the consistency guard automatically.
- 🛠️ Service worker cache bumped to **tanzir-ai-v22**.

</details>

<details>
<summary><b>v1.1.17 — 17 Nov 2026</b></summary>

- 🦆 **Duck.ai quick link in the sidebar** — a “Duck.ai — free private AI” (FREE chip) button that opens duck.ai in a new tab: free, private, no-login AI chat with the same frontier models you see on Duck.ai (GPT-6 Luna, GPT-5.4 mini, Claude Haiku 5.5, Mistral Small 4, gpt-oss 120B, Gemma 4 31B). Duck.ai’s protocol is cross-origin–blocked and anti-abuse protected, so a native in-app integration isn’t possible — this is the honest, useful alternative; the in-app free models (Pollinations / FLM / Puter / Gemini free) keep working as always.

</details>

<details>
<summary><b>v1.1.16 — 17 Nov 2026</b></summary>

- 🆕 **Free model catalogue auto-updates** — Pollinations’ free list (live `/models`, `paid_only === false` → marked “free”) is synced in the background whenever a saved key exists, and a monthly GitHub Action refreshes the bundled `models-free.json` fallback (`npm run update:models` to regenerate locally). Fresh installs and offline users see the month’s current free lineup.
- 🔁 **Keyless FLM list syncs** — the public `flm.stonech.at/v1/models` endpoint is refreshed on launch, so FLM can expose new models without an app update.
- 🏷️ Models fetched live are free/paid-split honestly (`paid_only` / zero pricing / `:free`); saved model selection is preserved across refreshes.
- 🛠️ Service worker cache bumped to **tanzir-ai-v20**.

</details>

<details>
<summary><b>v1.1.15 — 9 Nov 2026</b></summary>

- 🔊 **Speak on a brand-new reply fixed (root cause)** — the button on a freshly streamed message captured an empty placeholder text, so clicking it did nothing until a reload. It now reads the live message text, so Speak works immediately.
- 🗣️ **Smarter language choice for speech** — the dominant script decides the voice, so an English reply that merely contains “তানজীর” is read in English instead of silently switching to a missing Bengali voice.
- 🎤 **Mic language is fully auto-detected** — no manual picker; typing/speaking Bengali, English, Hindi, Urdu, Arabic and more selects the right recognition language.
- ➕ **New chat fixed** — `+` creates and opens a visible “New chat” entry immediately.
- 📌 **Settings `×` stays visible** — sticky close button while the panel scrolls.
- 🧹 **Settings cleanup** — removed the locked system-identity textarea and the voice-language selector.
- 🛠️ Service worker cache bumped to **tanzir-ai-v19**.

</details>

<details>
<summary><b>v1.1.14 — 9 Nov 2026</b></summary>

- 🎤 **Voice input language auto-detect** — the mic follows the language you type or speak; the manual picker is no longer needed.
- 🔊 **Speak reliability** — replies start immediately instead of waiting for a voice list, and a silent first `speak()` on mobile is retried once.
- 🛑 **Stop state fixed** — the button only shows Stop while audio is genuinely playing and restores itself when playback ends.
- 🔇 **Helpful silent-audio hint** — a small non-blocking hint covers low media volume / Silent mode.
- ➕ **New chat fixed** — `+` immediately creates and opens a visible “New chat” entry.
- 📌 **Settings `×` stays visible** — the close button is sticky while the settings panel scrolls.
- 🧹 **Settings cleanup** — removed the locked system-identity textarea and the manual voice-language picker.
- 🛠️ Service worker cache bumped to **tanzir-ai-v18**.

</details>

<details>
<summary><b>v1.1.13 — 9 Nov 2026</b></summary>

- ✎ **Chat rename fixed** — every conversation has a visible rename button (one tap on mobile); double-click still works on desktop. Manual names are no longer overwritten by the first message.
- 🎤 **Voice input added** — speak instead of typing. Bengali (BD/IN), English, Hindi, Urdu and Arabic; pick the language in Settings. Clear messages for missing mic permission / unsupported browser.
- 🔊 **Speak fixed** — long replies are split into sentence chunks (Chrome no longer stops mid-answer), a second tap stops playback, and the best matching Bengali/English voice is chosen automatically.
- 🔑 **API key section polished** — provider-specific label, required/saved status, 👁 show/hide, Remove button, mobile full-width input, and immediate Free/Paid model refresh on save/remove.
- 🏷️ **Stable version control** — sidebar shows `Version 1.1.13 · Stable` + release date; Developer Info shows the same build info; `npm run build` fails on any version mismatch.
- 📅 **Release dates in README** — stable channel table + dated changelog.
- 🛠️ Service worker cache bumped to **tanzir-ai-v17**.

</details>

<details>
<summary><b>v1.1.12 — 8 Nov 2026</b></summary>

- 🐛 **Update popup loop fixed** — “Reload”/✕ now dismisses the version permanently (localStorage), so the notice never spams again even on a stale cached bundle.
- 🛠️ Service worker cache bumped to **tanzir-ai-v16**; all version files unified at **1.1.12**.

</details>

<details>
<summary><b>v1.1.11</b></summary>

- 🔑 **Per-provider key input in the topbar** — selecting a provider shows its own “\<Provider\> key” input right there: paste → Save (or Enter) → Free/Paid auto-loads. Keyless providers hide it.
- ⚙️ Settings → API keys & connections still shows every provider's status at a glance (🔑 button opens it directly).
- 🛠️ Service worker cache bumped to **tanzir-ai-v15**; all version files unified at **1.1.11**.

</details>

<details>
<summary><b>v1.1.10</b></summary>

- 🔑 **API key input always reachable** — a topbar 🔑 button opens Settings straight at **API keys & connections**, which is now the first section of Settings (22 keyed providers visible immediately, no scrolling).
- 📊 The stats button opens Settings with connections included too.
- 🛠️ Service worker cache bumped to **tanzir-ai-v14**; all version files unified at **1.1.10**.

</details>

<details>
<summary><b>v1.1.9</b></summary>

- 🐛 **API key setup bug fixed** — removing or changing a key now repopulates the Free/Paid boxes immediately; the previous key's model list is never left stale.
- 🧹 Without a key, the model box shows a clear placeholder (“Settings-এ API key সেভ করুন…”), the Paid box hides, and the status pill reads “API KEY REQUIRED”.
- ⚠️ A rejected key surfaces as “Key issue” with a sync-failed note instead of silently keeping the old list.
- 🛠️ Service worker cache bumped to **tanzir-ai-v13**; all version files unified at **1.1.9**.

</details>

<details>
<summary><b>v1.1.8</b></summary>

- 📦 **Free / Paid in separate boxes** — two model boxes when both tiers exist (`Free · 16` / `Paid · 409`); the chosen one stays selected and set, the other parks at its placeholder.
- 🔢 Box labels show live counts (how many free, how many paid), so users don't have to count.
- ⚙️ **API keys live in Settings only** — the topbar key row is removed; save/remove keys from Settings → API keys & connections (models auto-refresh on save).
- 🛠️ Service worker cache bumped to **tanzir-ai-v12**; all version files unified at **1.1.8**.

</details>

<details>
<summary><b>v1.1.7</b></summary>

- 🏷️ **Model capability tags** — dropdown shows context size (`1M` / `256k`), 👁 vision, 🧠 reasoning; full details (context, max output, features) on hover tooltip.
- 📊 **Token stats panel** (📊 button → Settings) — provider, model, context limit, per-reply tokens with usage %, cache tokens, message counts, session cost and dates, with a context-usage progress bar.
- 🗃️ Usage is captured live from every response (OpenAI-compatible, Anthropic and Puter) and stored per conversation — stats survive reload.
- 💰 Free models cost $0.00; paid models estimate cost from provider pricing.
- 🛠️ Service worker cache bumped to **tanzir-ai-v11**; all version files unified at **1.1.7**.

</details>

<details>
<summary><b>v1.1.6</b></summary>

- 🔌 **Live model detection for every API-key provider** — saving a key pulls the live model list from that provider's own `/models` endpoint; the builtin list is only a template until a key is saved.
- 🆓 **Free auto-detected, paid kept marked** — model dropdown splits into “Free (auto-detected)” and “Paid / Other (live)” groups. Free detection is never guessed (pricing = 0 or `:free` suffix only).
- ⚙️ **Settings → API keys & connections** — every provider's connection status at a glance, with per-provider Save / Remove / ↻ refresh. Keys stay in your browser (localStorage) and never leave the device.
- 🔄 Key change or removal auto-refreshes models; a new key never reuses the previous key's synced list (freemium catalogues are per-account); first live free model auto-selects when the saved model disappears.
- 🩹 Bad keys show a “Key issue” state in Settings instead of silent 401/404 errors.
- 🛠️ Service worker cache bumped to **tanzir-ai-v10**; all version files unified at **1.1.6**.

</details>

<details>
<summary><b>v1.1.5</b></summary>

- 🔄 **OpenRouter free models are now live** — saving an OpenRouter API key immediately pulls `https://openrouter.ai/api/v1/models` in the browser and lists only zero-cost models. No more stale hardcoded slugs.
- 🧹 Retired or newly paid models disappear automatically; if the saved model is gone, the app switches to the first live free model.
- ♻️ Refresh button (↻) beside the model picker, 6-hour cache, and background refresh on provider select / key save / “model unavailable for free” errors.
- 🖼️ Vision capability (`architecture.input_modalities`) comes from the live response, so image-capable free models are labelled correctly.
- 💬 Clear Bengali guidance when OpenRouter retires a free slug, including the suggested paid slug.
- 🛠️ Service worker cache bumped to **tanzir-ai-v9**; all version files unified at **1.1.5**.

</details>

<details>
<summary><b>v1.1.4</b></summary>

- 🧠 **Live model awareness** — the system prompt now carries the selected provider, model id and image capability, so the assistant answers “which model are you?” and “can you read images?” correctly instead of guessing.
- 🖼️ **Per-model vision support** — Puter’s **DeepSeek Chat** is marked text-only; attaching an image offers a one-click switch to a vision model (GPT / Claude / Gemini).
- 🏷️ Model dropdown shows capability hints and labels text-only models with **(text only)**.
- 🗣️ Banglish replies stay in Banglish (no Bengali script mixed into Latin words).
- 🛠️ Service worker cache bumped to **tanzir-ai-v8**; all version files unified at **1.1.4**.

</details>

<details>
<summary><b>v1.1.3</b></summary>

- 🏷️ **Version display fixed** — sidebar now reads “Version 1.1.3” (no duplicate `v`); `manifest.json` carries `version` / `version_name` so Android App info shows the real version.
- 🖼️ **Image attachments guarded** — FLM Free / OmniRoute are text-only, so attaching an image now shows clear Bengali guidance instead of an HTTP 400.
- 💬 **Friendly API errors** — 400/401/402/404/413/429/5xx and network failures are explained in Bengali with the next step.
- 🔔 **New update popup** — shows the new version, release notes from `version.json`, and a one-click **Reload** (release notes are pulled live, newest versions only).
- 🛠️ Service worker cache bumped to **tanzir-ai-v7**; all version files unified at **1.1.3**.

</details>

<details>
<summary><b>v1.1.2</b></summary>

- 🛠️ Hardened PWA reload/update chain (SW cache **v6**, `updateViaCache: none`, skip-waiting).
- 💾 **Fixed chat history loss after reload** (local index awaited, no clobbering during late auth check).
- 🎓 **Fixed Bengali “Learn” keys** — Unicode topics no longer collapse to underscores.
- 🧩 Fixed the invisible update-toast overlay (`[hidden]` now wins) + responsive toast.
- 🔐 Server: path-traversal hardening, malformed-URL guard, CSP `wss://` for Puter.
- 🔁 Version files unified at **1.1.2**; dist rebuilt.

</details>

<details>
<summary><b>v1.1.1</b></summary>

- Developer Info panel, legal notice, SupportKori button.
- FLM `max_tokens: 8192` default; provider/limit docs.

</details>

<details>
<summary><b>v1.1.0</b></summary>

- Version badge, PWA install prompt, auto-update toast, `version.json`.
- Bengal-guide pagination fixes; README rewrite.

</details>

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

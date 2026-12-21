<div align="center">

<img src="./docs/banner.svg" alt="Mr.Robot by Tanzir — multi-provider AI chat console" width="100%" />

# <img src="docs/icons/mrrobot-logo.svg" width="38" height="38" alt="" /> Mr.Robot by Tanzir

**A multi-provider AI chat console — cyberpunk UI, Bengali-first, free by default.**
বাংলা-প্রথম AI চ্যাট — ইন্টারনেট ছাড়া offline মডেলেও চলবে, key ছাড়াই শুরু করা যাবে।

[![Live App](https://img.shields.io/badge/🚀_LIVE_APP-iamtanzir.github.io%2Ftanzir--ai-22d3ee?style=for-the-badge&logo=googlechrome&logoColor=white)](https://iamtanzir.github.io/tanzir-ai/)
[![Version](https://img.shields.io/github/v/release/iamtanzir/tanzir-ai?style=for-the-badge)](https://github.com/iamtanzir/tanzir-ai/releases)
[![Released](https://img.shields.io/github/release-date-pre/iamtanzir/tanzir-ai?style=for-the-badge)](https://github.com/iamtanzir/tanzir-ai/releases)
[![License](https://img.shields.io/badge/license-GPL--3.0-blue?style=for-the-badge)](./LICENSE)
[![Providers](https://img.shields.io/badge/providers-305%2B-f472b6?style=for-the-badge)](#-providers)
[![PWA](https://img.shields.io/badge/PWA-installable-0ea5e9?style=for-the-badge)](#-platforms--downloads)

[**🚀 Live App**](https://iamtanzir.github.io/tanzir-ai/) · [**📘 বাংলা সেটআপ গাইড**](./Mr.Robot%20by%20Tanzir_Chat_Setup_Guide_Bangla.docx) · [**🗒️ Changelog**](./CHANGELOG.md) · [**🐞 Report a bug**](https://github.com/iamtanzir/tanzir-ai/issues) · [**💖 Support the developer**](https://www.supportkori.com/tanzirahmed)

</div>

---

## Downloads

Latest release: [GitHub Releases](https://github.com/iamtanzir/tanzir-ai/releases/latest) · Version history: [Tags](https://github.com/iamtanzir/tanzir-ai/tags)

- <img src="docs/icons/android.svg" width="16" height="16" alt="" /> **Android:** [MrRobot.apk](https://github.com/iamtanzir/tanzir-ai/releases/latest/download/MrRobot.apk) (direct install) · [MrRobot.aab](https://github.com/iamtanzir/tanzir-ai/releases/latest/download/MrRobot.aab) (Google Play bundle)
- <img src="docs/icons/windows.svg" width="16" height="16" alt="" /> **Windows:** `MrRobot-Setup.exe` (installer) · `MrRobot-Portable.exe` · `MrRobot-Windows-x64.zip`
- <img src="docs/icons/linux.svg" width="16" height="16" alt="" /> **Linux:** `MrRobot-Linux-x86_64.AppImage` · `MrRobot-Linux-amd64.deb` · `MrRobot-Linux-x64.tar.gz`
- <img src="docs/icons/apple.svg" width="16" height="16" alt="" /> **macOS:** `MrRobot-macOS-arm64.dmg` (Apple Silicon) · `MrRobot-macOS-x64.dmg` (Intel) · `MrRobot-macOS-AppleSilicon.zip` / `MrRobot-macOS-Intel.zip`
- <img src="docs/icons/apple.svg" width="16" height="16" alt="" /> **iOS:** `MrRobot-iOS.ipa` (unsigned, sideload with AltStore/Sideloadly) · `MrRobot-iOS.xcarchive.zip`
- **Everything else:** `MrRobot-Web.zip` (static site) · `MrRobot-Source.zip` (clean source) · `MrRobot-All-Platform-Builds.zip` (every package + `START-HERE.md`) · `SHA256SUMS.txt`

All of the above are attached to every [release](https://github.com/iamtanzir/tanzir-ai/releases/latest).

Source for any version can be browsed with the branch/tag switcher above. Release notes: [CHANGELOG.md](./CHANGELOG.md). Publishing to app stores: [store/STORES.md](./store/STORES.md) · [PLAY_STORE.md](./PLAY_STORE.md).

---

## 🖼️ Preview

<table>
  <tr>
    <td align="center" width="34%"><img src="./docs/screenshot-chat.png" alt="Chat with তানজীর" width="100%" /><br/><sub><b>Chat</b> — streaming Markdown replies</sub></td>
    <td align="center" width="34%"><img src="./docs/screenshot-providers.png" alt="Providers & API keys" width="100%" /><br/><sub><b>Providers</b> — built-in + 305+ presets</sub></td>
    <td align="center" width="34%"><img src="./docs/screenshot-settings.png" alt="Settings" width="100%" /><br/><sub><b>Settings</b> — locked identity, temperature, streaming</sub></td>
  </tr>
</table>

---

## Highlights

- **Free by default** — FLM Free needs no signup and no API key; OpenCode Zen free models are listed live (chat auto-routes via FLM, see Providers note).
- **Truly offline AI on Android** — a real native llama.cpp engine runs GGUF models on-device. Downloads pause/resume, survive app kills, and keep running in the background.
- **One chat, any model** — switch provider/model any time, even mid-answer and between offline ⇄ online. History is per-device, never per-provider.
- **Vision that just works** — attach a photo and get an answer: Kilo's free Nano Omni reads images with no key at all, and a photo turn auto-routes to a vision model even when a text model is selected (see [Vision](#-vision--ছবি-পড়া)).
- **Bengali-first, correctly rendered** — bundled Noto Sans Bengali shapes conjuncts identically on every device, offline included; Bengali TTS voice output.
- **Looks like yours** — System / Deep Space / OLED Black / Paper skins, 8 accent presets plus a custom colour picker, and a reduce-motion switch. The choice is applied before first paint and stays on the device.
- **Learns and stays current** — the *Learn* button saves your corrections; a central skills pack (`skills.json`) syncs daily when online and keeps working offline afterwards.
- **Private by design** — no accounts, no ads, no analytics. Chats and API keys never leave your device except to the provider *you* pick.
- **Everywhere** — Android APK/AAB, Windows, Linux, macOS, iOS (unsigned IPA), and installable web/PWA.

---

## 🚀 Quick start

1. Open the [**live app**](https://iamtanzir.github.io/tanzir-ai/) (or the Workers mirror: https://ai.tanzir-ahmed.workers.dev/).
2. Default provider is **FLM Free (no key)** — just type and press **Send**.
3. For other providers: open **Providers & API keys**, pick a provider, paste your key, **Save key** — keys stay in your browser only.
4. Offline AI (Android app): **Settings → Offline AI**, download a model once (Qwen2.5 0.5B recommended for Bengali), tap **Use**, then chat with no internet.

---

## 📱 Platforms & downloads

Every release ships binaries for all platforms — grab the current version from the [latest release](https://github.com/iamtanzir/tanzir-ai/releases/latest):

| Platform | File | Notes |
|---|---|---|
| <img src="docs/icons/android.svg" width="16" height="16" alt="" /> Android | `MrRobot.apk` | Direct install; in-app updates are **pausable/resumable** and user-initiated |
| <img src="docs/icons/googleplay.svg" width="16" height="16" alt="" /> Android (Play) | `MrRobot.aab` | Google Play build — updates via Play Store, no scan prompt |
| <img src="docs/icons/windows.svg" width="16" height="16" alt="" /> Windows | `MrRobot-Setup.exe`, `MrRobot-Portable.exe`, `MrRobot-Windows-x64.zip` | Publisher: **Tanzir Ahmed**; setup installs WebView2 if missing |
| <img src="docs/icons/linux.svg" width="16" height="16" alt="" /> Linux | `MrRobot-Linux-x86_64.AppImage`, `MrRobot-Linux-amd64.deb`, `MrRobot-Linux-x64.tar.gz` | AppImage needs `chmod +x`; tarball needs GTK/WebKit |
| <img src="docs/icons/apple.svg" width="16" height="16" alt="" /> macOS | `MrRobot-macOS-arm64.dmg`, `MrRobot-macOS-x64.dmg`, plus `.zip` builds | Apple Silicon and Intel; unsigned builds open with right-click → Open |
| <img src="docs/icons/apple.svg" width="16" height="16" alt="" /> iOS | `MrRobot-iOS.ipa` + `MrRobot-iOS.xcarchive.zip` | Unsigned — AltStore/Sideloadly sign it with your Apple ID |
| Web / PWA | `MrRobot-Web.zip` or install from the live site | WebLLM offline models need WebGPU |
| Verify | `SHA256SUMS.txt` | Checksums for every download in the release |
| Everything | `MrRobot-All-Platform-Builds.zip` | All packages + `START-HERE.md` + clean source in one archive |

Uploading to stores yourself? See [store/STORES.md](./store/STORES.md).

---

## 🔌 Providers

42 built-in providers, 305+ one-tap presets from the live models.dev catalog, plus unlimited custom OpenAI-compatible endpoints (Settings → Providers & API keys → Custom provider).

- **No key needed:** FLM Free (default, auto-router over free gateways with failover), Kilo AI Gateway (`:free` models answer anonymously — default is the vision-capable Nemotron 3 Nano Omni), OVH AI Endpoints (anonymous free tier)
- **Free with a free key:** OpenCode Zen*, FreeAI†, Aion Labs, Google Gemini, Groq, Cerebras, SambaNova, NVIDIA NIM, Z.ai (GLM), Agnes AI, Hugging Face, Pollinations, OrcaRouter, Runcrate, BazaarLink, Plugsky, DeepInfra, Novita, Hyperbolic, AIML API
- **Bring your own key:** OpenAI, Anthropic (Claude), Mistral, DeepSeek, xAI (Grok), Together, Fireworks, Perplexity, Cohere, OpenRouter (free models labelled), Jina AI (vision, cheap)
- **Local / self-hosted:** Ollama, LM Studio, Laya Decision, SubQ (Savant), OmniRoute gateway, Free-LLM Router (localhost:4000)

†FreeAI (freeai.com) is a free OpenAI-compatible API with a free token (Settings → API). Its endpoint currently sends no CORS headers for this app's origin, so browser/WebView chats may fall back to FLM Free with a notice.

\*Zen's chat endpoint sends no CORS headers, so browsers cannot call it directly — chats automatically route through FLM Free with a visible notice. The model list still syncs live from Zen.

Live model lists auto-refresh (6-hour cache) whenever a key is saved — free models are detected honestly (`:free` slugs / zero pricing), never guessed.

---

## 👁️ Vision — ছবি পড়া

Attach a photo (📎) and ask about it — vision-capable models read the image and answer right in the chat.

- **Free vision by default:** Kilo AI Gateway ships with **Nemotron 3 Nano Omni (`:free`, vision)** as its default model — verified live with real photos, no key and no card. The other two Kilo `:free` models (Nemotron 3.5 Lightning, Beam) are text-only and stay available for text. (Lightning actually rejects images with HTTP 400 — that's exactly what the routing below prevents.)
- **Auto-route, never blocked:** if a text-only model is selected and you attach a photo, that turn automatically goes to the same provider's vision model — a short notice in the bubble says so. Your selected text model stays selected for the next text turn; switch it yourself any time in the model dropdown.
- **No lost photos, no bloated replay:** image data is sent only to vision-capable models. Older image turns are replayed as a placeholder instead of resending megabytes every turn, and the latest image turn is always kept when the conversation auto-compacts.
- **Cheaper images:** photos are resized to a 1024px long edge (JPEG) before sending — same readable detail, far fewer vision tokens.
- **Offline vision (Android):** vision GGUF models load with their `mmproj` projector in the native engine; with a text-only offline model, an attached photo falls back to on-device OCR instead of failing.

---

## 📴 Offline AI

**Android app (native):** models run in a compiled llama.cpp engine — no WebGPU, no server. The hub lists live Hugging Face mobile models (LlamaPal) plus curated built-ins (Qwen2.5 0.5B, SmolLM2 360M, Llama 3.2 1B). Downloads are resumable across network drops and app restarts (**Pause / Resume / Discard** on each card), continue in the background via a foreground service, and the engine shows live prefill progress. Import your own `.gguf` from device storage too.

**Honest note:** tiny English-centric models (LFM2.5-350M, SmolLM2) cannot write Bengali script well — the app detects this and suggests Qwen2.5 0.5B in-chat. For serious Bengali offline chat, use Qwen2.5 0.5B (or larger when available).

**Browser/desktop:** WebLLM + WebGPU models, downloaded once and cached locally.

---

## 🧠 Skills & Learn

- **Learn button** (on any AI reply): teach a correction once — future chats apply it. Stored locally; optional cloud sync if you deploy the included `/api/learn` backend (see `db/` schemas).
- **Central skills pack:** `skills.json` in this repo syncs automatically (daily, when online) — identity, language/script rules, answering style, capabilities, math/code/translation behaviour. Your own corrections always win over the pack; offline, the last synced pack keeps applying.
- **Custom providers:** add any OpenAI-compatible endpoint with your own models/context limits.

---

## 🔒 Privacy & security

- No account, no ads, no analytics, no tracking.
- Chats, API keys and settings live only on your device (IndexedDB/localStorage).
- Network calls go only to the provider you selected (with your key) and to model/update downloads you initiate.
- Minimal permissions; the Google Play build removes the APK-install permission entirely.
- Full policy: [privacy.html](./privacy.html)

---

## 🧱 Project structure

```
index.html / styles.css   app shell + cyberpunk UI (all fonts bundled, no CDN)
app.js                    providers, chat, offline hub, skills sync, updates
db.js                     IndexedDB: chats + Learn corrections
offline-webllm.js         WebLLM offline runtime (browser/desktop)
skills.json               central skills pack (synced by the app)
store/ + PLAY_STORE.md    app-store upload guides and listing texts
android/                  Capacitor app + native llama.cpp (LlamaNative, ApkInstaller)
desktop/src-tauri/        Tauri 2 desktop shell (Windows/Linux/macOS)
scripts/                  version bump/guard, llama.cpp fetcher, release packaging + verification
.github/workflows/        release-all (all platforms), android APK, monthly model sync
```

---

## 🛠️ Build from source

```bash
npm install
npm test             # unit tests (app.js pure functions + guard scripts)
npm run build        # version guard + Rollup bundle → dist/
npm run serve        # local web server
node scripts/probe-providers.mjs --chat   # check keyless providers are alive
```

Android (needs JDK 21, Android SDK, NDK 28.2 — see `docs/MOBILE.md`):

```bash
npm run native:fetch     # vendored llama.cpp sources (pinned)
npx cap sync android
cd android
./gradlew assembleDirectRelease   # GitHub APK (in-app updates)
./gradlew bundlePlayRelease       # Google Play AAB
```

Releases are cut with `npm run bump -- <x.y.z> "<date>"`, which keeps every version file in sync and fails the build on any mismatch.

Desktop (Tauri 2 — needs Rust stable and the platform toolchain from `desktop/README.md`):

```bash
npm run build
cd desktop/src-tauri
npx tauri build --bundles nsis        # Windows installer (.exe)
npx tauri build --bundles dmg         # macOS (.dmg + .app)
npx tauri build --bundles appimage,deb  # Linux (.AppImage + .deb)
node ../../scripts/assemble-desktop.mjs x86_64-pc-windows-msvc   # rename to release file names
```

The **Release all platforms** workflow builds the web bundle, Android APK/AAB (when the signing
secrets are set), unsigned iOS IPA, and the Windows/Linux/macOS installers on each platform's own
runner. It then checks every archive, writes `START-HERE.md` and `SHA256SUMS.txt`, and attaches the
whole set to an existing release tag — so a fix can replace the binaries of the same release without
raising the version:

```bash
gh workflow run release-all.yml -f tag=<existing tag>
```

---

## 🐞 Troubleshooting

| Symptom | Fix |
|---|---|
| Old UI after an update (web) | The app now auto-reloads into the new bundle; if still stuck, tap **Reload** in the update toast or hard-refresh once |
| `Failed to fetch` with OpenCode Zen | Expected CORS block — chat automatically answers via FLM Free with a notice |
| Offline answers are fragments / not Bengali | That model can't write Bengali script — switch to Qwen2.5 0.5B in the Offline AI hub |
| `API key missing for …` | Open Providers & API keys, paste the key, **Save key**, then send again |
| Play Protect says "This app may be harmful" | The GitHub APK no longer requests the APK-install permission (that permission is what Play Protect reacts to). Updates are handed to the system browser, which downloads and installs them. If a warning still appears it is the generic unknown-sideload warning: tap the app and choose to keep it, or install from Google Play. |
| Photo won't attach / "ছবি পড়তে পারে না" | That model/provider has no vision model — pick Kilo → Nemotron 3 Nano Omni (free, no key) or any model marked vision; with a vision sibling in the same provider the photo turn auto-routes instead of failing |
| History looks empty after reload | Chats are stored per browser/device — check you opened the same browser/PWA you chatted in |

---

<div align="center">

## 💖 Support the Developer

[![Support on SupportKori](https://img.shields.io/badge/💖_SUPPORT_THE_DEVELOPER-SupportKori-FFDD00?style=for-the-badge&labelColor=111827)](https://www.supportkori.com/tanzirahmed)

**Mr.Robot built by Tanzir Ahmed** · *Optimized for free AI providers*

</div>

---

## 📄 License

**GNU General Public License v3.0** (GPL-3.0) — free to use, modify, and share.
If you distribute a modified version, it must stay open source under the same
license. See [LICENSE](./LICENSE) for the full text. Bundled fonts are under the SIL Open Font License (see `fonts/NOTICE.txt`).

<div align="center">

© 2026 Tanzir Ahmed — **Mr.Robot by Tanzir**

**Powered by Tanzir**

[Live App](https://iamtanzir.github.io/tanzir-ai/) · [Repository](https://github.com/iamtanzir/tanzir-ai) · [Issues](https://github.com/iamtanzir/tanzir-ai/issues) · [Support](https://www.supportkori.com/tanzirahmed)

</div>

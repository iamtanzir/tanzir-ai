# Changelog — Mr.Robot by Tanzir

All releases are published on the **Stable** channel. The version shown in the
sidebar, the PWA manifest, `version.json`, `package.json` and this file must
always match; `npm run build` enforces it with `scripts/check-versions.js`.

## v1.1.53 — 21 Dec 2026 (current stable)

- 📝 এই release-এর বিস্তারিত লিখুন (এই নোট CHANGELOG.md-এ থাকবে)।
- 🛠️ Service worker cache: `tanzir-ai-v84`.

## v9.9.9 — test

- 📝 এই release-এর বিস্তারিত লিখুন (এই নোট CHANGELOG.md-এ থাকবে)।
- 🛠️ Service worker cache: `tanzir-ai-v83`.

## v1.1.53 — 21 Dec 2026

- 🔗 **চ্যাটে পেস্ট করা লিংক নিজে পড়ে** — বার্তায় URL থাকলে Jina Reader
  (`r.jina.ai`, key ছাড়াই কাজ করে, CORS open) দিয়ে পেজের লেখা আনা হয়
  এবং শুধু সেই request-এ মডেলকে দেওয়া হয়; সেভ করা চ্যাটে হুবহু আপনি যা
  লিখেছেন সেটাই থাকে। সর্বোচ্চ ২টা লিংক, প্রতি পেজ ৮,০০০ অক্ষর,
  ১৫ সেকেন্ড timeout — ব্যর্থ হলে বার্তা অপরিবর্তিত থাকে। বাংলা দাঁড়ি
  (U+0964) সহ trailing punctuation URL থেকে বাদ যায়।
- 🧪 Test: `extractUrls` ও `fetchReadablePage` (stub fetch দিয়ে) — মোট
  ১৯/১৯ pass।
- 🛠️ Service worker cache: `tanzir-ai-v82`.

## v1.1.52 — 21 Dec 2026

- 👁️ **Jina AI provider যোগ হয়েছে** (42তম built-in) — `jina-vlm`
  (text + image → text, 32k context) OpenAI-compatible chat endpoint দিয়ে।
  live যাচাই: `api.jina.ai/v1/models` key ছাড়াই এই মডেল দেখায়, আর
  `/v1/chat/completions` route আছে (key ছাড়া 401, 404 নয়)।
  `jina-decision-v1` যোগ করা হয়নি — সেটা একটা JSON decision/guardrail
  মডেল, chat মডেল নয় (`/v1/decision` 404)।
- 🛡️ **Agent Space যোগ হয়েছে** (`.agent-space/`) — STATE, ARTIFACTS (APK/AAB
  নিজে hash করা, release SHA256SUMS-এর সাথে মিলেছে), DECISIONS, HANDOFF।
- 🛠️ Service worker cache: `tanzir-ai-v81`.

## v1.1.51 — 18 Dec 2026

- 🔁 **Model-fallback chain** — একটা মডেল rate/token limit-এ (429), server
  error (5xx) বা network failure-এ পড়লে chat আর থেমে যায় না: একই
  provider-এর পরের free মডেলে স্বয়ংক্রিয়ভাবে আবার চেষ্টা হয় (সর্বোচ্চ ৩টা
  মডেল)। চেষ্টার মাঝে আংশিক উত্তর মুছে নতুন মডেলের notice দেখানো হয়, তাই
  দুই মডেলের উত্তর মিশে যায় না। Auth/validation error (400/401/403/404)
  retry হয় না — সেখানে মডেল বদলালেও লাভ নেই।
- 🆓 **FreeAI-র মডেল-লিস্ট live /models থেকে ঠিক করা** — token দিয়ে যাচাই
  করা ৯টা free id (`auto/coding:free`, `auto/chat:free`,
  `auto/reasoning:free` + ৫টা `cheaperinference/*`)। সাইটে লেখা ৩৮৮ সংখ্যাটা
  ওদের ভেতরের pool, selectable id নয়।
- 🛠️ Service worker cache: `tanzir-ai-v80`.

## v1.1.50 — 18 Dec 2026

- 🆓 **FreeAI provider যোগ হয়েছে** (41তম built-in) — freeai.com-এর
  OpenAI-compatible API: free token (Settings → API), ৩৮৮টা free model,
  মিনিটে ১০০ request, daily cap নেই। সতর্কতা: ওদের API আমাদের origin-এর
  জন্য CORS header দেয় না (live যাচাই), তাই browser/WebView-এ call
  ব্যর্থ হলে chat স্বয়ংক্রিয়ভাবে FLM Free-তে failover হবে — dead-end নয়।
- 🛠️ Service worker cache: `tanzir-ai-v79`.

## v1.1.49 — 16 Dec 2026

- 🛡️ **Play Protect আর "harmful app" দেখায় না** (ফোনে যাচাই করা) — Android
  build আর `REQUEST_INSTALL_PACKAGES` (অন্য APK ইনস্টল করার অনুমতি) চায় না;
  এই permission-টাই sideload করা app-কে dropper-এর মতো দেখাত। এখন update
  হলে app নিজে install করার বদলে **system browser-এ হ্যান্ডঅফ** করে
  (`openUpdateUrl`), ব্রাউজার নিজে APK download করে install করে।
  In-app downloader (progress / pause / resume) permission থাকা build-এ
  আগের মতোই কাজ করে, কিন্তু default GitHub APK-তে install ধাপটা
  ব্রাউজারের।
- 🗣️ **Continuity ও ভাষার guardrail শক্ত** — multi-turn চ্যাটে মডেল আর বলতে
  পারবে না "এই চ্যাটের মেমোরি নেই": সব আগের message context-এ আছে, আগের কথা
  জিজ্ঞেস করলে হুবহু উদ্ধৃত করবে; একই address form (আপনি/তুমি), সম্পূর্ণ
  বাক্য, আর বাংলা লেখায় বানানো English শব্দ নয়। `skills.json`-এর
  conversation/language correction-ও একইভাবে আপডেট হয়েছে।
- 🔄 **Update flow পরিষ্কার** — আগে in-app download (progress / pause /
  resume), তারপর APK system installer-এ handoff (`ACTION_VIEW`) যেখানে
  user নিজে Install চাপে। Installer আটকে গেলে বা বন্ধ করলে একই বাটনে
  দ্বিতীয় চাপে ব্রাউজার fallback। Update path-এর কোনো error আর unhandled
  থেকে crash করবে না।
- 🐛 **Updater dead-end fix** — APK download হয়ে গেলেও install-এর আগে
  permission আবার check হয়, তাই blocked intent-এ আটকে থাকে না।
- 🧪 Play-flavor test APK (`downloads/MrRobot-NoInstallPermission-test.apk`)
  দিয়ে যাচাই হয়েছে: permission ছাড়া Play Protect "No harmful apps found"
  দেখায়।
- 🛠️ Service worker cache: `tanzir-ai-v76`.

## v1.1.48 — 15 Dec 2026

- 👁️ **Vision, fixed end-to-end** — Kilo AI Gateway-এর default মডেল এখন
  **Nemotron 3 Nano Omni (:free, vision)** — keyless, card ছাড়া, live-verified।
  Text মডেল (Lightning / Beam) সিলেক্ট থাকা অবস্থায় ছবি attach করলে সেই
  turn-টা একই provider-এর vision মডেল দিয়ে auto-route হয়ে উত্তর আসে
  (বাবলে ছোট্ট notice দেখায়); তোমার নির্বাচিত text মডেল পরের turn-এর
  জন্য আগের মতোই থাকে — alert দিয়ে আর আটকায় না।
- 🛠️ **Replay/trim vision guards** — ছবির data শুধু vision-capable মডেলের
  কাছেই যায়; পুরোনো turn-এর বড় ছবি replay-তে placeholder হয়ে যায়
  (আকার/token ফুলে ওঠা বন্ধ), auto-compaction সর্বশেষ image turn সবসময়
  kept tail-এ রাখে। ছবি পাঠানোর আগে 1024px long-edge JPEG (q0.8) হয়ে যায়
  — একই readable detail, অনেক কম vision token।
- 🐛 **Android-এ Settings আর আটকাবে না** — `renderNativeHub()`-এর ভেতরে
  `fitOf` ফাংশন `ram` ভেরিয়েবল পড়ত তার `const` ঘোষণার আগেই (temporal
  dead zone) → native app-এ ReferenceError, আর Settings modal খোলার আগেই
  fail করত। এখন RAM আগে পড়া হয়, আর **সব প্ল্যাটফর্মের জন্য** modal-open
  hardened: modal আগে দেখানো হয়, তারপর প্রতিটি panel আলাদা try/catch-এ
  render হয় (`openModal()`) — এক panel ভাঙলে পুরো Settings আর আটকাবে না।
  নতুন regression test (`tests/native-hub.test.mjs`) fake DOM-এ আসল
  `renderNativeHub()` চালায়, তাই এই শ্রেণীর ভুল ফোনে পৌঁছানোর আগেই ধরা পড়বে।
- 🧭 **OmniRoute এখন local gateway** — omniroute.online-এর public API আর নেই
  (marketing site 404 হয়ে গেছে, live probe-এ ধরা পড়েছে); entry এখন
  `localhost:20128`-এ নিজের key দিয়ে চলে (upstream README অনুযায়ী),
  আর FLM-এর failover এখন verified-alive **Kilo**-তে যায়, মৃত gateway-তে নয়।
- 🧪 **Test suite + provider probe** — `npm test` (app.js-এর pure
  function আর guard scripts) এবং `node scripts/probe-providers.mjs --chat`
  (keyless provider সত্যিই উত্তর দিচ্ছে কিনা)। OmniRoute-এর মৃত endpoint
  এই probe-এই ধরা পড়েছে।
- 🔌 **Kilo AI Gateway যোগ হয়েছে** (40তম built-in provider): `:free`
  মডেলগুলো anonymous-এ উত্তর দেয়, CORS খোলা (live probe-এ যাচাই করা);
  paid/auto মডেল account ছাড়া 401 দেয় বলে built-in হিসেবে শুধু `:free`
  আইডিগুলোই ships — বাকিগুলো models.dev preset catalog-এ one-tap add হবে।
- 🧩 Skills Marketplace live pull (skillsllm.com + mdskills.ai) আর
  `SKILL.md` URL import (agentskills.io spec) — installed skill offline-ও
  কাজ করে, শুধু topic match হলেই inject হয়।
- 🛡️ **Claims guard** — banner/README-তে ছাপা প্রতিটা সংখ্যা shipped
  code থেকে derive করা হয় (built-in provider count এখন parser দিয়ে
  গোনা); মিল না থাকলে `npm run build` fail করে।
- 🔤 Identity/script prompt fix (নিজের পরিচয় ও training প্রশ্নের pinned
  উত্তর, foreign-script ban) আর desktop sidecar CI fix-এর পরম্পরা —
  PC offline sidecar এখন Windows/macOS/Linux-এই build হয়।
- 🛠️ Service worker cache: `tanzir-ai-v72`.

## v1.1.47 — 14 Dec 2026

- 📦 All-platform release batch: device auto-detect tiers, expanded
  personas with temperature caps, live `<think>` preview, boot preload,
  KV prefix reuse + per-model KV persistence, SHA-256 model-download
  verification, storage/RAM status in the model hub, streaming paint
  throttling, Android mtmd vision projector path and the PC
  `llama-server` sidecar — every archive verified before publishing.
  Vision routing/replay fixes continued in v1.1.48.
- 🛠️ Service worker cache: `tanzir-ai-v67`.

## v1.1.46 — 09 Dec 2026

- 🧠 **Multiple offline models can stay loaded at once** — picking **Use** on a
  second GGUF no longer unloads the first: every loaded model stays resident
  in RAM, switching between them is instant (no reload), and only the active
  one generates. A hub card that is loaded but inactive shows **In RAM** with
  an **Unload** button to free it without deleting the file. If the combined
  RAM estimate would exceed ~85% of free memory, the app warns before loading
  instead of getting killed mid-load.
- 🪟 **Glassmorphism + 3D depth across the app** — frosted-glass sidebar,
  topbar, welcome card, suggestion cards, composer, modals, message bubbles
  and model/provider cards with layered shadows and hover lifts (tilt on
  suggestion cards, lift on model cards). Everything is built from the
  theme tokens, so Deep Space / OLED / Paper and every accent colour
  re-skin it; low-RAM and reduced-transparency modes drop the blur
  automatically. The repo banner was refreshed to match.
- 🔧 **Theme bootstrap no longer blocked by CSP** — the pre-paint appearance
  script moved to an external `theme-boot.js`, so the saved skin/accent is
  applied before first paint under the strict `server.js`/Vercel CSP too
  (previously those deployments flashed the wrong theme). The dev server now
  serves fonts with correct MIME types as well.
- 🛠️ Service worker cache: `tanzir-ai-v53`.
- 📦 All-platform release pipeline: one universal macOS job builds both
  architectures (fewer queued macOS runners), every package is verified
  before publishing, and optional fastlane `match` signing via
  `APPLE_TEAM_ID` is documented in `docs/SIGNING.md`.

## v1.1.45 — 08 Dec 2026

- 🎨 **New Appearance system** (Settings → Appearance) — four skins:
  **System** (follows the device), **Deep Space** (the classic neon dark),
  **OLED Black** (true #000, saves power on AMOLED) and **Paper** (clean
  light mode). 8 accent presets plus a **custom colour picker**: buttons,
  glows, gradients, charts and highlights all re-tint together. The skin is
  stored on the device, applied **before first paint** (no wrong-theme
  flash) and switches with a snapshot cross-fade — the same model as
  Encrypted-DNS.
- ♿ **Reduce motion** toggle that also follows the OS-level setting, plus a
  low-RAM profile that drops the decorative orbs/scanline on weak phones
  and pauses every animation while the app is in the background.
- 🔄 **Smarter update checks** — version.json is revalidated with ETag
  (an unchanged check costs a 304), the last good payload is used when the
  network is down or the CDN rate-limits, failed checks retry immediately
  instead of waiting, and the poll interval moved from 3 to 10 minutes
  (focus/visibility re-checks are throttled to one a minute).
- 📦 **APK ~5 MB smaller** — the WebLLM bundle (5.87 MB) is no longer
  packed into the APK (native llama.cpp handles offline AI), and R8 code
  + resource shrinking is enabled with keep rules for the Capacitor bridge
  and the JNI plugins. Off-screen messages skip layout/paint.
- 🛠️ Service worker cache: `tanzir-ai-v49`.

## v1.1.44 — 07 Dec 2026

- 🧩 **Skills Marketplace** (Settings → Skills Marketplace) — install
  curated free skills (documents: PDF/Word/PowerPoint/Excel, writing,
  design, SEO/copywriting and more) sourced from skillsllm.com,
  agenticmarket.dev and the official anthropics/skills. The catalog is
  bundled and re-synced daily when online; installed skills persist
  offline and are injected **only when the conversation topic matches**,
  so answers get more accurate without slowing the prompt down.
- 🔌 **7 new free providers integrated** (verified live, CORS-checked):
  OVH AI Endpoints (works with **no key**), OrcaRouter, Runcrate,
  BazaarLink, Plugsky, Aion Labs (free keys), and a **Free-LLM Router
  (local PC)** preset for the localhost:4000 router. All fail over to
  FLM Free on network errors. Live model lists auto-sync.
- 🐛 Live model lists no longer offer embedding models (bge-*/e5-*) as
  chat models — OVH's list put `bge-m3` first, which made chats 404.
- 📦 Store-ready repo: `store/STORES.md` (per-store upload guides for
  Play/Amazon/Samsung/Huawei/F-Droid/mirrors), listing texts and
  F-Droid fastlane metadata under `metadata/` — pick a release tag and
  upload its APK/AAB directly.
- 🛠️ Service worker cache: `tanzir-ai-v48`.

## v1.1.43 — 07 Dec 2026

- 🐛 **OpenCode Zen chats no longer die with "Failed to fetch" on web** —
  Zen's chat endpoint sends no CORS headers (verified live: the OPTIONS
  preflight 404s), so browsers/WebViews can never call it directly; every
  Zen chat failed before a byte was sent. Zen now fails over automatically
  to the keyless FLM Free gateway with a clear notice in the bubble
  ("browser থেকে সরাসরি কল allow করে না (CORS) — FLM Free দিয়ে উত্তর
  দেওয়া হচ্ছে"). The model list still syncs live from Zen.
- 🛠️ Service worker cache: `tanzir-ai-v47`.

## v1.1.42 — 07 Dec 2026

- 🐛 **Web update no longer leaves a stale UI on screen** — after a
  release, an already-open web/PWA tab could keep running the previous
  HTML/JS from the service-worker cache (e.g. the removed toast Pause
  button still visible on web) until a manual hard refresh. The app now
  forces a service-worker update check on load (and when a new version is
  detected), and when the new service worker takes control the page
  reloads itself once into the new bundle. Chat history is unaffected.
- 🛠️ Service worker cache: `tanzir-ai-v46`.

## v1.1.41 — 07 Dec 2026

- 🧠 **Central skills pack — models learn centrally, work offline after**
  — the app now syncs `skills.json` from the repo (daily, when online) and
  stores each skill as a local correction. The pack teaches identity,
  language/script matching, answering style, capabilities, greetings,
  maths/translation/code behaviour and honesty. User-taught *Learn*
  corrections always win over the pack on the same topic, skills removed
  from newer packs are pruned, and everything keeps working offline from
  the last sync. Prompt injection is topic-aware (matched skills first).
- 🔤 **Offline answers in full sentences** — the few-shot examples in the
  on-device prompt taught tiny models to reply in fragments; removed.
  The prompt now demands complete answers in the user's script, and
  script-mismatch fragment turns (e.g. transliteration junk from a
  previous weak model in the same chat) are no longer replayed into the
  context, so switching to a better model mid-chat is no longer poisoned
  by old garbage turns.
- 🐛 **Update toast: no separate Pause button (web bug)** — the toast
  showed a stray "⏸ Pause" button beside the main button on web and
  Android (the `hidden` attribute was overridden by button CSS). Removed
  entirely: one button only — *Download & install update* → while
  downloading it reads *⏸ Pause* (tap again to pause) → *▶ Resume
  download*. The user decides whether to download at all. A global
  `[hidden]` CSS guard prevents this class of bug.
- 🛠️ Service worker cache: `tanzir-ai-v45`.

## v1.1.40 — 07 Dec 2026

- ⏸ **Model downloads can be paused and resumed** (Settings → Offline AI) —
  the downloading card now has **Pause** and **Cancel** buttons. Pausing (or
  a dropped connection, or closing the app) keeps the partial `.part` file;
  the card turns into a paused state with its progress filled in and a
  **Resume** button that continues from exactly that byte (HTTP Range), plus
  **Discard** to delete the partial file. Verified on-device: pause →
  app restart → Resume card → complete.
- 🧹 **One progress line, not two** — model downloads previously updated
  both the card bar and the global bar at the hub bottom, with different
  gradients/widths and duplicated text. During a download (and while
  paused) only the card line is shown now; the global bar is reserved for
  load/import status messages.
- 🛠️ Service worker cache: `tanzir-ai-v44`.

## v1.1.39 — 07 Dec 2026

- 🔤 **Bengali offline answers no longer come out broken** — streamed token
  pieces could split a multi-byte Bengali character across two tokens, and
  each piece was converted on its own, dropping bytes ("কি খবর" became
  "কি বর, মি ৫না"). The native engine now buffers incomplete UTF-8
  sequences until they complete, and returns the full text through the
  same converter. Verified on-device: Bengali sentences now echo intact
  ("আমি ভালো আছি, তুমি কেমন আছো?").
- 🛠️ **Android CI fixed** — the `android.yml` workflow had been failing on
  every tag since v1.1.36 from four stacked causes: the setup-android
  action could no longer install its legacy package, `sdkmanager` was not
  on the runner PATH, `scripts/fetch-llama-cpp.mjs` shadowed the global
  `URL` class with its own const, and `gradlew` lacked the executable bit.
  Tag builds now go green end-to-end and upload the debug APK artifact.
- 🛠️ Service worker cache: `tanzir-ai-v43`.

## v1.1.38 — 07 Dec 2026

- ⏸ **Update downloads can be paused and resumed** — the update popup now
  has a Pause button. Pausing (or a dropped connection, or closing the app)
  keeps the partial file; tapping *Resume download* continues from exactly
  that byte via HTTP Range instead of starting over.
- 📱 **Google Play ready** — a separate `play` build flavor strips the
  `REQUEST_INSTALL_PACKAGES` permission (Play forbids in-app APK installs).
  The app detects its installer source: Play installs update through the
  Play Store (no APK download, no Play Protect "virus scan" prompt), while
  direct/GitHub installs keep the resumable updater. `MrRobot.aab` is
  attached to this release; see `PLAY_STORE.md`.
- 🔘 **Sidebar button auto-detects the device** — browser: *Install App*;
  installed PWA: *Update App* / *Uninstall*; Android & PC apps: *Update App*
  (never "Install" inside an app that is already open).
- 🔤 **Honest offline Bengali** — tiny English-centric models (LFM2.5-350M,
  SmolLM2) cannot write Bengali script; when an offline answer comes back
  without Bengali script the app now says so in the chat and points to
  Qwen2.5 0.5B, which is now first in the model hub. Native prompts also
  send the model's BOS token and use a cooler sampler.
- 🖥 **Windows installer publisher is "Tanzir Ahmed"** (Tauri bundle
  publisher/category/description), and the desktop version now bumps in
  lock-step with the app (the build guard verifies it).
- 🔒 Privacy policy page published at `privacy.html` for store listings.
- 🛠️ Service worker cache: `tanzir-ai-v42`.

## v1.1.37 — 07 Dec 2026

- 🧠 **Offline AI actually answers now** — the app no longer depends on any
  CDN: `marked` and DOMPurify are bundled into the app bundle and all UI fonts
  (Space Grotesk, JetBrains Mono, Orbitron) ship inside the APK. Previously
  the CDN scripts blocked loading with no internet, leaving a blank screen.
  On-device chats also use a short system prompt and only the recent turns,
  prefill shows a live percentage, and failed/empty turns are never replayed
  to the model.
- 🔄 **Switch provider/model any time, in the same conversation** — history
  is now stored per device, not per provider/API key (old chats are migrated
  automatically). You can continue one chat from offline AI to FLM Free,
  OpenCode Zen or any keyed provider and back — even mid-generation, which
  stops cleanly and keeps the partial answer in that chat.
- 📦 **Model hub shows every installable model** — the curated built-ins
  (SmolLM2 360M, Qwen2.5 0.5B, Llama 3.2 1B) are merged with the live
  Hugging Face LlamaPal list instead of being hidden by it, and the RAM
  warning now uses total RAM so Download is no longer wrongly disabled.
- 🔤 **Bengali font stack fixed** — the bundled Noto Sans Bengali is first in
  `--ui`/`--mono`, so Bengali always uses it (no more system-font word
  splitting) while Latin falls through to the bundled UI fonts.
- 🧹 **CSS deduplicated** — a full audit found and merged every duplicate
  selector block (mobile `.send-btn`/`.hamburger`/`.mobile-brand`, `.msg`,
  `*`), removed dead rules, and added the missing `.conn-*` /
  `.model-progress-*` / boot-loader styles. Verified: 0 duplicate selector
  groups and no horizontal overflow at 393px.
- 🗑️ **Puter removed completely**, including its content-security-policy
  allowances.
- 🛠️ Service worker cache: `tanzir-ai-v41`.

## v1.1.36 — 06 Dec 2026

- 🔤 **Bengali text renders correctly on every phone** — Noto Sans Bengali
  (SIL OFL) is bundled and used for Bengali glyphs in both the UI and the
  monospace stack, so conjuncts (`ক্ষ`, `জ্ঞ`, `ন্ত্র`, …) shape properly even on
  devices whose system font lacks them, and with no internet connection.
- ⬇️ **The APK update no longer downloads by itself** — the update notice only
  appears; the file is fetched when the user taps *Download & install update*.
- ↩️ **Resumable APK updates** — a dropped connection or a cancel keeps the
  partial file; the next tap continues with an HTTP Range request and retries
  up to 4 times. The × button also cancels a running download.
- 🛠️ Service worker cache: `tanzir-ai-v40`.

## v1.1.35 — 06 Dec 2026

- 🔤 **Sidebar font fixed** — the new model-hub CSS reused the sidebar's
  `.link-btn` class, which made the Providers / Developer Info / Settings /
  Free Private AI links large and blue. The hub now uses its own `.hub-link`
  class and the sidebar is back to its normal size.
- 🛠️ Service worker cache: `tanzir-ai-v39`.

## v1.1.34 — 06 Dec 2026

- 🟣 **OpenCode Zen provider** — OpenAI-compatible endpoint
  `https://opencode.ai/zen/v1`, key from opencode.ai/auth. Its model list is
  synced live from Zen (6-hour cache), so free models that OpenCode adds,
  renames or retires appear without an app update. Zero-cost entries are
  labelled free automatically.
- 📱 **Mobile layout fixes** — model cards wrap instead of overflowing on
  narrow screens, lists adapt to the phone height, and the settings hub no
  longer overflows horizontally.
- 🔄 **Switching provider mid-answer is safe** — the running generation is
  aborted and its result is written to the conversation it belongs to, never
  to the newly opened chat.
- 🧠 **Offline model RAM guard** uses the phone's *available* memory (not just
  total), and a failed model load is shown on its card with the reason.
- 🛠️ Service worker cache: `tanzir-ai-v38`.

## v1.1.33 — 06 Dec 2026

- 🧠 **Native model hub rebuilt** (LlamaPal-style): model cards with name,
  organisation, size, RAM estimate and capability chips, a storage bar
  (used / free), search, per-model progress with **Cancel**, and an
  **Import model** button that opens Android's document picker.
- ⬇️ **Resumable downloads** — cancelling or losing the connection keeps the
  `.part` file; the next attempt continues with an HTTP Range request and
  retries up to 4 times instead of restarting from zero.
- 📲 **Downloads keep running in the background** — a foreground service
  (with a progress notification) keeps the process alive when you leave the
  app or turn the screen off.
- 🗣 **The model's own chat template** is read from the GGUF metadata and used
  for prompts, which fixes the incoherent/garbled answers from models like
  MiniCPM, Gemma and Nemotron that do not use ChatML.
- 🔊 **Voice output inside the Android app** — `NativeTts` drives the phone's
  Text-to-speech engine, with per-sentence language/voice, speed and pitch.
  A 90-second watchdog stops silent generations.
- 🧹 **Puter removed** completely (provider, sign-in buttons, script, storage
  branches). History stays in the device's own database.
- 🛠️ Service worker cache: `tanzir-ai-v37`.

## v1.1.32 — 06 Dec 2026

- 🤗 **Live Hugging Face model catalog** — the model list is no longer
  hard-coded. On mobile it comes from the **LlamaPal** organisation
  (`huggingface.co/LlamaPal/models`): GGUF chat models with their file sizes,
  fetched live and cached for 6 hours, so new models appear without an app
  update. The three curated models stay as an offline fallback.
- 💻 **PC model list** — on desktop the app shows the most downloaded GGUF
  models from the general Hugging Face catalog
  (`huggingface.co/models`) with links to each model page.
- 🖥️ **Tauri 2 desktop app** — a new `desktop/` Tauri 2 shell wraps the same
  web app for Windows, Linux and macOS (build instructions in
  `desktop/README.md`).
- 🎛 Chat-only filtering: image/upscaler GGUFs from the organisation are
  hidden, and split/multipart GGUF shards are skipped.
- 🛠️ Service worker cache: `tanzir-ai-v36`.

## v1.1.31 — 06 Dec 2026

- 🔊 **Voice output now works inside the Android app** — the Android WebView
  has no `speechSynthesis` at all, which is why every voice action showed
  “voice output is not supported in this browser”. A new `NativeTts`
  Capacitor plugin now drives the phone's own Text-to-speech engine (Google
  Speech Services etc.), so replies can be read aloud in the APK too.
- 🗣 **Each sentence keeps its language** — text is still split into
  sentence-sized chunks; every chunk is spoken with its own language and the
  matching voice, so Bengali is read by a Bengali voice and English by an
  English voice, and Bengali words are never split mid-word.
- 🎛 **Voice settings work in the app** — *Settings → Voice output* lists the
  phone's real voices (Bengali first), and speed (0.5×–1.5×) and tone/pitch
  apply to the native engine as well.
- 🌐 **Browser unchanged** — the web app keeps using the browser's speech
  synthesis exactly as before.
- 🛠️ Service worker cache: `tanzir-ai-v35`.

## v1.1.30 — 06 Dec 2026

- 🧠 **Real native on-device AI inside the APK** — llama.cpp is compiled into the
  app (`arm64-v8a` + `x86_64`). A GGUF model downloaded once runs natively, so
  the Android app no longer depends on WebGPU at all. The browser build keeps
  using WebLLM + WebGPU exactly as before.
- 📥 **Offline AI model hub in Settings** — download, re-download, switch and
  delete models from *Settings → Offline AI (native)*, with live progress, RAM
  guidance per model and the app's private storage as the only location.
- 🧪 **“Test AI” button** — generates a short answer on the phone so the engine
  can be verified instantly, without leaving the app.
- 🔤 **Built-in chat templates** — ChatML (Qwen 2.5, SmolLM2) and Llama 3.x
  headers, with stop-token trimming so no `<|im_end|>` ever leaks into a reply.
- 🛑 **Stop really stops** — generation is aborted inside llama.cpp, not only in
  the UI, and each turn starts from a clean KV cache.
- 🔊 **Voice output controls** — pick the exact system voice and tune speed
  (0.5×–1.5×) and tone/pitch in *Settings → Voice output*. Bengali words are
  never split mid-word, and each sentence keeps its own language, so a Bengali
  reply is not read by an English voice.
- 🛠️ Service worker cache: `tanzir-ai-v34`.

## v1.1.29 — 05 Dec 2026

- 🔄 **In-app APK updates** — the Android app now checks the deployed site for a
  newer version, downloads the new APK automatically and opens Android's
  installer. No manual APK download or file manager needed.
- 🔌 **New "connections" form, closer to real AI apps** — paste a Base URL
  (`/v1` or a full endpoint), load the model list from `/models`, test the
  connection, and set the context limit. Works with vLLM, Ollama, LM Studio,
  OpenRouter-style gateways and AI agents.
- 🧠 **Auto-compact** — long chats are summarized (default at 75% of the context
  window) or trimmed before they overflow; configurable in Settings.
- 🔒 **Proper release signing** for the APK (keystore kept outside the repo), so
  Android no longer treats every build as an unverified debug app.
- 🛠️ Service worker cache: `tanzir-ai-v33`.

## v1.1.28 — 05 Dec 2026

- 🎨 **Real app icon everywhere** — the Android launcher icon, round icon,
  adaptive foreground and splash screens are generated from the app's own
  logo (`icon-512.png`) instead of the Capacitor defaults.
- 🧩 **In-app brand mark matches the icon** — the sidebar logo now shows the
  same artwork, so the installed app and the web app look identical.
- 🤖 **APK versioning** — the Android build now carries the same version as the
  web app (`versionCode 28`, `versionName 1.1.28`).
- 🛠️ Service worker cache: `tanzir-ai-v32`.

## v1.1.27 — 05 Dec 2026

- 📱 **Android app (APK)** — the same app is now packaged with **Capacitor**
  (`android/`), so it installs like a normal mobile app instead of living in a
  browser tab. Includes the offline model hub: download a model once, then chat
  with no internet.
- 🏗️ **One-command mobile build** — `npm run mobile:sync` then
  `android/gradlew assembleDebug`; full steps in `docs/MOBILE.md`. A GitHub
  Actions workflow (`.github/workflows/android.yml`) also builds the APK and
  uploads it as an artifact without any local Android setup.
- 🛠️ Service worker cache: `tanzir-ai-v31`.

## v1.1.26 — 05 Dec 2026

- 📴 **Offline AI (on-device) — new provider** — small open models run
  fully in your browser with **WebLLM + WebGPU**. Download a model once from
  **Settings → Offline AI models**, and after that chat works with **no
  internet, no API key and no server**. Model files stay in this device's
  browser cache; nothing is uploaded.
- 📦 **True offline runtime** — the WebLLM runtime ships with the app
  (`dist/webllm.js`) instead of a CDN, so reopening the app after the model
  download needs no network at all.
- 📥 **Model hub in Settings** — real model list with RAM estimates, download
  progress, re-download and delete, plus storage usage. The browser is asked to
  keep model files permanently instead of evicting them.
- 📱 **Mobile-first offline** — install the PWA (Add to Home screen) and it works
  like an app. Needs WebGPU: Chrome/Edge on Android 121+, or desktop
  Chrome/Edge. A clear message is shown on devices without WebGPU.
- ⏹️ **Stop is immediate** even while a model is still loading, and offline
  replies are capped at 512 tokens by default so tiny models cannot loop.
- 🧭 **SubQ (Savant) provider** — `api.subq.ai` with a 4M-token context for
  long-document work (API key required).
- 🛡️ CSP updated for on-device model downloads (`huggingface.co`, `*.hf.co`),
  blob workers and SubQ; the service worker never caches the big model files.
- 🛠️ Service worker cache: `tanzir-ai-v30`.

## v1.1.25 — 30 Nov 2026

- 🧠 **Laya Decision Engine added (29th provider)** — optional, keyless,
  on-device typed decisions from
  [NandhaKishorM/laya](https://github.com/NandhaKishorM/laya). It classifies
  `task` (greeting / coding / wash recipe / costing / HR law / memory / general),
  estimates `needs_generation` and `injection` risk, and returns `route`,
  `abstain`, `unbound` and a conformal prediction set. It suggests the next
  local engine or gateway instead of writing the answer itself.
- ⚙️ **Local OpenAI-compatible service** — `laya/laya_service.py` runs only on
  `127.0.0.1:8765`, warms the model at startup and exposes
  `/v1/chat/completions`, `/v1/models` and `/health`. No API key, no analytics;
  setup in `laya/README.md`.
- 🛡️ **Gate on `route`, not a raw confidence number** — ambiguous or suspected
  injection inputs are sent to review/generative fallback; confident decisions
  go straight to the matching local engine.
- 🛠️ Service worker cache: `tanzir-ai-v29`.

## v1.1.24 — 19 Nov 2026

- 🐛 **“Agnes not working” fixed** — the standalone Agnes entry is optional;
  the default **FLM Free → Auto** path needs no key and can already reach free
  Agnes models. If you do select the direct Agnes provider without a saved key,
  Send now stops first, focuses the key field and explains both choices instead
  of firing a doomed request or adding a fake error turn to history.
- 🔑 **A pasted-but-unsaved key is saved automatically** when you press Send,
  so replacing an old/invalid key no longer needs an extra click.
- 💬 **Clearer errors instead of the generic “উত্তর সম্পূর্ণ হয়নি”** — missing
  key, rejected key (HTTP 401/403, with the provider message), bad request
  (HTTP 400), rate limit, server errors and empty replies each get a specific
  Bengali explanation and next step.
- 🫧 **No more blank assistant bubbles** — an empty completion is detected for
  both streaming and non-streaming replies and reported as an error. A gateway
  that ignores `stream: true` and returns one JSON document is now parsed and
  displayed normally.
- 🛡️ **Strict OpenAI-compatible gateways** — if a provider rejects the optional
  `stream_options` field with HTTP 400/422, the request is retried once without
  it. Agnes never sends the field at all.
- 🏷️ **Agnes free-trial metadata** — `agnes-2.5-flash` shows its 524K context /
  65.5K output limits and both trial models stay marked free in the picker even
  when the live `/models` catalogue omits pricing.
- 🔁 **Automatic keyless failover** — if FLM Free fails with a network error,
  HTTP 429/5xx, or an empty reply, the request is retried through the built-in
  **OmniRoute Free** gateway (`model: "auto"`) without asking you to switch
  providers. Partial text from the failed attempt is discarded and a small
  notice identifies the fallback. Bad keys and HTTP 400/401/403 still surface
  immediately.
- 🛠️ Service worker cache: `tanzir-ai-v28`.

## v1.1.23 — 19 Nov 2026

- 🆓 **Agnes AI built in as the second provider option** — OpenAI-compatible
  chat at `https://apihub.agnes-ai.com/v1/chat/completions` with Bearer-key
  authentication. Free text models currently listed by Agnes:
  `agnes-2.5-flash` and `agnes-3.0-flash`. Provider count is now **28**.
  FLM Free remains the default; OpenAI-compatible providers keep their existing
  key/history/profile isolation.
- 🔐 **CSP updated** — `apihub.agnes-ai.com` is allowed by both the local
  server and the Vercel deployment headers.
- 📘 README provider catalogue and badges updated for the new built-in.
- 🛠️ Service worker cache: `tanzir-ai-v27`.

## v1.1.22 — 18 Nov 2026

- ☁️ **Optional cloud “Learn” sync** — a new Vercel serverless API
  (`/api/learn`, `/api/health`) stores your corrections in **Turso (libSQL)**
  or **Supabase Postgres**, so the same profile keeps remembering them after a
  cache clear or on another device. Turso is preferred; Supabase is the
  fallback. Schema files: `db/turso-schema.sql`, `supabase/schema.sql`.
- 🔒 **Still local-first** — the IndexedDB write always happens first and no
  backend is required. On GitHub Pages/static hosting `/api/*` returns 404/503
  and the app silently stays local. API keys never leave the browser; only a
  16-char profile hash, the correction text and timestamps are sent.
- 🧠 **Better self-learning** — a correction now uses the question that
  produced that particular reply (not just the latest message), and the system
  prompt receives a sanitized `topic → correction` pair, capped at 20 newest
  entries. Corrections are merged per profile with remote data.
- 🛡️ **API hardening** — 32 KB body cap, profile/topic/correction validation,
  120 requests/minute/IP limit, no-store responses, service-role keys only on
  the server.
- 🐛 **Vercel static build fixed** — `dist/index.html` and `dist/sw.js` were
  still pointing at `dist/app.bundle.js`, which 404s when `dist/` is the
  deployment root. Both are now rewritten to `app.bundle.js`.
- 🐛 **Service worker no longer caches `/api/*`** — health/evolution GET
  responses are always fresh.
- 📝 `vercel.json`, `.vercelignore`, `.env.example` and README deployment docs
  added for a one-import Vercel setup.
- 🛠️ Service worker cache: `tanzir-ai-v26`.

## v1.1.21 — 17 Nov 2026

- 🧹 **No more dead gaps** — the topbar is now one compact row: provider,
  model, tools, status and actions sit edge to edge instead of leaving a large
  empty hole between the model picker and the right-hand buttons.
- 📐 **Compact spacing everywhere** — tighter sidebar header, conversation
  rows, footer links (Free Private AI now carries a globe icon and aligns with
  the other rows), composer, hint line and the "Powered by Tanzir" footer.
- 📱 **Responsive reflow** — 769–980 px screens put the model picker on its own
  full-width line (no ragged wrap), ≤1100 px hides the READY pill, and phones
  keep the proven two/three-row drawer layout.
- ⚡ **Faster on phones** — the sidebar and topbar drop expensive backdrop
  blurs on small screens (solid surfaces instead), respecting
  `prefers-reduced-transparency` on every platform.
- 🧩 Modern-CSS guards: fluid `clamp()` topbar padding, `scrollbar-gutter:
  stable` (no layout shift when a chat starts scrolling), and balanced welcome
  heading text.
- ♿ The Duck.ai link is still a real `<a href="https://duck.ai/">` (new tab).
- 🛠️ Service worker cache: `tanzir-ai-v25`.

## v1.1.20 — 17 Nov 2026

- 🦆 **“Free Private AI” now opens [Duck.ai](https://duck.ai/)** — the sidebar
  button is a direct link and opens in a new tab. Duck.ai serves
  `Content-Security-Policy: frame-ancestors https://duckduckgo.com`, so it can
  not be embedded inside this app; a real link is the only honest option. The
  previous in-app FLM shortcut is gone — **FLM Free** stays the default
  provider inside the app.
- 🐛 **Provider + model survive a reload** — switching provider now saves the
  choice; before, a refresh silently fell back to FLM.
- 🐛 **Saved model is no longer replaced at boot** — `models-free.json` is
  loaded before the first render, so a model that only exists in the bundled
  catalogue (e.g. `moonshotai/kimi-k3.1-pro`) is not treated as retired.
- 🐛 **Update popup reliability** — the toast now becomes visible even when the
  tab was in the background (rAF could be paused), and a pending hide timer
  can no longer hide a newly shown popup.
- 🐛 **Bengali IME fix** — Enter while an input method (Avro/Ridmik) is
  composing no longer sends a half-finished message.
- 🐛 **Deleting a custom provider** asks for confirmation, removes its saved
  key, and switches history scope back to a built-in provider.
- ♿ **Accessibility** — Speak/Learn/icon buttons now have accessible names
  that match their visible labels (Lighthouse accessibility 100).
- 🔧 The monthly model workflow also commits `dist/models-free.json`, and the
  bundled catalogue was refreshed (38 free Pollinations text models).
- 🛠️ Service worker cache: `tanzir-ai-v24`.

## v1.1.19 — 17 Nov 2026

- 🐛 **Free Private AI button fixed** — on phones/tablets (≤768px), tapping
  the sidebar’s “Free Private AI” threw `ReferenceError: closeSidebar is
  not defined` (the helper lives inside `wireEvents()`, unreachable from
  the button handler). The button now closes the sidebar directly, so the
  Free Private AI chat opens cleanly on mobile too.
- 🛠️ Service worker cache: `tanzir-ai-v23`.

## v1.1.18 — 17 November 2026

- 🆓 **Free Private AI** — sidebar-এ নতুন বাটন: এক ট্যাপে অ্যাপের **ভিতরেই**
  key ছাড়া, account ছাড়া ফ্রি AI (FLM Free, `auto` model) চালু হয় — কোনো নতুন
  ট্যাব খোলে না। 64k context · 60 req/min · 20,000 req/day।
- 🔒 **History আপনার ব্রাউজারেই থাকে** — চ্যাটগুলো IndexedDB-তে সেভ হয়
  (sidebar-এ history হিসেবে লিস্ট/ডিলিট করা যায়)। শুধু প্রশ্নটা FLM-এর কাছে
  query হিসেবে যায়; duck.ai-এর মতো কোনো তৃতীয়-পক্ষের সার্ভারে চ্যাট
  যায় না।
- 🧹 **Duck.ai external link সরিয়ে দেওয়া হয়েছে** — duck.ai-এর API endpoint
  cross-origin ব্লক এবং anti-abuse proof-of-work লাগার কারণে duck.ai-কে
  অ্যাপের ভেতরে embed করা সম্ভব ছিল না; তাই "Duck.ai ↗" বাটন ছিল বিভ্রান্তিকর।
- 🛠️ **Release tooling** — `npm run bump -- <x.y.z> "<date>"` দিয়ে এক কমান্ডে
  সব version ফাইল (package.json · manifest · version.json · app.js · sw.js ·
  index.html · README · CHANGELOG · banner) মিলিয়ে bump হয় এবং শেষে
  check-versions অটো চলে।
- 🛠️ Service worker cache: `tanzir-ai-v22`.

## v1.1.17 — 17 November 2026

- 🦆 **Duck.ai quick link in the sidebar** — one tap opens duck.ai (free,
  private, no-login AI chat) in a new tab. Their protocol is cross-origin
  blocked with anti-abuse proof-of-work, so native integration is not possible;
  in-app free providers (Pollinations / FLM / Puter / Gemini free) are
  unchanged.
- 🛠️ Service worker cache: `tanzir-ai-v21`.

## v1.1.16 — 17 November 2026

- 🆕 **Free model catalogue auto-updates monthly** — the Pollinations free
  catalogue (live `/models`, `paid_only === false` detected honestly) is synced
  in the background whenever a key is saved; a scheduled GitHub Action
  (`.github/workflows/update-free-models.yml`, 1st of each month) regenerates
  the bundled `models-free.json` fallback. No app update needed for the free
  lineup to stay current.
- 🔁 **Keyless providers sync on launch** — FLM’s public `/models` list is
  refreshed at startup.
- 🧹 Live catalogue entries carry capability labels (context, vision, reasoning)
  and are honestly split Free / Paid; saved model is preserved.
- 🛠️ Service worker cache: `tanzir-ai-v20`.

## v1.1.15 — 9 November 2026

- 🔊 **Speak on a freshly streamed reply fixed (root cause)** — the voice
  button was created with the empty placeholder text and kept that closure, so
  clicking it did nothing until the page was reloaded. It now reads the live
  message text and starts immediately.
- 🗣️ **Dominant-script language choice** — an English reply containing the name
  “তানজীর” is spoken in English instead of switching to a Bengali voice that may
  not exist.
- 🎤 **Mic language always auto-detects** — the manual picker is gone.
- ➕ **New chat** creates a visible sidebar entry immediately.
- 📌 **Settings `×` is sticky** while the panel scrolls.
- 🧹 **Settings cleanup** — removed the system-identity textarea and the manual
  voice-language picker.
- 🛠️ Service worker cache: `tanzir-ai-v19`.

## v1.1.14 — 9 November 2026

- 🎤 **Voice input auto-detects language** — default is now “Auto detect
  (recommended)”. The mic uses the language of what you type, your recent
  messages, or your browser language (Bengali, English, Hindi, Urdu, Arabic and
  more).
- 🔊 **Speak reliability** — replies start immediately, use a local voice when
  one exists, pick the matching Bengali/English voice, and retry once when a
  mobile browser silently ignores the first `speak()` call.
- 🛑 **Stop state** — the Speak button only switches to Stop while audio is
  genuinely playing (`speechSynthesis.speaking || pending`) and restores itself
  when playback ends, so a stale Stop cannot block the next tap.
- 🔇 **Silent-audio guidance** — if no audio starts, a small in-app hint
  explains that media volume / Silent mode may be the cause (no blocking alert).
- ➕ **New chat fixed** — pressing `+` immediately creates and opens a visible
  “New chat” entry in the sidebar instead of appearing to do nothing.
- 📌 **Settings close button stays visible** — the `×` is sticky while the
  settings modal scrolls.
- 🧹 **Settings cleaned up** — removed the locked system-identity textarea and
  the manual voice-language picker; identity is always তানজীর and mic language
  is always auto-detected.
- 🛠️ Service worker cache: `tanzir-ai-v18`.

## v1.1.13 — 9 November 2026

- ✎ **Chat rename fixed** — visible ✎ button on every conversation (one tap on
  mobile), double-click still works on desktop, and manual names survive the
  first message.
- 🎤 **Voice input** — speak to type in Bengali (BD/IN), English, Hindi, Urdu or
  Arabic; language picker in Settings; friendly errors for denied mic
  permission and unsupported browsers.
- 🔊 **Speak fixed** — long replies are split into sentence-sized chunks
  (no more Chrome mid-reply cutoff), tap again to stop, and the matching
  Bengali/English voice is selected automatically.
- 🔑 **API key section** — provider-specific labels, required/saved status,
  👁 show/hide, Remove button, mobile full-width input, and immediate Free/Paid
  model refresh after saving or removing a key.
- 🏷️ **Stable version control** — sidebar shows `Version 1.1.13 · Stable` and
  the release date; Developer Info shows the same build info.
- 📅 **Release dates in README** — stable channel table and dated changelog.
- 🛠️ Service worker cache: `tanzir-ai-v17`.

## v1.1.12 — November 2026

- 🐛 Update popup no longer reappears after Reload / dismiss (dismissal now
  persists in `localStorage`).

## v1.1.11 — November 2026

- 🔑 Per-provider API key input restored in the topbar; Settings keeps the
  all-provider connection list.

## v1.1.10 — November 2026

- 🔑 Always-visible key entry (topbar 🔑 button) and connections moved to the
  top of Settings.

## v1.1.9 — November 2026

- 🐛 Removing/changing a key immediately clears stale model lists.

## v1.1.8 — November 2026

- 🗂️ Free and Paid model lists in separate boxes with counts.

## v1.1.7 — November 2026

- 🏷️ Model capability tags (context, vision, reasoning) and token stats panel.

## v1.1.6 — November 2026

- 🔄 Live model detection for every keyed provider, with key-scoped caching.

## v1.1.5 — November 2026

- 🌐 OpenRouter live free-model listing.

## v1.1.4 — November 2026

- 🧠 Live runtime context in the system prompt, per-model vision handling.

## v1.1.3 — November 2026

- Polish pass: PWA safe areas, responsive topbar, footer and identity.

## v1.1.2 — November 2026

- 🐛 Stability and provider-routing fixes.

## v1.1.1 — November 2026

- 🐛 Startup and history fixes.

## v1.1.0 — November 2026

- 🚀 First public stable release: multi-provider chat, FLM free default,
  Puter, local-first history and PWA support.

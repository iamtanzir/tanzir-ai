/* Tanzir AI — multi-provider chat (OpenAI-compatible + Anthropic) */
// Markdown + sanitising are bundled locally, never fetched from a CDN: with no
// network the old CDN <script> tags blocked parsing and left the app blank.
import { marked } from "marked";
import DOMPurify from "dompurify";

const APP_VERSION = "1.1.53";
const APP_CHANNEL = "Stable";
const APP_RELEASE_DATE = "21 Dec 2026";
const STORAGE_PREFIX = "tanzirai:";
const SETTINGS_KEY = STORAGE_PREFIX + "settings";
const APIKEYS_KEY = STORAGE_PREFIX + "apikeys";
const PROVIDER_KEY = STORAGE_PREFIX + "provider";
const MODEL_KEY = STORAGE_PREFIX + "model";
const CUSTOM_PROVIDERS_KEY = STORAGE_PREFIX + "customProviders";

const BUILTIN_PROVIDERS = {
  flm: { id:"flm", label:"FLM Free (no key)", type:"openai", needsKey:false, auth:"none",
    endpoint:"https://flm.stonech.at/v1/chat/completions",
    // If this keyless gateway is down/rate-limited, retry the same request via
    // the next verified keyless gateway before showing an error. (OmniRoute is
    // no longer a public API — it is a local gateway now, see its entry.)
    failover:"kilo",
    hint:"No signup, no key — verified free public API: 60 req/min, 20,000 req/day, 64k input / 8k output tokens.",
    defaultMaxTokens: 8192,
    supportsImages: false,
    models:[{id:"auto",label:"Auto (free, no key)",ctx:64000,maxOut:8192,vision:false}]},
  opencode: { id:"opencode", label:"OpenCode Zen (FREE)", type:"openai", needsKey:true, auth:"bearer",
    endpoint:"https://opencode.ai/zen/v1/chat/completions",
    // Zen's chat route sends no CORS headers (verified live: OPTIONS
    // preflight 404s with no Access-Control-Allow-*), so browsers and
    // WebViews can never call it directly — every chat died with
    // "Failed to fetch". (/models works fine.) Route chats through the
    // keyless FLM gateway instead, with a visible notice.
    failover: "flm",
    hint:"opencode.ai/auth → API key (free models cost $0). নোট: Zen-এর chat endpoint browser থেকে সরাসরি কল CORS-এ block হয়, তাই chat FLM Free দিয়ে উত্তর দেবে।",
    // Fallback only: the live /models list refreshes automatically (6h cache)
    // whenever OpenCode adds or renames a model, so no app update is needed.
    models:[
      {id:"grok-code",label:"Grok Code (free)",vision:false,free:true},
      {id:"big-pickle",label:"Big Pickle (free)",vision:false,free:true},
      {id:"qwen3-coder",label:"Qwen3 Coder (free)",vision:false,free:true},
      {id:"kimi-k2",label:"Kimi K2 (free)",vision:false,free:true},
      {id:"glm-4.6",label:"GLM 4.6 (free)",vision:false,free:true}]},
  // Kilo AI Gateway — verified live (14 Dec 2026): :free models answer
  // anonymously with CORS `*`, no key, no card. Paid/auto models 401
  // without an account, so only :free ids are listed as built-ins.
  // Mixed catalog: Nano Omni is vision-capable (verified live with real
  // images), Lightning/Beam are text-only — per-model vision flags below
  // gate the attach UI, so a photo on Lightning never reaches the API.
  kilo: { id:"kilo", label:"Kilo AI Gateway (FREE, no key)", type:"openai", needsKey:false, auth:"none",
    endpoint:"https://ai-gateway.kilo.ai/api/v1/chat/completions",
    hint:"No key needed for :free models (anonymous, CORS open). Sign in at kilo.ai only for paid/auto models.",
    models:[
      {id:"nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free",label:"Nemotron 3 Nano Omni (free, vision)",vision:true,free:true},
      {id:"nvidia/nemotron-3.5-lightning:free",label:"Nemotron 3.5 Lightning (free)",vision:false,free:true},
      {id:"reflection/beam-free",label:"Beam (free)",vision:false,free:true}]},
  // FreeAI by Cheaper Inference (freeai.com) — free OpenAI-compatible API
  // with a free token from Settings → API (388 free models advertised,
  // 100 requests/min, no daily cap). Verified 18 Dec 2026: /models and chat
  // answer 401 without a token, and the API sends no CORS headers for our
  // origin, so a browser/WebView chat fails over to FLM with a notice.
  freeai: { id:"freeai", label:"FreeAI (FREE models)", type:"openai", needsKey:true, auth:"bearer", failover:"flm",
    endpoint:"https://www.freeai.com/api/v1/chat/completions",
    hint:"freeai.com → Settings → API → Create token (free)। নোট: browser/WebView থেকে CORS block হতে পারে — সেক্ষেত্রে FLM Free দিয়ে উত্তর আসবে।",
    // Verified against the live /models response (18 Dec 2026) with a real
    // token: these are the free ids the API actually exposes. The site's
    // "388 free models" is the pool behind auto/*, not selectable ids.
    models:[
      {id:"auto/coding:free",label:"Auto: coding (free)",vision:false,free:true,ctx:128000},
      {id:"auto/chat:free",label:"Auto: fast chat (free)",vision:false,free:true,ctx:128000},
      {id:"auto/reasoning:free",label:"Auto: reasoning (free)",vision:false,free:true,ctx:128000},
      {id:"cheaperinference/nemotron-3.5-lightning-free",label:"Nemotron 3.5 Lightning (free)",vision:false,free:true},
      {id:"cheaperinference/glyph-cluster",label:"Glyph Cluster (free)",vision:false,free:true},
      {id:"cheaperinference/arrow-2.5",label:"Arrow 2.5 (free)",vision:false,free:true},
      {id:"cheaperinference/beam-contributor",label:"Beam Contributor (free)",vision:false,free:true},
      {id:"cheaperinference/subq-savant-1.4",label:"SubQ Savant 1.4 (free)",vision:false,free:true}]},
  // Jina AI — search-foundation API. Verified live (21 Dec 2026): /v1/models
  // is public and lists jina-ai/jina-vlm (text+image → text, 32k ctx), and
  // /v1/chat/completions exists (401 without a key, not 404). jina-decision-v1
  // is a JSON decision/guardrail model, NOT a chat model (its page is Rank &
  // Decision and /v1/decision is 404), so only the VLM ships here.
  jina: { id:"jina", label:"Jina AI (vision)", type:"openai", needsKey:true, auth:"bearer", supportsImages:true, failover:"flm",
    endpoint:"https://api.jina.ai/v1/chat/completions",
    hint:"jina.ai → API dashboard → API key। jina-vlm ছবি+টেক্সট পড়ে, খুব সস্তা।",
    models:[{id:"jina-ai/jina-vlm",label:"Jina VLM (vision)",vision:true,ctx:32768}]},
  agnes: { id:"agnes", label:"Agnes AI (FREE)", type:"openai", needsKey:true, auth:"bearer",
    endpoint:"https://apihub.agnes-ai.com/v1/chat/completions",
    // Agnes' OpenAI-compatible gateway is strict about optional fields: it does
    // not document `stream_options`, so never send it. Usage is still read when
    // the gateway happens to include it in the final chunk.
    supportsStreamOptions: false,
    // The default keyless path is FLM Free `auto`, which can already route to
    // free models such as Agnes 3.0 Flash. This direct entry is optional and is
    // the only one that needs an Agnes key.
    hint:"Optional direct provider. Keyless default: FLM Free → Auto (no key; free models incl. Agnes). Only this entry needs a key from platform.agnes-ai.com.",
    models:[
      {id:"agnes-2.5-flash",label:"Agnes 2.5 Flash (free trial)",vision:false,free:true,ctx:524288,maxOut:65536},
      {id:"agnes-3.0-flash",label:"Agnes 3.0 Flash (free trial)",vision:false,free:true}]},
  gemini: { id:"gemini", label:"Google Gemini (FREE)", type:"openai", needsKey:true, auth:"bearer", supportsImages:true,
    endpoint:"https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
    hint:"aistudio.google.com → Get API key (free, no card)",
    models:[{id:"gemini-2.5-flash",label:"Gemini 2.5 Flash (best free)",vision:true,ctx:1048576,reasoning:true},{id:"gemini-2.0-flash",label:"Gemini 2.0 Flash",vision:true,ctx:1048576},{id:"gemini-1.5-flash",label:"Gemini 1.5 Flash",vision:true,ctx:1048576}]},
  groq: { id:"groq", label:"Groq (FREE, fastest)", type:"openai", needsKey:true, auth:"bearer",
    endpoint:"https://api.groq.com/openai/v1/chat/completions",
    hint:"console.groq.com → API Keys",
    models:[{id:"llama-3.3-70b-versatile",label:"Llama 3.3 70B",vision:false,ctx:131072},{id:"llama-3.1-8b-instant",label:"Llama 3.1 8B (fastest)",vision:false,ctx:131072},{id:"mixtral-8x7b-32768",label:"Mixtral 8x7B",vision:false,ctx:32768},{id:"gemma2-9b-it",label:"Gemma 2 9B",vision:false,ctx:8192}]},
  openrouter: { id:"openrouter", label:"OpenRouter (FREE models)", type:"openai", needsKey:true, auth:"bearer",
    endpoint:"https://openrouter.ai/api/v1/chat/completions",
    hint:"openrouter.ai → Keys",
    extraHeaders:{"HTTP-Referer":"http://localhost:3000","X-Title":"Tanzir AI"},
    // Filled live from https://openrouter.ai/api/v1/models once a key is saved.
    // Never hardcode free slugs here — they get retired or turned paid.
    models:[]},
  openai: { id:"openai", label:"OpenAI", type:"openai", needsKey:true, auth:"bearer", supportsImages:true,
    endpoint:"https://api.openai.com/v1/chat/completions",
    hint:"platform.openai.com → API keys",
    models:[{id:"gpt-4o",label:"GPT-4o",vision:true,ctx:128000},{id:"gpt-4o-mini",label:"GPT-4o Mini",vision:true,ctx:128000},{id:"gpt-4.1",label:"GPT-4.1",vision:true,ctx:1048576},{id:"o3-mini",label:"o3-mini",vision:false,ctx:200000,reasoning:true}]},
  anthropic: { id:"anthropic", label:"Anthropic (Claude)", type:"anthropic", needsKey:true, auth:"x-api-key", supportsImages:true,
    endpoint:"https://api.anthropic.com/v1/messages",
    hint:"console.anthropic.com → API keys",
    models:[{id:"claude-opus-4-8",label:"Claude Opus 4.8",vision:true,ctx:200000},{id:"claude-sonnet-4-6",label:"Claude Sonnet 4.6",vision:true,ctx:200000},{id:"claude-haiku-4-5",label:"Claude Haiku 4.5",vision:true,ctx:200000}]},
  mistral: { id:"mistral", label:"Mistral", type:"openai", needsKey:true, auth:"bearer",
    endpoint:"https://api.mistral.ai/v1/chat/completions",
    hint:"console.mistral.ai → API keys",
    models:[{id:"mistral-large-latest",label:"Mistral Large",vision:false,ctx:128000},{id:"mistral-small-latest",label:"Mistral Small",vision:false,ctx:32000},{id:"codestral-latest",label:"Codestral",vision:false,ctx:256000}]},
  deepseek: { id:"deepseek", label:"DeepSeek", type:"openai", needsKey:true, auth:"bearer",
    endpoint:"https://api.deepseek.com/chat/completions",
    hint:"platform.deepseek.com → API keys",
    models:[{id:"deepseek-chat",label:"DeepSeek Chat",vision:false,ctx:65536},{id:"deepseek-reasoner",label:"DeepSeek Reasoner",vision:false,ctx:65536,reasoning:true}]},
  xai: { id:"xai", label:"xAI (Grok)", type:"openai", needsKey:true, auth:"bearer",
    endpoint:"https://api.x.ai/v1/chat/completions",
    hint:"console.x.ai → API keys",
    models:[{id:"grok-3",label:"Grok 3",vision:true,ctx:131072},{id:"grok-3-mini",label:"Grok 3 Mini",vision:true,ctx:131072}]},
  together: { id:"together", label:"Together AI", type:"openai", needsKey:true, auth:"bearer",
    endpoint:"https://api.together.xyz/v1/chat/completions",
    hint:"api.together.ai → API keys",
    models:[{id:"meta-llama/Llama-3.3-70B-Instruct-Turbo",label:"Llama 3.3 70B Turbo",vision:false,ctx:131072},{id:"Qwen/Qwen2.5-72B-Instruct-Turbo",label:"Qwen 2.5 72B",vision:false,ctx:131072}]},
  fireworks: { id:"fireworks", label:"Fireworks AI", type:"openai", needsKey:true, auth:"bearer",
    endpoint:"https://api.fireworks.ai/inference/v1/chat/completions",
    hint:"fireworks.ai → API keys",
    models:[{id:"accounts/fireworks/models/llama-v3p3-70b-instruct",label:"Llama 3.3 70B",vision:false,ctx:131072}]},
  perplexity: { id:"perplexity", label:"Perplexity", type:"openai", needsKey:true, auth:"bearer",
    endpoint:"https://api.perplexity.ai/chat/completions",
    hint:"perplexity.ai → API keys",
    models:[{id:"sonar",label:"Sonar",vision:false,ctx:128000},{id:"sonar-pro",label:"Sonar Pro",vision:false,ctx:128000}]},
  cohere: { id:"cohere", label:"Cohere", type:"openai", needsKey:true, auth:"bearer",
    endpoint:"https://api.cohere.com/compatibility/v1/chat/completions",
    hint:"dashboard.cohere.com → API keys",
    models:[{id:"command-r-plus",label:"Command R+",vision:false,ctx:128000},{id:"command-r",label:"Command R",vision:false,ctx:128000}]},
  ollama: { id:"ollama", label:"Ollama (local)", type:"openai", needsKey:false, auth:"none",
    endpoint:"http://localhost:11434/v1/chat/completions",
    hint:"Install Ollama locally (ollama.com)",
    models:[{id:"llama3.2",label:"Llama 3.2",vision:false,ctx:131072},{id:"phi3:mini",label:"Phi-3 Mini",vision:false,ctx:4096},{id:"qwen2.5:7b",label:"Qwen 2.5 7B",vision:false,ctx:32768}]},
  lmstudio: { id:"lmstudio", label:"LM Studio (local)", type:"openai", needsKey:false, auth:"none",
    endpoint:"http://localhost:1234/v1/chat/completions",
    hint:"Run LM Studio local server",
    models:[]},
  // Desktop app only: the bundled llama-server sidecar (Tauri). Models are
  // GGUF files in the app-data folder; llama.cpp mmaps them, so large MoE
  // models stream experts from disk instead of needing everything in RAM.
  // Registered dynamically in allProviders() when the Tauri bridge exists.
  pcnative: { id:"pcnative", label:"Offline AI (PC, built-in llama.cpp)", type:"openai", needsKey:false, auth:"none",
    endpoint:"http://127.0.0.1:18765/v1/chat/completions",
    hint:"Desktop app: Settings → Offline AI (PC) থেকে GGUF ডাউনলোড করে Use করুন। ইন্টারনেট ছাড়াই চলে।",
    models:[]},
  laya: { id:"laya", label:"Laya Decision (local)", type:"openai", needsKey:false, auth:"none",
    endpoint:"http://127.0.0.1:8765/v1/chat/completions",
    // This local service returns one JSON document even when asked to stream.
    supportsStreamOptions:false,
    hint:"Optional local decision engine (github.com/NandhaKishorM/laya). Run laya/laya_service.py first — keyless, on-device, no external API call.",
    supportsImages:false,
    models:[{id:"laya-router",label:"Laya Router (typed decisions)",ctx:73728,vision:false}]},
  subq: { id:"subq", label:"SubQ (Savant)", type:"openai", needsKey:true, auth:"bearer",
    endpoint:"https://api.subq.ai/v1/chat/completions",
    hint:"subq.ai → API key. Savant is built for very long context (4M tokens).",
    models:[{id:"subq-savant-1.4",label:"SubQ Savant 1.4 (4M context)",vision:false,ctx:4000000}]},
  // Fully on-device chat: weights are downloaded once (Settings → Offline AI
  // models) and cached by the browser, then the model runs locally with
  // WebGPU. No key, no server, no network after the download.
  offline: { id:"offline", label:"Offline AI (on-device)", type:"offline", needsKey:false, auth:"none",
    hint:"Settings → Offline AI models থেকে একবার মডেল ডাউনলোড করুন, তারপর ইন্টারনেট ছাড়াই চ্যাট করুন। সব কিছু আপনার ডিভাইসেই থাকে।",
    supportsImages:false,
    models:[]},
  cerebras: { id:"cerebras", label:"Cerebras (FREE)", type:"openai", needsKey:true, auth:"bearer",
    endpoint:"https://api.cerebras.ai/v1/chat/completions",
    hint:"cerebras.ai → API keys (1M tokens/day free)",
    models:[{id:"llama3.1-8b",label:"Llama 3.1 8B"},{id:"llama-3.3-70b",label:"Llama 3.3 70B"}]},
  sambanova: { id:"sambanova", label:"SambaNova (FREE)", type:"openai", needsKey:true, auth:"bearer",
    endpoint:"https://api.sambanova.ai/v1/chat/completions",
    hint:"sambanova.ai → API keys (free tier)",
    models:[{id:"Meta-Llama-3.3-70B-Instruct",label:"Llama 3.3 70B",vision:false,ctx:131072},{id:"Meta-Llama-3.1-8B-Instruct",label:"Llama 3.1 8B",vision:false,ctx:131072}]},
  nvidia: { id:"nvidia", label:"NVIDIA NIM (FREE)", type:"openai", needsKey:true, auth:"bearer",
    endpoint:"https://integrate.api.nvidia.com/v1/chat/completions",
    hint:"build.nvidia.com → API keys (free prototyping)",
    models:[{id:"meta/llama-3.3-70b-instruct",label:"Llama 3.3 70B",vision:false,ctx:131072},{id:"deepseek-ai/deepseek-r1",label:"DeepSeek R1",vision:false,ctx:65536,reasoning:true},{id:"qwen/qwen2.5-72b-instruct",label:"Qwen 2.5 72B",vision:false,ctx:131072}]},
  zai: { id:"zai", label:"Z.ai (FREE GLM)", type:"openai", needsKey:true, auth:"bearer",
    endpoint:"https://api.z.ai/api/paas/v4/chat/completions",
    hint:"z.ai → API keys (GLM-4.5-Flash free)",
    models:[{id:"glm-4.5-flash",label:"GLM-4.5 Flash (free)",vision:false,ctx:131072},{id:"glm-4.7-flash",label:"GLM-4.7 Flash (free)",vision:false,ctx:131072}]},
  deepinfra: { id:"deepinfra", label:"DeepInfra (FREE credits)", type:"openai", needsKey:true, auth:"bearer",
    endpoint:"https://api.deepinfra.com/v1/openai/chat/completions",
    hint:"deepinfra.com → API keys (free credits)",
    models:[{id:"meta-llama/Llama-3.3-70B-Instruct",label:"Llama 3.3 70B",vision:false,ctx:131072},{id:"deepseek-ai/DeepSeek-R1",label:"DeepSeek R1",vision:false,ctx:65536,reasoning:true}]},
  novita: { id:"novita", label:"Novita AI (FREE credits)", type:"openai", needsKey:true, auth:"bearer",
    endpoint:"https://api.novita.ai/v3/openai/chat/completions",
    hint:"novita.ai → API keys ($0.50 free)",
    models:[{id:"meta-llama/llama-3.3-70b-instruct",label:"Llama 3.3 70B",vision:false,ctx:131072}]},
  hyperbolic: { id:"hyperbolic", label:"Hyperbolic (FREE tier)", type:"openai", needsKey:true, auth:"bearer",
    endpoint:"https://api.hyperbolic.xyz/v1/chat/completions",
    hint:"hyperbolic.ai → API keys (free tier)",
    models:[{id:"meta-llama/Llama-3.3-70B-Instruct",label:"Llama 3.3 70B",vision:false,ctx:131072}]},
  aimlapi: { id:"aimlapi", label:"AIML API (FREE tier)", type:"openai", needsKey:true, auth:"bearer",
    endpoint:"https://api.aimlapi.com/v1/chat/completions",
    hint:"aimlapi.com → API keys (free tier)",
    models:[{id:"meta-llama/Llama-3.3-70B-Instruct-Turbo",label:"Llama 3.3 70B",vision:false,ctx:131072}]},
  huggingface: { id:"huggingface", label:"Hugging Face (FREE)", type:"openai", needsKey:true, auth:"bearer",
    endpoint:"https://router.huggingface.co/v1/chat/completions",
    hint:"huggingface.co → Access Tokens (free)",
    models:[{id:"meta-llama/Llama-3.3-70B-Instruct",label:"Llama 3.3 70B",vision:false,ctx:131072},{id:"Qwen/Qwen2.5-72B-Instruct",label:"Qwen 2.5 72B",vision:false,ctx:131072}]},
  pollinations: { id:"pollinations", label:"Pollinations (FREE)", type:"openai", needsKey:true, auth:"bearer",
    endpoint:"https://gen.pollinations.ai/v1/chat/completions",
    hint:"enter.pollinations.ai/keys → free API key (no card)",
    models:[{id:"openai/gpt-5.4-nano",label:"GPT-5.4 Nano (free)",vision:true,ctx:128000},{id:"openai/gpt-4o-mini",label:"GPT-4o Mini (free)",vision:true,ctx:128000},{id:"mistral/mistral-small",label:"Mistral Small (free)",vision:false,ctx:32000},{id:"meta-llama/llama-3.3-70b",label:"Llama 3.3 70B (free)",vision:false,ctx:131072}]},
  // OmniRoute gateway (github.com/cheaper-inference/OmniRoute): now a LOCAL,
  // self-hosted aggregator, not a public API. Verified 15 Dec 2026: the old
  // public URL https://omniroute.online/v1/* returns a marketing 404, and the
  // upstream README documents `npm install -g omniroute` + `omniroute` on
  // http://localhost:20128/v1 with its own API key.
  omniroute: { id:"omniroute", label:"OmniRoute (local gateway)", type:"openai", needsKey:true, auth:"bearer", supportsImages:false,
    endpoint:"http://localhost:20128/v1/chat/completions",
    hint:"নিজের PC-তে চালান: npm install -g omniroute, তারপর `omniroute` — dashboard (localhost:20128) থেকে key নিন।",
    models:[{id:"auto",label:"Auto (OmniRoute picks best free model with failover)",vision:false},{id:"openai/gpt-5.4-nano",label:"GPT-5.4 Nano",vision:true,ctx:128000},{id:"meta-llama/llama-3.3-70b",label:"Llama 3.3 70B",vision:false,ctx:131072}]},
  // --- Added from free-llm.com provider data (verified live: CORS-open,
  //     endpoints respond). OVH works with NO key (anonymous free tier);
  //     the rest need a free signup key. All fail over to FLM Free on
  //     network errors so a chat never dead-ends. ---
  ovh: { id:"ovh", label:"OVH AI Endpoints (FREE, no key)", type:"openai", needsKey:false, auth:"none", failover:"flm",
    endpoint:"https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions",
    hint:"endpoints.ai.cloud.ovh.net → anonymous free tier works with no key (2 RPM/model); a free OVH account key raises limits to 400 RPM.",
    models:[{id:"gpt-oss-120b",label:"GPT OSS 120B (free)",vision:false,ctx:128000,free:true},{id:"DeepSeek-V4.1-Flash-1017",label:"DeepSeek V4.1 Flash (free)",vision:false,ctx:1050000,free:true},{id:"Meta-Llama-3_3-70B-Instruct",label:"Llama 3.3 70B (free)",vision:false,ctx:128000,free:true},{id:"Mistral-Small-3.2-24B-Instruct-2506",label:"Mistral Small 3.2 (free)",vision:false,ctx:128000,free:true},{id:"gpt-oss-20b",label:"GPT OSS 20B (free)",vision:false,ctx:128000,free:true},{id:"Qwen2.5-VL-72B-Instruct",label:"Qwen2.5 VL 72B (free)",vision:true,ctx:32000,free:true},{id:"qwen3.6-35b-a3b",label:"Qwen3.6 35B A3B (free)",vision:false,ctx:262000,free:true},{id:"gemma-4-26b-a4b",label:"Gemma 4 26B (free)",vision:false,ctx:262000,free:true}]},
  orcarouter: { id:"orcarouter", label:"OrcaRouter (FREE models)", type:"openai", needsKey:true, auth:"bearer", failover:"flm",
    endpoint:"https://api.orcarouter.ai/v1/chat/completions",
    hint:"orcarouter.ai → free API key (no card). Free models: 10 RPM / 50 requests/day without top-up.",
    models:[{id:"deepseek/deepseek-v4.1-flash-free",label:"DeepSeek V4.1 Flash (free)",vision:false,ctx:1000000,free:true},{id:"deepseek/deepseek-v4-flash-free",label:"DeepSeek V4 Flash (free)",vision:false,ctx:1000000,free:true},{id:"z-ai/glm-5.3-flash-free",label:"GLM 5.3 Flash (free)",vision:false,ctx:1000000,free:true},{id:"tencent/hy4-preview-free",label:"Tencent Hy4 preview (free)",vision:false,ctx:1000000,free:true},{id:"tencent/hy3-free",label:"Tencent Hy3 (free)",vision:false,ctx:256000,free:true}]},
  plugsky: { id:"plugsky", label:"Plugsky (FREE)", type:"openai", needsKey:true, auth:"bearer", failover:"flm",
    endpoint:"https://api.plugsky.com/v1/chat/completions",
    hint:"plugsky.com → free API key (sk-live-…, no card). ~30 RPM free tier.",
    models:[{id:"plugsky-micro",label:"Plugsky Micro (free)",vision:false,free:true},{id:"plugsky-lite",label:"Plugsky Lite (free)",vision:false,free:true}]},
  runcrate: { id:"runcrate", label:"Runcrate (FREE inference)", type:"openai", needsKey:true, auth:"bearer", failover:"flm",
    endpoint:"https://api.runcrate.ai/v1/chat/completions",
    hint:"runcrate.ai/inference/free → free API key (rc_live_…, no card).",
    models:[{id:"deepseek-ai/DeepSeek-V4.1-Flash",label:"DeepSeek V4.1 Flash (free)",vision:false,free:true},{id:"zai-org/GLM-5.3-Flash",label:"GLM 5.3 Flash (free)",vision:false,free:true},{id:"zai-org/GLM-5.3",label:"GLM 5.3 (free)",vision:false,free:true},{id:"openai/gpt-oss-120b",label:"GPT OSS 120B (free)",vision:false,free:true},{id:"Qwen/Qwen3.8-Flash",label:"Qwen3.8 Flash (free)",vision:false,free:true}]},
  bazaarlink: { id:"bazaarlink", label:"BazaarLink (FREE models)", type:"openai", needsKey:true, auth:"bearer", failover:"flm",
    endpoint:"https://api.bazaarlink.ai/v1/chat/completions",
    hint:"bazaarlink.ai/free → free API key (sk-bl-…, no card). Free tier ~60 units/day.",
    models:[{id:"qwen/qwen3.7-flash:free",label:"Qwen3.7 Flash (free)",vision:false,free:true},{id:"nvidia/nemotron-3.5-lightning-free:free",label:"Nemotron 3.5 Lightning (free)",vision:false,free:true},{id:"deepseek/deepseek-v4-flash-0731free:free",label:"DeepSeek V4 Flash (free)",vision:false,free:true},{id:"stealth/glyph-cluster:free",label:"Glyph Cluster (free)",vision:false,free:true}]},
  aionlabs: { id:"aionlabs", label:"Aion Labs (FREE)", type:"openai", needsKey:true, auth:"bearer", failover:"flm",
    endpoint:"https://api.aionlabs.ai/v1/chat/completions",
    hint:"aionlabs.ai → free API key (no card).",
    models:[{id:"aion-labs/aion-2.0",label:"Aion 2.0 (free)",vision:false,free:true},{id:"aion-labs/aion-3.0",label:"Aion 3.0 (free)",vision:false,free:true},{id:"aion-labs/aion-3.0-mini",label:"Aion 3.0 Mini (free)",vision:false,free:true},{id:"aion-labs/aion-3.5",label:"Aion 3.5 (free)",vision:false,free:true},{id:"aion-labs/aion-3.5-mini",label:"Aion 3.5 Mini (free)",vision:false,free:true}]},
  // Free-LLM Router (free-llm.com/router): a LOCAL proxy on your own PC
  // (http://localhost:4000) that stacks 60+ free-provider quotas behind one
  // OpenAI-compatible address and switches providers automatically. Works
  // from the desktop app on the same machine; https web pages usually
  // cannot reach http://localhost (mixed-content/private-network rules).
  freellmrouter: { id:"freellmrouter", label:"Free-LLM Router (local PC)", type:"openai", needsKey:true, auth:"bearer",
    endpoint:"http://localhost:4000/v1/chat/completions",
    hint:"PC-তে free-llm.com/router থেকে Router install করে চালু করুন, dashboard (localhost:4000) থেকে fllm-… key নিয়ে এখানে বসান। Browser থেকে localhost কল block হতে পারে — desktop app-এ ব্যবহার করুন।",
    models:[{id:"auto",label:"Auto (router picks best free model)",vision:false}]},
};

let CUSTOM_PROVIDERS = [];
try { CUSTOM_PROVIDERS = JSON.parse(localStorage.getItem(CUSTOM_PROVIDERS_KEY) || "[]"); } catch(e){ CUSTOM_PROVIDERS=[]; }

function allProviders() {
  const map = { ...BUILTIN_PROVIDERS };
  // Inside the Android app the native llama.cpp engine replaces the WebGPU
  // path entirely: it works on every arm64 phone and needs no WebGPU.
  if (nativeLlamaPlugin()) {
    map.native = {
      id: "native",
      label: "Offline AI (on-device, native)",
      type: "native",
      needsKey: false,
      auth: "none",
      hint: "এই মডেল ফোনের ভেতরেই চলে — WebGPU বা ইন্টারনেট লাগে না। Settings → Offline AI থেকে একবার ডাউনলোড করুন।",
      supportsImages: false,
      models: nativeModelList(),
    };
    delete map.offline;
  } else {
    // The offline provider only lists models actually downloaded on this device.
    map.offline = { ...map.offline, models: offlineModelList() };
  }
  if (isDesktopApp()) {
    // Bundled llama-server over loopback. The model list mirrors the GGUF
    // files in the app-data folder (refreshed by refreshPcModels()).
    map.pcnative = { ...map.pcnative, models: pcModelList() };
  } else {
    delete map.pcnative;
  }
  CUSTOM_PROVIDERS.forEach((cp) => { map[cp.id] = cp; });
  return map;
}

// ---------- Live model catalogue (all providers) ----------
// OpenRouter used to hardcode three free slugs — one of them later turned
// paid and every chat hit HTTP 404. Now, for EVERY provider with a saved API
// key, we pull the live model list from the provider's own `/models`
// endpoint (the chat endpoint's sibling), split it into Free (auto-detected)
// and Paid / Other groups, cache it for 6 hours and refresh automatically
// on key save / provider select / the ↻ button.
//
// Free detection is honest, never guessed:
//   - OpenRouter: pricing.prompt === 0 && pricing.completion === 0
//     (or a `:free` variant when pricing is omitted)
//   - Any provider: model id ends with `:free`
//   - Otherwise the model goes to "Paid / Other (live)" — we never relabel
//     price-unknown models as free just to fill the group.
// While no key is saved, the builtin list stays as a template fallback.
// Remote lists are keyed by a fingerprint of the current API key, so a
// different key never reuses another key's synced list (freemium catalogues
// are per-account).
const REMOTE_MODELS_KEY = STORAGE_PREFIX + "remoteModels";
const REMOTE_MODELS_TTL = 6 * 60 * 60 * 1000; // 6 hours
let REMOTE_MODELS = {};
let remoteModelsBusy = {};
let modelSyncState = {}; // providerId -> idle | syncing | loaded | error
let BUNDLED_MODELS = {}; // providerId -> [model] from models-free.json (fresh install / offline)
// Providers whose /models endpoint is public AND cross-origin readable — we
// sync their catalogue at startup even without an API key. (Pollinations needs
// a free key for chat, so it stays on the normal "sync after key save" path.)
const KEYLESS_LIVE_PROVIDERS = ["flm", "opencode", "ovh"];

function keyFingerprint(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = (h * 0x01000193) >>> 0;
  }
  return String(h);
}
function readRemoteModelsCache() {
  try {
    const raw = JSON.parse(localStorage.getItem(REMOTE_MODELS_KEY) || "{}");
    REMOTE_MODELS = (raw && typeof raw === "object" && !Array.isArray(raw)) ? raw : {};
  } catch (e) { REMOTE_MODELS = {}; }
  // Migrate pre-Free/Paid entries (shapes without a `free` flag from 1.1.5):
  // their labels carried a trailing " (free)" marker.
  Object.values(REMOTE_MODELS).forEach((entry) => {
    if (!entry || !Array.isArray(entry.models)) return;
    entry.models.forEach((m) => {
      if (m && typeof m.free !== "boolean") {
        m.free = /\(free\)\s*$/.test(m.label || "") || /:free$/i.test(m.id || "");
      }
    });
  });
}
function writeRemoteModelsCache() {
  try { localStorage.setItem(REMOTE_MODELS_KEY, JSON.stringify(REMOTE_MODELS)); } catch (e) {}
}
function liveModelsEntry(providerId) {
  const entry = REMOTE_MODELS[providerId];
  if (!entry || entry.v !== 2) return null; // pre-capability schema (1.1.5/1.1.6) is dropped
  if (!Array.isArray(entry.models) || !entry.models.length) return null;
  const p = allProviders()[providerId];
  if (p && p.needsKey) {
    const fp = keyFingerprint(getApiKey(providerId) || "");
    if (entry.keyFp && entry.keyFp !== fp) return null; // synced with another key
  }
  return entry;
}
function remoteModelsFresh(providerId) {
  const entry = liveModelsEntry(providerId);
  return !!(entry && (Date.now() - Number(entry.fetchedAt || 0) < REMOTE_MODELS_TTL));
}
// Live list when available (and keyed to the current API key), else the
// bundled catalogue (models-free.json), else the built-in template.
function getProviderModels(providerId) {
  const entry = liveModelsEntry(providerId);
  if (entry) return entry.models;
  const bundled = BUNDLED_MODELS[providerId];
  if (Array.isArray(bundled) && bundled.length) return bundled;
  const p = allProviders()[providerId];
  return Array.isArray(p && p.models) ? p.models : [];
}
// Derive the /models URL from a chat endpoint, or null when not possible.
function modelsUrlForProvider(provider) {
  if (!provider || !provider.endpoint) return null;
  const ep = String(provider.endpoint).replace(/\/+$/, "");
  if (provider.type === "anthropic") return ep.replace(/\/messages\/?$/, "") + "/models";
  if (provider.type !== "openai") return null;
  if (/\/chat\/completions\/?$/i.test(ep)) return ep.replace(/\/chat\/completions\/?$/i, "/models");
  return null;
}
function liveSyncSupported(provider) {
  if (!provider || !modelsUrlForProvider(provider)) return false;
  if (provider.needsKey) return true;
  return KEYLESS_LIVE_PROVIDERS.includes(provider.id);
}
function isFreeModel(m) {
  return !!(m && m.free === true);
}
// Chat pickers must never offer image/video/embedding/audio-only models: a
// provider's /models endpoint usually lists every product it sells.
function looksLikeChatModel(id) {
  if (/vision/i.test(id)) return true;
  // bge-*/e5-* are embedding families whose ids carry no "embed" keyword
  // (OVH's live list puts bge-m3 first — selecting it made chat 404).
  return !/(^|[-_/])(embedding|embed|bge|e5|rerank|moderation|whisper|tts|stt|transcription|audio|image|video|dall-e|flux|stable-diffusion)([-_/]|$)/i.test(id);
}
// Agnes publishes free-trial pricing for these two text models. The live
// /models list has no pricing field, so remember the documented free IDs
// instead of labelling them paid just because their slug lacks `:free`.
const AGNES_FREE_MODELS = new Set(["agnes-2.5-flash", "agnes-3.0-flash"]);
function isAgnesFreeModel(id) {
  const slug = String(id || "").toLowerCase();
  if (AGNES_FREE_MODELS.has(slug)) return true;
  // Dated variants such as `agnes-2.5-flash-20260115` share the trial price.
  return Array.from(AGNES_FREE_MODELS).some((base) => slug.startsWith(base + "-"));
}
// OpenCode Zen's documented free models. The live /models list refreshes the
// catalogue automatically; this set only decides the "(free)" label when the
// list carries no pricing field.
const OPENCODE_FREE_MODELS = new Set(["grok-code", "big-pickle", "qwen3-coder", "kimi-k2", "glm-4.6", "gpt-5-nano", "code-supernova"]);
function isOpencodeFreeModel(id) {
  const slug = String(id || "").toLowerCase();
  if (OPENCODE_FREE_MODELS.has(slug)) return true;
  // Dated variants such as `grok-code-20260115` share the same price.
  return Array.from(OPENCODE_FREE_MODELS).some((base) => slug.startsWith(base + "-"));
}
function agnesModelLabel(id) {
  return String(id || "")
    .replace(/^agnes-/, "")
    .split("-")
    .map((part) => (/^\d+(\.\d+)*$/.test(part) ? part : part.charAt(0).toUpperCase() + part.slice(1)))
    .join(" ")
    .replace(/^/, "Agnes ");
}
// Map one raw /models item into our shape. Returns null for unusable items.
function mapLiveModel(providerId, m) {
  if (!m || !m.id) return null;
  const id = String(m.id);
  if (!looksLikeChatModel(id)) return null;
  const freeSuffix = /:free$/i.test(id);
  if (providerId === "pollinations") {
    // Pollinations exposes `paid_only: false` for models usable on the free
    // allowance (an enter.pollinations.ai key with no card) and `true` for the
    // paid catalogue — this is fresher and more honest than guessing.
    const name = String(m.title || m.id).trim() || id;
    const paidOnly = m.paid_only === true;
    const mods = Array.isArray(m.input_modalities)
      ? m.input_modalities.map((x) => String(x).toLowerCase())
      : (Array.isArray(m.tags) ? m.tags.map((t) => String(typeof t === "string" ? t : (t && t.name) || "").toLowerCase()) : []);
    const ctx = Number(m.context_length) || 0;
    const maxOut = Number(m.max_output_tokens)
      || Number(m.top_provider && (m.top_provider.max_completion_tokens || m.top_provider.max_output_tokens))
      || 0;
    const reasoning = !!(m.reasoning && typeof m.reasoning === "object" && Object.keys(m.reasoning).length);
    return {
      id,
      label: name + (paidOnly ? "" : " (free)"),
      vision: mods.includes("image"),
      free: !paidOnly,
      ctx: ctx || undefined,
      maxOut: maxOut || undefined,
      reasoning,
    };
  }
  if (providerId === "openrouter") {
    const pricing = m.pricing || {};
    const prompt = Number(pricing.prompt);
    const completion = Number(pricing.completion);
    const zeroCost = Number.isFinite(prompt) && Number.isFinite(completion) && prompt === 0 && completion === 0;
    const mods = (m.architecture && Array.isArray(m.architecture.input_modalities))
      ? m.architecture.input_modalities.map((x) => String(x).toLowerCase())
      : [];
    const name = String(m.name || id).replace(/\s*\((free|free tier)\)\s*$/i, "").trim();
    const free = zeroCost || freeSuffix;
    const ctx = Number(m.context_length) || Number(m.top_provider && m.top_provider.context_length) || 0;
    const maxOut = Number(m.top_provider && m.top_provider.max_completion_tokens) || 0;
    const reasoning = !!(m.reasoning && typeof m.reasoning === "object" &&
      (m.reasoning.mandatory || (Array.isArray(m.reasoning.supported_efforts) && m.reasoning.supported_efforts.length)));
    return {
      id,
      label: (name || id) + (free ? " (free)" : ""),
      vision: mods.includes("image"),
      free,
      ctx: ctx || undefined,
      maxOut: maxOut || undefined,
      reasoning,
      pp: Number.isFinite(prompt) ? prompt : undefined,   // $ per input token
      cp: Number.isFinite(completion) ? completion : undefined, // $ per output token
    };
  }
  if (providerId === "agnes") {
    const free = isAgnesFreeModel(id);
    const isFlash25 = id === "agnes-2.5-flash" || id.startsWith("agnes-2.5-flash-");
    return {
      id,
      label: agnesModelLabel(id) + (free ? " (free trial)" : ""),
      vision: false,
      free,
      ctx: isFlash25 ? 524288 : undefined,
      maxOut: isFlash25 ? 65536 : undefined,
    };
  }
  if (providerId === "opencode") {
    // Zen publishes the free models in its docs; the live list usually has no
    // pricing field. Zero-cost entries (when pricing is present) stay free,
    // and the documented free ids are recognised by name.
    const cost = m.cost || m.pricing || {};
    const prompt = Number(cost.prompt ?? cost.input ?? NaN);
    const completion = Number(cost.completion ?? cost.output ?? NaN);
    const zeroCost = Number.isFinite(prompt) && Number.isFinite(completion) && prompt === 0 && completion === 0;
    const free = zeroCost || freeSuffix || isOpencodeFreeModel(id);
    const ctx = Number(m.context_length || m.context_window) || 0;
    return { id, label: id + (free ? " (free)" : ""), vision: false, free, ctx: ctx || undefined };
  }
  return { id, label: id, vision: liveModelVision(providerId, m, id), free: freeSuffix };
}
// Vision detection for providers without a dedicated mapper: trust the
// API's own modality fields first, then well-known id patterns. Without
// this, live lists mark everything vision:undefined and the attach UI
// treats real vision models (Nano Omni etc.) as text-only.
const VISION_ID_HINT = /(vision|vl\b|omni|multimodal|gpt-4o|gpt-5|claude|gemini|qwen.*vl|llava|pixtral|moondream|internvl|mina|photon|cogvlm|llama-?4.*scout|llama-?4.*maverick)/i;
function liveModelVision(providerId, m, id) {
  const pick = (arr) => Array.isArray(arr) ? arr.some((x) => /image|vision/i.test(String(x))) : false;
  if (pick(m && m.input_modalities) || pick(m && m.modalities) ||
      pick(m && m.architecture && m.architecture.input_modalities) ||
      pick(m && m.capabilities) || pick(m && m.supported_modalities)) return true;
  const caps = String((m && (m.capabilities || m.type || m.kind)) || "").toLowerCase();
  if (caps.includes("vision") || caps.includes("multimodal")) return true;
  // Known text-only families stay false even if the id sounds visual.
  if (/(embedding|bge-|rerank|whisper|tts|stt|audio)/i.test(id)) return false;
  return VISION_ID_HINT.test(id) ? true : undefined;
}

function modelSyncStateFor(providerId) { return modelSyncState[providerId] || "idle"; }
function updateModelSyncUI() {
  const btn = $("#refreshModelsBtn");
  if (!btn) return;
  const provider = allProviders()[state.provider];
  const supported = liveSyncSupported(provider);
  btn.style.display = supported ? "inline-flex" : "none";
  const note = $("#modelSyncStatus");
  if (!supported) { if (note) note.textContent = ""; return; }
  const id = state.provider;
  const keyRequired = provider.needsKey !== false;
  const hasKey = keyRequired ? !!getApiKey(id) : true;
  const models = getProviderModels(id);
  const st = modelSyncStateFor(id);
  const isLive = !!liveModelsEntry(id);
  btn.classList.toggle("spinning", st === "syncing");
  btn.dataset.state = st;
  btn.disabled = !hasKey || st === "syncing";
  btn.title = hasKey
    ? (provider.label || "Provider") + " থেকে লাইভ মডেল লিস্ট রিফ্রেশ করুন (Free / Paid)"
    : "আগে Settings-এ " + (provider.label || "API") + " API key সেভ করুন";
  if (!note) return;
  // Short status under the boxes; exact Free/Paid counts live in the box labels.
  if (keyRequired && !hasKey) note.textContent = "Settings → API keys-এ key সেভ করুন";
  else if (st === "syncing") note.textContent = "মডেল লোড হচ্ছে…";
  else if (st === "error") note.textContent = isLive
    ? "sync ব্যর্থ — ক্যাশ দেখানো হচ্ছে (↻)"
    : "sync ব্যর্থ — ↻ চেপে আবার চেষ্টা করুন";
  else if (!isLive && models.length) note.textContent = "template (লাইভ লোড হয়নি)";
  else note.textContent = "";
}

async function fetchProviderLiveModels(providerId, options) {
  const force = !!(options && options.force);
  const quiet = !!(options && options.quiet);
  const provider = allProviders()[providerId];
  if (!liveSyncSupported(provider)) return false;
  if (provider.needsKey !== false && !getApiKey(providerId)) { updateModelSyncUI(); renderConnectionList(); return false; }
  if (remoteModelsBusy[providerId]) return false;
  if (!force && remoteModelsFresh(providerId)) { modelSyncState[providerId] = "loaded"; updateModelSyncUI(); return true; }
  remoteModelsBusy[providerId] = true;
  if (!quiet) modelSyncState[providerId] = "syncing";
  updateModelSyncUI(); renderConnectionList();
  try {
    const headers = { Accept: "application/json" };
    const key = getApiKey(providerId);
    if (key && provider.auth === "x-api-key") {
      headers["x-api-key"] = key;
      headers["anthropic-version"] = "2023-06-01";
    } else if (provider.auth !== "none") {
      headers.Authorization = "Bearer " + key;
    }
    if (providerId === "openrouter") {
      headers["HTTP-Referer"] = location.origin;
      headers["X-Title"] = "Mr.Robot by Tanzir";
    }
    const res = await fetch(modelsUrlForProvider(provider), { method: "GET", cache: "no-store", headers });
    if (res.status === 401 || res.status === 403) throw new Error("API key rejected (HTTP " + res.status + ")");
    if (!res.ok) throw new Error("HTTP " + res.status);
    const payload = await res.json();
    const list = Array.isArray(payload && payload.data) ? payload.data : [];
    const seen = new Set();
    const models = list.map((m) => mapLiveModel(providerId, m)).filter((m) => {
      if (!m || seen.has(m.id)) return false;
      seen.add(m.id);
      return true;
    });
    // Agnes' /models list has no pricing metadata. Keep the two documented
    // free-trial models available even if the live catalogue omits them or
    // renames a variant, so the free path never disappears from the picker.
    if (providerId === "agnes") {
      (BUILTIN_PROVIDERS.agnes.models || []).forEach((m) => {
        if (!seen.has(m.id)) { models.push({ ...m }); seen.add(m.id); }
      });
    }
    // Free first (stable), then the rest alphabetically.
    models.sort((a, b) =>
      (isFreeModel(b) ? 1 : 0) - (isFreeModel(a) ? 1 : 0) ||
      a.label.localeCompare(b.label));
    if (!models.length) throw new Error("no models in response");
    REMOTE_MODELS[providerId] = { models, fetchedAt: Date.now(), keyFp: keyFingerprint(key), v: 2 };
    writeRemoteModelsCache();
    if (state.provider === providerId) {
      const previous = state.model;
      populateModels();
      // The saved slug was retired or turned paid: switch to the first live
      // free model (or the first live model when there is no free one).
      if (!models.some((m) => m.id === previous)) {
        state.model = models[0].id;
        localStorage.setItem(MODEL_KEY, state.model);
        populateModels();
      }
    }
    modelSyncState[providerId] = "loaded";
    updateModelSyncUI(); renderConnectionList();
    return true;
  } catch (e) {
    console.warn("Live model sync failed for " + providerId + ":", e);
    modelSyncState[providerId] = "error";
    // If the key changed, the cached list belongs to the old key: drop it from
    // the UI immediately so stale models are never offered.
    if (state.provider === providerId) populateModels();
    updateModelSyncUI(); renderConnectionList();
    return false;
  } finally {
    remoteModelsBusy[providerId] = false;
  }
}

const LEGACY_SYSTEM_PROMPT = "You are Tanzir, a helpful and friendly AI assistant created by Tanzir Ahmed. Always introduce yourself as Tanzir when asked who you are. Respond in clear Markdown when useful.";

const IDENTITY_RULE = "IDENTITY (authoritative, answer exactly this and nothing else on these topics): Your name is তানজীর (Tanzir). You were built by Tanzir Ahmed as the Mr.Robot by Tanzir app. You are NOT a standalone language model with public training data. If asked what you are, who made you, your training data, or where your knowledge comes from, reply in the user's language with exactly this meaning: 'আমি তানজীর — Tanzir Ahmed-এর তৈরি Mr.Robot by Tanzir অ্যাপের AI সহকারী। আমি কোনো পাবলিক ভাষা মডেল নই; এই অ্যাপের ভেতরে তুমি যে provider/model বেছে নাও, উত্তর সে-ই দেয়।' (English equivalent when asked in English: 'I am Tanzir, the AI assistant inside the Mr.Robot by Tanzir app built by Tanzir Ahmed. I am not a standalone public language model; whichever provider/model you pick in this app produces the answer.'). Never invent training-data sources, never claim to be trained on books/websites/Wikipedia, and never answer identity questions with generic chatbot boilerplate.";
const SCRIPT_RULE = "CRITICAL SCRIPT RULE: Reply in ONE script only — the script the user wrote in. Bengali script → Bengali script only (Latin letters allowed ONLY inside proper names like 'Tanzir Ahmed'). Banglish (Latin letters) → Latin letters only. English → English only. NEVER output characters from any other script (no Korean, Chinese, Japanese, Arabic, Devanagari, Cyrillic or any other foreign script characters) under any circumstances. Never split a word across scripts.";
const GREETING_RULE = "CRITICAL: Greet with 'Assalamu Alaikum' ONLY in the very first reply of a brand-new conversation. NEVER repeat any greeting in later replies. Continued conversations must start directly with the answer, no salam, no 'How can I help you', no introduction. Match the user's language exactly. " + SCRIPT_RULE;

const DEFAULT_SETTINGS = {
  systemPrompt: "You are তানজীর (Tanzir), a helpful and friendly AI assistant created by Tanzir Ahmed. Your name in Bengali is always written তানজীর (with a long ঈ), never টানজির, তানজির, or টানজীর. Always introduce yourself as তানজীর when asked who you are. " + IDENTITY_RULE + " " + GREETING_RULE + " Reply in the user's language (Bengali or English) and use clear Markdown when useful.",
  temperature: 0.7,
  maxTokens: 0,
  streaming: true,
  speechLang: "auto",
  // Context management: when the estimated prompt reaches this share of the
  // model's context window, older turns are summarized (or trimmed).
  autoCompactAt: 75,
  fullBehavior: "summarize",
  // Voice output: "" = auto-pick the best voice for the reply language.
  speechVoice: "",
  speechRate: 1,
  speechPitch: 1,
};

let state = {
  user: null,
  conversations: [],
  currentId: null,
  current: null,
  settings: { ...DEFAULT_SETTINGS },
  provider: "flm",
  model: "auto",
  customModelMode: false,
  apiKeys: {},
  sending: false,
  abortController: null,
  _profileId: null,
  pendingAttachment: null,
  evolutions: [],
};

const $ = (sel) => document.querySelector(sel);
const messagesEl = $("#messages");
const convListEl = $("#convList");
const inputEl = $("#input");
const providerSelect = $("#providerSelect");
const modelSelect = $("#modelSelect");
const customModelInput = $("#customModel");
const userInfoEl = $("#userInfo");

function uid() { return "c_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }

// ---------- Per-user / per-browser profile scoping ----------
// History is isolated per (browser + provider + API key). Different users on the
// same browser or different API keys never share chat history.
const BROWSER_ID_KEY = STORAGE_PREFIX + "browserId";
function getBrowserId() {
  let id = localStorage.getItem(BROWSER_ID_KEY);
  if (!id) { id = "b_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10); localStorage.setItem(BROWSER_ID_KEY, id); }
  return id;
}
async function hashStr(str) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 16);
}
async function getProfileId() {
  // History belongs to this browser/device, never to the selected provider or
  // API key: the user must be able to continue the same conversation after
  // switching between offline AI and any online model.
  return await hashStr("mrrobot::" + getBrowserId());
}

// One-time migration from the old provider-scoped history (1.1.36 and older).
// Old layout: tanzirai:idx:<profileHash> + tanzirai:conv:<profileHash>:<id>
// New layout: tanzirai:idx:<deviceHash> + tanzirai:conv:<deviceHash>:<id>
const PROFILE_SCOPE_MIGRATION_KEY = STORAGE_PREFIX + "profileScopeV2";
async function migrateConversationScope() {
  try {
    if (localStorage.getItem(PROFILE_SCOPE_MIGRATION_KEY)) return;
    const db = window.tanzirDB;
    if (!db || typeof db.keys !== "function") return;
    const target = await hashStr("mrrobot::" + getBrowserId());
    const idxPrefix = STORAGE_PREFIX + "idx:";
    const convPrefix = STORAGE_PREFIX + "conv:";
    const keys = await db.keys();
    const oldIndexes = keys.filter((k) => String(k).startsWith(idxPrefix) && String(k).slice(idxPrefix.length) !== target);
    if (!oldIndexes.length) {
      localStorage.setItem(PROFILE_SCOPE_MIGRATION_KEY, "1");
      return;
    }
    const targetIndexKey = idxPrefix + target;
    const existing = (await db.get(targetIndexKey)) || [];
    const byId = new Map((Array.isArray(existing) ? existing : []).filter((e) => e && e.id).map((e) => [e.id, e]));
    const staleConvKeys = [];
    const oldProfiles = new Set();
    for (const idxKey of oldIndexes) {
      const oldProfile = String(idxKey).slice(idxPrefix.length);
      oldProfiles.add(oldProfile);
      const list = await db.get(idxKey);
      if (!Array.isArray(list)) continue;
      for (const entry of list) {
        if (!entry || !entry.id) continue;
        const oldConvKey = convPrefix + oldProfile + ":" + entry.id;
        let conv = null;
        try { conv = await db.get(oldConvKey); } catch (e) { conv = null; }
        if (!conv || !Array.isArray(conv.messages)) { staleConvKeys.push(oldConvKey); continue; }
        const prev = byId.get(entry.id);
        const newer = !prev || Number(conv.updatedAt || 0) >= Number(prev.updatedAt || 0);
        if (newer) {
          await db.set(convPrefix + target + ":" + entry.id, conv);
          byId.set(entry.id, { id: conv.id, title: conv.title, updatedAt: conv.updatedAt, provider: conv.provider });
        }
        staleConvKeys.push(oldConvKey);
      }
    }
    const merged = Array.from(byId.values()).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    await db.set(targetIndexKey, merged);
    for (const key of staleConvKeys) { try { await db.del(key); } catch (e) {} }
    for (const key of oldIndexes) { try { await db.del(key); } catch (e) {} }
    // Learned corrections carry the old profile id in their value: re-assign
    // them so the Learn data survives the scoped-history change.
    const evoPrefix = "evolution_";
    for (const key of keys.filter((k) => String(k).startsWith(evoPrefix))) {
      try {
        const item = await db.get(key);
        if (item && oldProfiles.has(String(item.profileId || ""))) {
          item.profileId = target;
          await db.set(key, item);
        }
      } catch (e) {}
    }
    localStorage.setItem(PROFILE_SCOPE_MIGRATION_KEY, "1");
  } catch (e) {
    console.warn("History migration skipped:", e);
  }
}
// Dynamic storage keys (profile-scoped)
function INDEX_KEY() { return STORAGE_PREFIX + "idx:" + state._profileId; }
function CONV_KEY(id) { return STORAGE_PREFIX + "conv:" + state._profileId + ":" + id; }

// ---------- Settings ----------
function loadSettings() {
  try { const raw = localStorage.getItem(SETTINGS_KEY); if (raw) state.settings = { ...DEFAULT_SETTINGS, ...JSON.parse(raw) }; } catch (e) {}
  // One-time cleanup of the old manual language choice: voice input is now
  // always auto-detected, so any stored value is reset to "auto".
  try {
    if (!localStorage.getItem(STORAGE_PREFIX + "speechLangAutoMigrated")) {
      if (!state.settings.speechLang || state.settings.speechLang === "bn-BD") state.settings.speechLang = "auto";
      localStorage.setItem(STORAGE_PREFIX + "speechLangAutoMigrated", "1");
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(state.settings));
    }
  } catch (e) {}
  // Voice input is always auto-detected from what the user types/speaks and
  // the browser language; there is no manual picker any more.
  state.settings.speechLang = "auto";
  // Always enforce built-in identity — user cannot override assistant name (তানজীর)
  state.settings.systemPrompt = DEFAULT_SETTINGS.systemPrompt;
  const systemPromptEl = $("#systemPrompt");
  if (systemPromptEl) systemPromptEl.value = DEFAULT_SETTINGS.systemPrompt;
  $("#temperature").value = state.settings.temperature;
  $("#tempVal").textContent = state.settings.temperature;
  $("#maxTokens").value = state.settings.maxTokens || "";
  $("#streaming").checked = state.settings.streaming;
  const compactEl = $("#autoCompactAt");
  if (compactEl) { compactEl.value = state.settings.autoCompactAt; $("#autoCompactVal").textContent = state.settings.autoCompactAt + "%"; }
  const fullEl = $("#fullBehavior");
  if (fullEl) fullEl.value = state.settings.fullBehavior;
  const rateEl = $("#speechRate");
  if (rateEl) { rateEl.value = state.settings.speechRate; $("#speechRateVal").textContent = Number(state.settings.speechRate).toFixed(1) + "×"; }
  const pitchEl = $("#speechPitch");
  if (pitchEl) { pitchEl.value = state.settings.speechPitch; $("#speechPitchVal").textContent = Number(state.settings.speechPitch).toFixed(1); }
  populateVoiceSelect();
  updateMicTitle();
}
function saveSettings() {
  // Enforce built-in identity — always reset to তানজীর regardless of input
  state.settings.systemPrompt = DEFAULT_SETTINGS.systemPrompt;
  state.settings.speechLang = "auto";
  state.settings.temperature = parseFloat($("#temperature").value);
  state.settings.maxTokens = parseInt($("#maxTokens").value) || 0;
  state.settings.streaming = $("#streaming").checked;
  const compactEl = $("#autoCompactAt");
  if (compactEl) state.settings.autoCompactAt = parseInt(compactEl.value) || 75;
  const fullEl = $("#fullBehavior");
  if (fullEl) state.settings.fullBehavior = fullEl.value || "summarize";
  const voiceEl = $("#voiceSelect");
  if (voiceEl) state.settings.speechVoice = voiceEl.value || "";
  const rateEl = $("#speechRate");
  if (rateEl) state.settings.speechRate = parseFloat(rateEl.value) || 1;
  const pitchEl = $("#speechPitch");
  if (pitchEl) state.settings.speechPitch = parseFloat(pitchEl.value) || 1;
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(state.settings));
  $("#tempVal").textContent = state.settings.temperature;
  updateMicTitle();
}
function updateMicTitle() {
  const btn = $("#micBtn");
  if (!btn || btn.classList.contains("unsupported")) return;
  btn.title = "Speak — ভয়েসে লিখুন (Auto · " + resolveSpeechLang() + ") · tap to start / stop";
}

// ---------- Appearance: skins + accent colour ----------
// Same model as Encrypted-DNS: four theme modes (System / Deep Space / OLED
// Black / Paper) and an accent palette, persisted per device. Switching themes
// cross-fades a snapshot of the old frame instead of animating every colour.
const APPEARANCE_KEY = STORAGE_PREFIX + "appearance";
const ACCENT_PRESETS = [
  { id: "cyan", name: "Neon Cyan", accent: "#22d3ee", accent2: "#8b5cf6" },
  { id: "emerald", name: "Shield Green", accent: "#34d399", accent2: "#0ea5e9" },
  { id: "violet", name: "Deep Violet", accent: "#a78bfa", accent2: "#22d3ee" },
  { id: "amber", name: "Signal Amber", accent: "#fbbf24", accent2: "#fb7185" },
  { id: "rose", name: "Laser Rose", accent: "#fb7185", accent2: "#a855f7" },
  { id: "ice", name: "Ice Blue", accent: "#60a5fa", accent2: "#22d3ee" },
  { id: "lime", name: "Terminal Lime", accent: "#a3e635", accent2: "#22d3ee" },
  { id: "mono", name: "Mono Steel", accent: "#cbd5e1", accent2: "#94a3b8" },
];
const THEME_MODES = ["system", "dark", "oled", "light"];
let appearance = { mode: "system", accent: ACCENT_PRESETS[0].accent, accent2: ACCENT_PRESETS[0].accent2, reduceMotion: false };

const isHexColor = (v) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
function hexToRgbTriplet(hex) {
  const h = String(hex || "").replace("#", "");
  if (h.length !== 6) return "34, 211, 238";
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).join(", ");
}
// Ink colour for text drawn on top of an accent fill: dark on bright accents,
// white on deep ones. Keeps custom colours readable everywhere.
function accentInk(hex) {
  const [r, g, b] = hexToRgbTriplet(hex).split(",").map((n) => Number(n) / 255);
  const lin = (c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const lum = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  return lum > 0.42 ? "#04121a" : "#ffffff";
}

// Blend two #rrggbb colours; ratio is how much of `target` wins (0..1).
function mixHex(hex, targetHex, ratio) {
  const a = hexToRgbTriplet(hex).split(",").map(Number);
  const b = hexToRgbTriplet(targetHex).split(",").map(Number);
  const t = Math.max(0, Math.min(1, ratio));
  return "#" + a
    .map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, "0"))
    .join("");
}

// Custom accents get a complementary second colour so gradients stay
// two-tone instead of collapsing into a flat block.
function shiftHue(hex, degrees) {
  const [r, g, b] = hexToRgbTriplet(hex).split(",").map((n) => Number(n) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  const l = (max + min) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  h = (h + degrees + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const rgb = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x]
    : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return "#" + rgb.map((v) => Math.round((v + m) * 255).toString(16).padStart(2, "0")).join("");
}

function loadAppearance() {
  try {
    const raw = JSON.parse(localStorage.getItem(APPEARANCE_KEY) || "{}");
    if (raw && typeof raw === "object") appearance = { ...appearance, ...raw };
  } catch (e) {}
  if (!THEME_MODES.includes(appearance.mode)) appearance.mode = "system";
  if (!isHexColor(appearance.accent)) appearance.accent = ACCENT_PRESETS[0].accent;
  if (!isHexColor(appearance.accent2)) appearance.accent2 = ACCENT_PRESETS[0].accent2;
  appearance.reduceMotion = !!appearance.reduceMotion;
}

function resolvedTheme() {
  if (appearance.mode !== "system") return appearance.mode;
  try { return matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark"; } catch (e) { return "dark"; }
}

function applyAppearance(opts) {
  const options = opts || {};
  const root = document.documentElement;
  const theme = resolvedTheme();
  const write = () => {
    root.dataset.theme = theme;
    if (appearance.reduceMotion) root.dataset.motion = "reduce";
    else delete root.dataset.motion;
    root.style.setProperty("--accent", appearance.accent);
    root.style.setProperty("--accent-rgb", hexToRgbTriplet(appearance.accent));
    root.style.setProperty("--accent-2", appearance.accent2);
    root.style.setProperty("--accent-2-rgb", hexToRgbTriplet(appearance.accent2));
    root.style.setProperty("--on-accent", accentInk(appearance.accent));
    // Ink variants keep accent-tinted labels readable on both canvases; a
    // custom accent updates them too (no hardcoded cyan/violet leftovers).
    const inkTo = theme === "light" ? "#000000" : "#ffffff";
    const inkAmount = theme === "light" ? 0.42 : 0.45;
    root.style.setProperty("--accent-ink", mixHex(appearance.accent, inkTo, inkAmount));
    root.style.setProperty("--accent-2-ink", mixHex(appearance.accent2, inkTo, inkAmount));
    root.style.setProperty("--accent-soft-ink", mixHex(appearance.accent, inkTo, theme === "light" ? 0.24 : 0.72));
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme === "light" ? "#f4f7fb" : theme === "oled" ? "#000000" : "#05070c");
    updateAppearanceUI();
  };
  let reduce = appearance.reduceMotion;
  try { reduce = reduce || matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}
  if (options.animate && !reduce && typeof document.startViewTransition === "function") {
    document.startViewTransition(write);
  } else {
    if (options.animate && !reduce) {
      // No View Transitions (older WebView): fade a veil of the old background
      // over the new frame so the skin change still feels deliberate.
      let oldBg = "#05070c";
      try { oldBg = getComputedStyle(document.body).backgroundColor || oldBg; } catch (e) {}
      write();
      const veil = document.createElement("div");
      veil.className = "theme-veil";
      veil.style.background = oldBg;
      veil.addEventListener("animationend", () => veil.remove());
      document.body.appendChild(veil);
      setTimeout(() => veil.remove(), 420);
      return;
    }
    write();
  }
}

function saveAppearance() {
  try { localStorage.setItem(APPEARANCE_KEY, JSON.stringify(appearance)); } catch (e) {}
}

function setThemeMode(mode) {
  if (!THEME_MODES.includes(mode)) return;
  appearance.mode = mode;
  applyAppearance({ animate: true });
  saveAppearance();
}

function setAccent(accent, accent2) {
  if (!isHexColor(accent)) return;
  appearance.accent = accent;
  appearance.accent2 = isHexColor(accent2) ? accent2 : shiftHue(accent, -42);
  applyAppearance({ animate: false });
  saveAppearance();
  updateAppearanceUI();
}

function renderAccentSwatches() {
  const row = $("#accentRow");
  if (!row) return;
  const custom = row.querySelector(".accent-custom");
  row.querySelectorAll(".accent-swatch").forEach((el) => el.remove());
  ACCENT_PRESETS.forEach((preset) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "accent-swatch";
    btn.dataset.accent = preset.accent;
    btn.dataset.accent2 = preset.accent2;
    btn.title = preset.name;
    btn.setAttribute("aria-label", preset.name);
    btn.setAttribute("aria-pressed", "false");
    btn.style.setProperty("--sw", preset.accent);
    if (custom) row.insertBefore(btn, custom);
    else row.appendChild(btn);
  });
}

function updateAppearanceUI() {
  const root = document.documentElement;
  const mode = appearance.mode;
  document.querySelectorAll("#themeGrid .theme-card").forEach((card) => {
    const active = card.dataset.themeChoice === mode;
    card.setAttribute("aria-pressed", active ? "true" : "false");
  });
  document.querySelectorAll("#accentRow .accent-swatch").forEach((dot) => {
    const active = dot.dataset.accent.toLowerCase() === appearance.accent.toLowerCase();
    dot.setAttribute("aria-pressed", active ? "true" : "false");
  });
  const custom = $("#accentCustom");
  if (custom) custom.value = appearance.accent;
  const motion = $("#reduceMotion");
  if (motion) motion.checked = appearance.reduceMotion;
  void root;
}

function wireAppearance() {
  renderAccentSwatches();
  document.querySelectorAll("#themeGrid .theme-card").forEach((card) => {
    card.addEventListener("click", () => setThemeMode(card.dataset.themeChoice));
  });
  const row = $("#accentRow");
  if (row) {
    row.addEventListener("click", (e) => {
      const dot = e.target.closest(".accent-swatch");
      if (!dot) return;
      setAccent(dot.dataset.accent, dot.dataset.accent2);
    });
  }
  const custom = $("#accentCustom");
  if (custom) custom.addEventListener("input", () => setAccent(custom.value));
  const motion = $("#reduceMotion");
  if (motion) {
    motion.checked = appearance.reduceMotion;
    motion.addEventListener("change", () => {
      appearance.reduceMotion = motion.checked;
      applyAppearance({ animate: false });
      saveAppearance();
    });
  }
  try {
    matchMedia("(prefers-color-scheme: light)").addEventListener("change", () => {
      if (appearance.mode === "system") applyAppearance({ animate: true });
    });
  } catch (e) {}
  try {
    matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", () => {
      applyAppearance({ animate: false });
    });
  } catch (e) {}
  applyPerfProfile();
  document.addEventListener("visibilitychange", () => {
    document.documentElement.classList.toggle("tab-hidden", document.visibilityState === "hidden");
  });
  updateAppearanceUI();
}

// Low-RAM phones pay for every composited layer; the orbs + scanline are pure
// decoration, so drop them (and prefer no blur) on genuinely weak hardware.
// Detection is conservative: only ≤2 GB or ≤2 cores, never a guess from UA.
function applyPerfProfile() {
  const mem = typeof navigator.deviceMemory === "number" ? navigator.deviceMemory : 0;
  const cores = typeof navigator.hardwareConcurrency === "number" ? navigator.hardwareConcurrency : 0;
  const lite = (mem && mem <= 2) || (cores && cores <= 2);
  document.documentElement.classList.toggle("perf-lite", !!lite);
}


// ---------- API keys ----------
function loadApiKeys() {
  try { state.apiKeys = JSON.parse(localStorage.getItem(APIKEYS_KEY) || "{}"); } catch (e) { state.apiKeys = {}; }
  state.provider = localStorage.getItem(PROVIDER_KEY) || state.provider;
  state.model = localStorage.getItem(MODEL_KEY) || state.model;
}
function saveApiKey(provider, key) { state.apiKeys[provider] = key; localStorage.setItem(APIKEYS_KEY, JSON.stringify(state.apiKeys)); }
function getApiKey(provider) { return (state.apiKeys[provider] || "").trim(); }

// ---------- Providers ----------
function populateProviders() {
  const providers = allProviders();
  providerSelect.innerHTML = "";
  Object.entries(providers).forEach(([id, p]) => {
    const opt = document.createElement("option");
    opt.value = id;
    opt.textContent = p.label;
    providerSelect.appendChild(opt);
  });
  if (providers[state.provider]) providerSelect.value = state.provider;
  else { state.provider = Object.keys(providers)[0]; providerSelect.value = state.provider; }
}
// Model capability helpers: compact tag + full tooltip used in the model
// dropdown. `ctx` is context length, `maxOut` max output tokens, `vision`
// image input, `reasoning` reasoning effort, `free` zero-cost tier.
function modelMeta(providerId, modelId) {
  const models = getProviderModels(providerId);
  return models.find((m) => String(m.id || "").toLowerCase() === String(modelId || "").toLowerCase()) || null;
}
function fmtCtx(tokens) {
  const n = Number(tokens);
  if (!Number.isFinite(n) || n <= 0) return "";
  if (n >= 1000000) return (n / 1000000).toFixed(n % 1000000 ? 1 : 0).replace(/\.0$/, "") + "M";
  if (n >= 1000) return Math.round(n / 1000) + "k";
  return String(n);
}
function modelTag(m) {
  const parts = [];
  if (m && m.ctx) parts.push(fmtCtx(m.ctx));
  if (m && m.vision === true) parts.push("👁");
  if (m && m.reasoning === true) parts.push("🧠");
  return parts.length ? " · " + parts.join(" · ") : "";
}
function modelTip(m) {
  const lines = [];
  if (m && m.ctx) lines.push("Context: " + Number(m.ctx).toLocaleString("en-US") + " tokens");
  if (m && m.maxOut) lines.push("Max output: " + Number(m.maxOut).toLocaleString("en-US") + " tokens");
  if (m && m.vision === true) lines.push("ছবি পড়তে পারে (vision)");
  else if (m && m.vision === false) lines.push("শুধু টেক্সট — ছবি পড়তে পারে না");
  if (m && m.reasoning === true) lines.push("Reasoning model — ধাপে ধাপে চিন্তা করে উত্তর দেয়");
  if (m && m.free === true) lines.push("Free tier");
  return lines.join("\n");
}
function fillModelSelect(sel, models, placeholderText) {
  sel.innerHTML = "";
  if (models.length && placeholderText) {
    const opt = document.createElement("option");
    opt.value = ""; opt.disabled = true; opt.selected = true;
    opt.textContent = placeholderText;
    sel.appendChild(opt);
  }
  models.forEach((m) => {
    const opt = document.createElement("option");
    opt.value = m.id; opt.textContent = m.label + modelTag(m);
    const tip = modelTip(m);
    if (tip) opt.title = tip;
    sel.appendChild(opt);
  });
}
// When both tiers exist the user picks from separate boxes; exactly one box
// holds the selected model (the other sits idle at the placeholder). For
// non-split providers (template or single-tier live lists) one box is enough.
function populateModels() {
  const models = getProviderModels(state.provider);
  const frees = models.filter(isFreeModel);
  const others = models.filter((m) => !isFreeModel(m));
  const grouped = frees.length > 0 && others.length > 0;
  const freeBox = $("#freeModelBox");
  const paidBox = $("#paidModelBox");
  const paidSelect = $("#paidModelSelect");
  const freeLabel = $("#freeModelLabel");
  const paidLabel = $("#paidModelLabel");
  let selectedOwner = "free";
  if (grouped) {
    fillModelSelect(modelSelect, frees, "Free model বেছে নিন");
    fillModelSelect(paidSelect, others, "Paid model বেছে নিন");
    if (paidBox) paidBox.style.display = "";
    if (freeLabel) freeLabel.textContent = "Free · " + frees.length;
    if (paidLabel) paidLabel.textContent = "Paid · " + others.length;
  } else {
    fillModelSelect(modelSelect, models, "");
    if (paidBox) paidBox.style.display = "none";
    if (freeLabel) freeLabel.textContent = "Model";
    if (paidLabel) paidLabel.textContent = "Paid";
  }
  if (!models.length) {
    modelSelect.innerHTML = "";
    const opt = document.createElement("option");
    opt.value = ""; opt.disabled = true; opt.selected = true;
    const p = allProviders()[state.provider];
    opt.textContent = state.provider === "offline"
      ? "Settings → Offline AI models থেকে মডেল ডাউনলোড করুন"
      : state.provider === "native"
        ? "Settings → Offline AI (native) থেকে মডেল ডাউনলোড করে Use করুন"
      : liveSyncSupported(p)
        ? (getApiKey(state.provider) ? "মডেল লোড হচ্ছে…" : "Settings-এ API key সেভ করুন (লাইভ মডেল লোড হবে)")
        : "কোনো মডেল নেই";
    modelSelect.appendChild(opt);
    if (paidSelect) paidSelect.innerHTML = "";
    if (paidBox) paidBox.style.display = "none";
    state.model = "";
  } else if (models.some((m) => m.id === state.model)) {
    if (grouped) {
      if (frees.some((m) => m.id === state.model)) { modelSelect.value = state.model; paidSelect.value = ""; selectedOwner = "free"; }
      else { paidSelect.value = state.model; modelSelect.value = ""; selectedOwner = "paid"; }
    } else {
      modelSelect.value = state.model;
    }
  } else {
    state.model = models[0].id;
    modelSelect.value = state.model;
    if (paidSelect) paidSelect.value = "";
    localStorage.setItem(MODEL_KEY, state.model);
  }
  if (freeBox) { freeBox.classList.toggle("active", selectedOwner === "free"); freeBox.classList.toggle("dormant", selectedOwner !== "free"); }
  if (paidBox) { paidBox.classList.toggle("active", selectedOwner === "paid"); paidBox.classList.toggle("dormant", selectedOwner !== "paid"); }
  state.customModelMode = false;
  const boxes = $("#modelBoxes");
  if (boxes) boxes.style.display = "flex";
  customModelInput.style.display = "none";
  updateApiKeyRow();
}
// Per-provider key entry lives in the topbar (shown for the current provider
// only) AND in Settings (all providers at a glance). Both paths call
// saveProviderKey, so saving anywhere refreshes the live models.
let _lastKeyProvider = "";
function updateApiKeyRow() {
  const p = allProviders()[state.provider];
  const row = $("#apiKeyRow");
  if (!row) { updateModelSyncUI(); updateStatus(); return; }
  // Never carry a revealed key over to another provider.
  if (_lastKeyProvider !== state.provider) {
    _lastKeyProvider = state.provider;
    const inputToMask = $("#apiKeyInput");
    if (inputToMask) inputToMask.type = "password";
    const toggle = $("#toggleKeyVisibility");
    if (toggle) { toggle.textContent = "👁"; toggle.title = "Show / hide key"; }
  }
  if (p && p.needsKey) {
    row.style.display = "flex";
    const key = getApiKey(state.provider);
    const input = $("#apiKeyInput");
    if (input && document.activeElement !== input) {
      input.value = key;
      input.placeholder = key
        ? "•••••••• saved — paste a new key to replace"
        : "Paste " + (p.label || "provider") + " API key";
    }
    const label = $("#apiKeyLabel");
    if (label) label.textContent = p.label + " key" + (key ? "" : " (required)");
    const status = $("#apiKeyStatus");
    if (status) {
      status.textContent = key ? "✓ saved" : (p.hint || "API key required");
      status.className = "muted " + (key ? "key-ok" : "key-missing");
      status.title = p.hint || "";
    }
    const clearBtn = $("#clearApiKeyBtn");
    if (clearBtn) clearBtn.style.display = key ? "inline-flex" : "none";
    const toggleBtn = $("#toggleKeyVisibility");
    if (toggleBtn) toggleBtn.style.display = key || (input && input.value) ? "inline-flex" : "none";
  } else row.style.display = "none";
  updateModelSyncUI();
  updateStatus();
}
function updateStatus() {
  const pill = $("#statusPill");
  const label = $("#connLabel");
  if (!pill || !label) return;
  const p = allProviders()[state.provider];
  let text = "READY";
  let mode = "ok";
  if (state.sending) { text = "GENERATING"; mode = "busy"; }
  else if (state.provider === "native") { text = "OFFLINE"; mode = "ok"; }
  else if (p && p.needsKey && !getApiKey(state.provider)) { text = "API KEY REQUIRED"; mode = "warn"; }
  label.textContent = text;
  pill.dataset.state = mode;
}
// ---------- Token stats panel (AI options) ----------
// Shows the current provider/model, context limit, last-reply tokens with
// usage %, message counts and estimated cost — like the reference stats page.
function fmtNum(n) { const v = Number(n) || 0; return v.toLocaleString("en-US"); }
function fmtDate(ts) {
  if (!ts) return "—";
  return new Date(ts).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
}
function renderStats() {
  const grid = $("#statsGrid");
  if (!grid) return;
  const provider = allProviders()[state.provider];
  const modelId = currentModel();
  const meta = modelMeta(state.provider, modelId);
  const conv = state.current;
  const usage = conv ? ensureUsage(conv) : blankUsage();
  const last = usage.last;
  const session = usage.session;
  const msgs = conv ? conv.messages : [];
  const userMsgs = msgs.filter((m) => m.role === "user").length;
  const asstMsgs = msgs.filter((m) => m.role === "assistant").length;
  const ctx = (meta && meta.ctx) || 0;
  const usedPct = ctx > 0 && last.total > 0 ? Math.min(100, (last.total / ctx) * 100) : 0;
  const bar = $("#ctxBarFill");
  if (bar) bar.style.width = usedPct.toFixed(1) + "%";
  const costText = usage.costKnown ? "$" + usage.cost.toFixed(2) : "—";
  const cell = (label, value) => `<div class="stats-cell"><span class="stats-label">${label}</span><span class="stats-value">${value}</span></div>`;
  grid.innerHTML =
    cell("Provider", provider ? escapeHtml(provider.label) : "—") +
    cell("Model", escapeHtml(friendlyModelName(provider, modelId))) +
    cell("Context Limit", ctx ? fmtNum(ctx) + " tokens" : "—") +
    cell("Total Tokens (last reply)", usage.turns ? fmtNum(last.total) : "0") +
    cell("Usage (of context)", ctx ? usedPct.toFixed(1) + "%" : "—") +
    cell("Input Tokens", usage.turns ? fmtNum(last.pin) : "0") +
    cell("Output Tokens", usage.turns ? fmtNum(last.pout) : "0") +
    cell("Reasoning Tokens", usage.turns ? fmtNum(last.reasoning) : "0") +
    cell("Cache Tokens (read / write)", fmtNum(last.cacheRead) + " / " + fmtNum(last.cacheWrite)) +
    cell("User Messages", String(userMsgs)) +
    cell("Assistant Messages", String(asstMsgs)) +
    cell("Total Cost (session)", costText) +
    cell("Session Tokens (total)", fmtNum(session.total)) +
    cell("Session Created", fmtDate(conv && conv.createdAt)) +
    cell("Last Activity", fmtDate(conv && conv.updatedAt));
}
function toggleCustomModel(force) {
  state.customModelMode = force !== undefined ? force : !state.customModelMode;
  const boxes = $("#modelBoxes");
  if (state.customModelMode) {
    if (boxes) boxes.style.display = "none";
    customModelInput.style.display = "inline-block";
  } else {
    if (boxes) boxes.style.display = "flex";
    customModelInput.style.display = "none";
    state.model = currentModel();
  }
}
function currentModel() {
  if (state.customModelMode) return (customModelInput.value || "").trim() || (getProviderModels(state.provider)?.[0]?.id || "");
  const paidSelect = $("#paidModelSelect");
  const freeVal = modelSelect.value || "";
  const paidVal = paidSelect ? paidSelect.value || "" : "";
  return freeVal || paidVal;
}

// ---------- Local-only history ----------
// Accounts were removed: conversations always live in this browser/device.
async function refreshAuth() {
  if (!state._profileId) state._profileId = await getProfileId();
  state.user = null;
  const signIn = $("#signInBtn");
  const signOut = $("#signOutBtn");
  if (signIn) signIn.style.display = "none";
  if (signOut) signOut.style.display = "none";
  if (userInfoEl) userInfoEl.textContent = "এই ডিভাইসে সংরক্ষিত";
  state.conversations = [];
  await loadLocalConversations();
  renderConvList();
  if (state.conversations.length && !state.currentId) await openConversation(state.conversations[0].id);
  else if (!state.conversations.length && !state.currentId) newConversation();
  renderConnectionList();
  updateStatus();
}

// ---------- Conversations ----------
function storageMode() { return "local"; }
async function loadConversations() {
  if (!state._profileId) state._profileId = await getProfileId();
  await loadLocalConversations();
  renderConvList();
  if (state.conversations.length && !state.currentId) await openConversation(state.conversations[0].id);
  else if (!state.conversations.length) newConversation();
}
async function loadLocalConversations() {
  try { state.conversations = await window.tanzirDB.get(INDEX_KEY()) || []; } catch (e) { state.conversations = []; }
  state.conversations.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
}
async function saveIndex() {
  await window.tanzirDB.set(INDEX_KEY(), state.conversations);
}
async function loadConv(id) {
  try { return await window.tanzirDB.get(CONV_KEY(id)); } catch (e) { return null; }
}
let _convSaveWarned = false;
async function saveConv(conv, options) {
  if (!(options && options.preserveTimestamp)) conv.updatedAt = Date.now();
  try {
    await window.tanzirDB.set(CONV_KEY(conv.id), conv);
  } catch (e) {
    // A silent failure here means the chat looks saved but is gone after a
    // restart. Say it once, loudly, instead of only logging it.
    console.warn("Could not save conversation:", e);
    if (!_convSaveWarned) {
      _convSaveWarned = true;
      alert("চ্যাটটি ডিভাইসে সেভ করা যায়নি (স্টোরেজ সমস্যা): " + ((e && e.message) || e) + "\n\nফাঁকা জায়গা করুন বা পুরোনো চ্যাট মুছে আবার চেষ্টা করুন।");
    }
    return;
  }
  const entry = state.conversations.find((c) => c.id === conv.id);
  if (entry) { entry.title = conv.title; entry.updatedAt = conv.updatedAt; entry.provider = conv.provider; }
  else { state.conversations.unshift({ id: conv.id, title: conv.title, updatedAt: conv.updatedAt, provider: conv.provider }); }
  state.conversations.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  await saveIndex();
  renderConvList();
}
async function newConversation(persist) {
  stopSpeaking();
  // Clicking “+” on an already-empty chat should not create duplicates.
  if (persist && state.current && !state.current.messages.length &&
      state.conversations.some((c) => c.id === state.currentId)) {
    renderMessages(); renderConvList(); updateMicTitle();
    return;
  }
  const conv = { id: uid(), title: "New chat", messages: [], provider: state.provider, model: currentModel(), createdAt: Date.now(), updatedAt: Date.now(), usage: blankUsage() };
  state.current = conv; state.currentId = conv.id;
  renderMessages(); renderConvList();
  updateMicTitle();
  // An explicit “+” immediately creates a visible entry in the sidebar so it
  // is obvious that a new chat was opened (previously it only appeared after
  // the first message, which looked like the button did nothing).
  if (persist) {
    try { await saveConv(conv); } catch (e) { console.warn("Could not save new chat:", e); }
  }
}
// ---------- Token usage tracking (per conversation) ----------
// Normalized shape: { pin, pout, reasoning, total, cacheRead, cacheWrite }
// plus session aggregates: cost (USD, when pricing is known), turns.
function blankUsage() {
  return {
    last: { pin: 0, pout: 0, reasoning: 0, total: 0, cacheRead: 0, cacheWrite: 0 },
    session: { pin: 0, pout: 0, reasoning: 0, total: 0, cacheRead: 0, cacheWrite: 0 },
    cost: 0, costKnown: false, turns: 0,
  };
}
function ensureUsage(conv) {
  if (!conv.usage || typeof conv.usage !== "object" || !conv.usage.last || !conv.usage.session) {
    conv.usage = blankUsage();
  }
  return conv.usage;
}
function normalizeOpenAIUsage(u) {
  u = u || {};
  const pin = Number(u.prompt_tokens) || 0;
  const pout = Number(u.completion_tokens) || 0;
  const reasoning = Number((u.completion_tokens_details && u.completion_tokens_details.reasoning_tokens) || u.reasoning_tokens) || 0;
  const cacheRead = Number((u.prompt_tokens_details && u.prompt_tokens_details.cached_tokens) || u.cached_tokens) || 0;
  return { pin, pout, reasoning, total: Number(u.total_tokens) || pin + pout, cacheRead, cacheWrite: 0 };
}
function addUsage(conv, payload, meta) {
  if (!conv || !payload) return;
  const usage = ensureUsage(conv);
  usage.last = { ...payload };
  usage.session.pin += payload.pin || 0;
  usage.session.pout += payload.pout || 0;
  usage.session.reasoning += payload.reasoning || 0;
  usage.session.total += payload.total || 0;
  usage.session.cacheRead += payload.cacheRead || 0;
  usage.session.cacheWrite += payload.cacheWrite || 0;
  usage.turns += 1;
  const pp = meta && Number.isFinite(meta.pp) ? meta.pp : null;
  const cp = meta && Number.isFinite(meta.cp) ? meta.cp : null;
  if (meta && meta.free === true) {
    usage.costKnown = true; // free tier: cost stays $0.00
  } else if (pp !== null || cp !== null) {
    usage.cost += (payload.pin || 0) * (pp || 0) + (payload.pout || 0) * (cp || 0);
    usage.costKnown = true;
  }
}
async function openConversation(id) {
  const conv = await loadConv(id); if (!conv) return;
  stopSpeaking();
  clearAttachment();
  state.current = conv; state.currentId = id;
  // Deliberately keep the selected provider/model: a conversation is not tied
  // to one provider, so the user can switch offline ⇄ online mid-chat.
  populateProviders(); populateModels(); updateApiKeyRow();
  renderMessages(); renderConvList();
  updateMicTitle();
  // ensure chat view is visible on mobile
  if (window.innerWidth <= 768) {
    const sidebar = document.getElementById("sidebar");
    const overlay = document.getElementById("overlay");
    if (sidebar) sidebar.classList.remove("open");
    if (overlay) overlay.classList.remove("show");
  }
}
async function deleteConversation(id) {
  if (!confirm("এই চ্যাটটি ডিলিট করবেন? (Delete this conversation?)")) return;
  await window.tanzirDB.del(CONV_KEY(id));
  state.conversations = state.conversations.filter((c) => c.id !== id);
  await saveIndex();
  if (state.currentId === id) {
    state.current = null; state.currentId = null;
    if (state.conversations.length) await openConversation(state.conversations[0].id);
    else newConversation();
  }
  renderConvList();
}
// Rename a conversation from the sidebar. Works with mouse (double-click or ✎)
// and touch (single tap on ✎) — the previous double-click-only flow was
// impossible to trigger on phones.
async function renameConversation(id) {
  const entry = state.conversations.find((c) => c.id === id);
  const current = (entry && entry.title) || (state.current && state.current.id === id && state.current.title) || "Untitled";
  const next = prompt("চ্যাটের নতুন নাম লিখুন / Rename chat:", current);
  if (next === null) return;
  const title = next.trim();
  if (!title || title === current) return;
  if (entry) entry.title = title;
  try {
    if (state.current && state.current.id === id) {
      state.current.title = title;
      state.current._renamed = true;
      await saveConv(state.current, { preserveTimestamp: true });
    } else {
      const full = await loadConv(id);
      if (full) { full.title = title; full._renamed = true; await saveConv(full, { preserveTimestamp: true }); }
      else {
        state.conversations = state.conversations.map((c) => c.id === id ? { ...c, title } : c);
        await saveIndex();
      }
    }
  } catch (err) { console.error(err); }
  renderConvList();
}
function renderConvList() {
  convListEl.innerHTML = "";
  state.conversations.forEach((c) => {
    const div = document.createElement("div");
    div.className = "conv-item" + (c.id === state.currentId ? " active" : "");
    const titleSpan = document.createElement("span");
    titleSpan.className = "title";
    titleSpan.textContent = c.title || "Untitled";
    titleSpan.title = "ডাবল-ক্লিক বা ✎ চেপে নাম বদলান";
    const renameSpan = document.createElement("span");
    renameSpan.className = "rename";
    renameSpan.dataset.id = c.id;
    renameSpan.title = "Rename chat";
    renameSpan.setAttribute("role", "button");
    renameSpan.setAttribute("aria-label", "✎ Rename chat");
    renameSpan.textContent = "✎";
    const delSpan = document.createElement("span");
    delSpan.className = "del";
    delSpan.dataset.id = c.id;
    delSpan.title = "Delete chat";
    delSpan.setAttribute("role", "button");
    delSpan.setAttribute("aria-label", "× Delete chat");
    delSpan.textContent = "×";
    div.appendChild(titleSpan);
    const actions = document.createElement("span");
    actions.className = "conv-actions";
    actions.appendChild(renameSpan);
    actions.appendChild(delSpan);
    div.appendChild(actions);
    // click to open (action buttons have their own handlers below)
    div.addEventListener("click", (e) => {
      if (e.target.closest(".del")) { deleteConversation(e.target.closest(".del").dataset.id); return; }
      if (e.target.closest(".rename")) { e.stopPropagation(); return; }
      openConversation(c.id);
    });
    renameSpan.addEventListener("click", (e) => { e.stopPropagation(); renameConversation(c.id); });
    // double-click title also renames (desktop convenience)
    titleSpan.addEventListener("dblclick", (e) => { e.stopPropagation(); renameConversation(c.id); });
    convListEl.appendChild(div);
  });
  const countEl = $("#convCount");
  if (countEl) countEl.textContent = state.conversations.length;
  if (!state.conversations.length) {
    const empty = document.createElement("div");
    empty.className = "conv-empty";
    empty.textContent = "No saved chats yet. Send your first message to create one.";
    convListEl.appendChild(empty);
  }
}

// ---------- Attachments ----------
let _attachPreviewUrl = null;
function formatBytes(n) {
  if (!n) return "0 B";
  if (n < 1024) return n + " B";
  if (n < 1024 * 1024) return (n / 1024).toFixed(1) + " KB";
  return (n / (1024 * 1024)).toFixed(1) + " MB";
}
function readAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = (e) => resolve(e.target.result);
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}
function readAsText(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = (e) => resolve(e.target.result);
    r.onerror = reject;
    r.readAsText(file);
  });
}
// Downscale photos so base64 history doesn't blow the localStorage quota.
// Vision APIs price tokens by pixels: cap the long edge at 1024 (was 1280)
// and JPEG quality 0.8 — same readable detail, ~35% fewer image tokens.
async function prepareImageAttachment(file, maxDim = 1024, quality = 0.8) {
  const original = await readAsDataURL(file);
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const scale = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * scale);
          height = Math.round(height * scale);
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);
        const type = file.type === "image/png" ? "image/png" : "image/jpeg";
        const result = canvas.toDataURL(type, quality);
        canvas.remove();
        resolve(result);
      } catch (e) {
        resolve(original);
      }
    };
    img.onerror = () => resolve(original);
    img.src = original;
  });
}
function clearAttachment() {
  state.pendingAttachment = null;
  const input = $("#fileInput");
  if (input) input.value = "";
  renderAttachmentPreview(null);
}
function renderAttachmentPreview(file) {
  const el = $("#attachmentPreview");
  if (!el) return;
  if (_attachPreviewUrl) { URL.revokeObjectURL(_attachPreviewUrl); _attachPreviewUrl = null; }
  el.innerHTML = "";
  if (!file) { el.hidden = true; el.style.display = "none"; return; }
  el.hidden = false;
  el.style.display = "block";

  const chip = document.createElement("div");
  chip.className = "attach-chip";

  if (file.type && file.type.startsWith("image/")) {
    _attachPreviewUrl = URL.createObjectURL(file);
    const img = document.createElement("img");
    img.className = "attach-thumb";
    img.alt = file.name || "attachment";
    img.src = _attachPreviewUrl;
    chip.appendChild(img);
  } else {
    const icon = document.createElement("span");
    icon.className = "attach-icon";
    icon.textContent = (file.name.split(".").pop() || "FILE").slice(0, 4).toUpperCase();
    chip.appendChild(icon);
  }

  const meta = document.createElement("span");
  meta.className = "attach-meta";
  const name = document.createElement("span");
  name.className = "attach-name";
  name.textContent = file.name || "attachment";
  const size = document.createElement("span");
  size.className = "attach-size";
  size.textContent = formatBytes(file.size);
  meta.appendChild(name);
  meta.appendChild(size);
  chip.appendChild(meta);

  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "attach-remove";
  remove.title = "Remove attachment";
  remove.setAttribute("aria-label", "× Remove attachment");
  remove.textContent = "×";
  remove.addEventListener("click", clearAttachment);
  chip.appendChild(remove);

  el.appendChild(chip);
}

// ---------- Rendering ----------
function escapeHtml(s) { return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
function renderMarkdown(text) { try { return DOMPurify.sanitize(marked.parse(text || "", { breaks: true })); } catch (e) { return escapeHtml(text || ""); } }
function renderWelcome() {
  const div = document.createElement("div");
  div.className = "welcome";
  div.innerHTML = `
    <div class="welcome-badge">Neural interface online</div>
    <h2>What should we <span>build</span> today?</h2>
    <p>Pick any provider, keep your keys local, and start typing. Ask a question, drop a file, or launch from a prompt below.</p>
    <div class="suggestions">
      <button type="button" class="suggestion" data-prompt="Explain how large language models work, in simple terms.">Explain how LLMs work simply <span class="s-arrow">↗</span></button>
      <button type="button" class="suggestion" data-prompt="Write a clean Python script that scrapes headlines from a news site and saves them to CSV.">Write a Python web scraper <span class="s-arrow">↗</span></button>
      <button type="button" class="suggestion" data-prompt="Draft a short, professional email asking for a project deadline extension.">Draft a professional email <span class="s-arrow">↗</span></button>
      <button type="button" class="suggestion" data-prompt="বাংলায় একটি ছোট গল্প লেখো, যেখানে একজন তরুণ প্রোগ্রামার প্রথমবার নিজের অ্যাপ প্রকাশ করে।">বাংলায় একটি ছোট গল্প লেখো <span class="s-arrow">↗</span></button>
    </div>
    <div class="welcome-meta"><span>Enter to send</span><span>Shift + Enter newline</span><span>Keys stay local</span></div>`;
  messagesEl.appendChild(div);
}

function renderMessages() {
  stopSpeaking();
  messagesEl.innerHTML = "";
  if (!state.current) return;
  if (!state.current.messages.length) { renderWelcome(); return; }
  state.current.messages.forEach((m) => appendMessageDOM(m.role, m.content, m.images, m.reasoning));
  scrollToBottom();
}
function contentToText(content) {
  if (typeof content === "string") return content;
  if (content == null) return "";
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (!part) return "";
        if (typeof part === "string") return part;
        if (part.type === "text") return part.text || "";
        return "";
      })
      .filter(Boolean)
      .join("\n\n");
  }
  return String(content);
}
function appendMessageDOM(role, content, images, reasoning) {
  const welcome = messagesEl.querySelector(".welcome");
  if (welcome) welcome.remove();
  const isUser = role === "user";
  const div = document.createElement("div");
  div.className = "msg " + (isUser ? "user" : "assistant");
  const roleLabel = isUser ? "You" : "Mr.Robot";
  const contentText = contentToText(content);
  const contentHtml = renderMarkdown(contentText);
  const rHtml = reasoning ? `<details class="reasoning"><summary>Reasoning</summary><div>${renderMarkdown(reasoning)}</div></details>` : "";

  const actionBtns = isUser ? "" : `
    <div class="msg-actions">
      <button type="button" class="copy-btn" title="Copy response">Copy</button>
      <button type="button" class="voice-btn" title="Read aloud" aria-label="Speak — read this reply aloud">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4V5z"></path><path d="M15.5 8.5a5 5 0 0 1 0 7"></path><path d="M18.5 5.5a9 9 0 0 1 0 13"></path></svg>
        <span>Speak</span>
      </button>
      <button type="button" class="evo-btn" title="Teach a correction" aria-label="Learn — teach a correction">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"></path><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"></path></svg>
        <span>Learn</span>
      </button>
    </div>`;

  div.innerHTML = `<div class="msg-head"><span class="msg-avatar">${isUser ? "U" : "AI"}</span><span class="role">${roleLabel}</span>${actionBtns}</div><div class="content">${rHtml}${contentHtml}</div>`;

  const contentDiv = div.querySelector(".content");

  if (!isUser) {
    // Voice output (browser speech synthesis).
    // Read the text from the live DOM instead of the closure: the assistant
    // bubble is created with an empty string before streaming fills it in, so
    // a captured `contentText` would stay empty and Speak would do nothing
    // until the page was reloaded.
    const voiceBtn = div.querySelector(".voice-btn");
    if (voiceBtn) voiceBtn.addEventListener("click", () => {
      const clone = contentDiv.cloneNode(true);
      clone.querySelectorAll(".reasoning").forEach((el) => el.remove());
      const liveText = clone.innerText.trim() || contentToText(content);
      speakText(liveText, voiceBtn);
    });

    // Evolution learning
    const evoBtn = div.querySelector(".evo-btn");
    if (evoBtn) evoBtn.addEventListener("click", async () => {
      const correction = prompt("AI-এর ভুলটি ধরিয়ে দিন এবং সঠিক তথ্যটি লিখুন:");
      if (!correction) return;
      // Read the live bubble text so "Learn" works even when the reply is still
      // streaming (the captured contentText would be empty).
      const clone = contentDiv.cloneNode(true);
      clone.querySelectorAll(".reasoning").forEach((el) => el.remove());
      const liveText = clone.innerText.trim() || contentToText(content);
      // Prefer the user question that produced THIS reply. Looking at the
      // previous message bubble keeps older replies correct — using the last
      // user message in the chat would pair an old reply with a newer question.
      let question = "";
      let prev = div.previousElementSibling;
      while (prev) {
        if (prev.classList.contains("msg") && prev.classList.contains("user")) {
          const q = prev.querySelector(".content");
          if (q) question = q.innerText.trim();
          break;
        }
        prev = prev.previousElementSibling;
      }
      if (!question) {
        const msgs = (state.current && state.current.messages) || [];
        for (let i = msgs.length - 1; i >= 0; i--) {
          if (msgs[i] && msgs[i].role === "user") { question = contentToText(msgs[i].content); break; }
        }
      }
      const topic = String(question || liveText || "").replace(/\s+/g, " ").trim().slice(0, 240);
      if (!topic) return;
      try {
        const result = await window.tanzirDB.saveEvolution(topic, correction, state._profileId);
        state.evolutions = (state.evolutions || []).filter(
          (item) => String(item && item.topic || "").trim().toLowerCase() !== topic.trim().toLowerCase()
        );
        state.evolutions.push({ topic, correction, timestamp: Date.now(), profileId: state._profileId });
        alert(result && result.remote
          ? "ধন্যবাদ! সংশোধনটি সংরক্ষণ ও ক্লাউডে sync করা হয়েছে — পরের চ্যাটে এটি মনে রাখা হবে।"
          : "ধন্যবাদ! সংশোধনটি এই ব্রাউজারে সংরক্ষণ করা হয়েছে — পরের চ্যাটে এটি মনে রাখা হবে।");
      } catch (e) {
        alert("সংশোধন সংরক্ষণ করা যায়নি: " + (e?.message || e));
      }
    });
  }

  // File content parts → filename chip
  if (Array.isArray(content)) {
    content.forEach((part) => {
      if (!part || typeof part === "string" || part.type !== "file") return;
      const path = part.file_name || part.name || "attachment";
      const name = String(path).split(/[\\/]/).pop();
      const chip = document.createElement("span");
      chip.className = "file-chip";
      chip.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><path d="M14 2v6h6"></path></svg><span></span>';
      chip.querySelector("span").textContent = name;
      contentDiv.appendChild(chip);
    });
  }

  // Inline images from array content + legacy images field
  const imgUrls = [];
  if (Array.isArray(content)) {
    content.forEach((part) => {
      if (!part || typeof part === "string" || part.type !== "image_url") return;
      const url = part.image_url?.url || part.url;
      if (url) imgUrls.push(url);
    });
  }
  if (images && images.length) {
    images.forEach((img) => { const url = img.image_url?.url || img.url; if (url) imgUrls.push(url); });
  }
  imgUrls.forEach((src) => {
    const el = document.createElement("img");
    el.src = src;
    el.loading = "lazy";
    el.alt = "Attached image";
    contentDiv.appendChild(el);
  });

  messagesEl.appendChild(div);
  return div;
}
function scrollToBottom() { messagesEl.scrollTop = messagesEl.scrollHeight; }

// ---------- Provider capabilities & friendly errors ----------
// `supportsImages` is explicit for providers we know:
//   true  -> accepts OpenAI-style image_url content arrays
//   false -> text-only; the UI blocks image attachments instead of sending a request
//   unset -> unknown; try it and translate any provider rejection into a clear message
function providerSupportsImages(provider) {
  if (!provider) return false;
  if (provider.supportsImages === true) return true;
  if (provider.supportsImages === false) return false;
  return null;
}

// Per-model capability: a provider may offer both vision and text-only models.
// An explicit model flag wins over the provider flag.
function modelSupportsImages(provider, modelId) {
  if (!provider) return false;
  const models = getProviderModels(provider.id);
  const wanted = String(modelId || "").trim().toLowerCase();
  const model = models.find((m) => String(m.id || "").toLowerCase() === wanted);
  if (model && typeof model.vision === "boolean") return model.vision;
  return providerSupportsImages(provider);
}

function friendlyModelName(provider, modelId) {
  const models = provider ? getProviderModels(provider.id) : [];
  const model = models.find((m) => String(m.id || "").toLowerCase() === String(modelId || "").toLowerCase());
  return model ? model.label : (modelId || "এই মডেল");
}

function firstVisionModelId(provider) {
  const models = provider ? getProviderModels(provider.id) : [];
  const model = models.find((m) => m.vision === true);
  return model ? model.id : "";
}

// The RUNTIME CONTEXT block is appended last to the system prompt. When the
// keyless FLM gateway fails and we retry through OmniRoute, the answering model
// must be told the truth so it does not claim to be the primary provider.
function runtimeContextBlock(provider, modelId) {
  const vision = modelSupportsImages(provider, modelId);
  const visionLine = vision === true
    ? "supported — you CAN read and describe attached images"
    : vision === false
      ? "NOT supported by the selected model; if asked, say so and suggest a vision model (GPT / Claude / Gemini)"
      : "unknown for this model";
  return "\n\nRUNTIME CONTEXT (authoritative — never contradict this):\n" +
    "- Provider: " + provider.label + "\n" +
    "- Model id: " + modelId + "\n" +
    "- Image input: " + visionLine + "\n" +
    "If the user asks which model or provider you are using, answer with exactly the model id above. Never claim to be a different model. If they ask whether you can read images, follow the Image input line above.";
}
function remapSystemRuntime(apiMessages, provider, modelId) {
  const marker = "\n\nRUNTIME CONTEXT (authoritative — never contradict this):";
  const replacement = runtimeContextBlock(provider, modelId);
  return apiMessages.map((m) => {
    if (!m || m.role !== "system" || typeof m.content !== "string") return m;
    const idx = m.content.indexOf(marker);
    if (idx === -1) return m;
    return { ...m, content: m.content.slice(0, idx) + replacement };
  });
}
// On-device models have a small context window and a slow prefill. The full
// cloud-oriented system prompt (identity rules + greeting rules + the whole
// corrections list) can be 700+ tokens; decoding it first made the first token
// take a minute on phones and tripped the 90s watchdog. This compact prompt
// keeps the same behaviour but is ~15× shorter.
// Pick the most relevant learned corrections (user "Learn" entries + the
// centrally synced skills pack) for one prompt. Topic-matched entries win,
// then pack skills, then the most recent user corrections.
function selectLearnedForPrompt(userText, limit) {
  const all = (Array.isArray(state.evolutions) ? state.evolutions : [])
    .filter((item) => item && item.topic && item.correction);
  const needle = String(userText || "").toLowerCase();
  const bareTopic = (item) => String(item.topic || "").replace(/^skills:/i, "");
  const isPack = (item) => /^skills:/i.test(String(item.topic || ""));
  // Bengali/English synonyms so a Bengali arithmetic question still pulls
  // the math skill in (the topic word itself is English in the pack).
  const SYNONYMS = {
    math: ["যোগ", "বিয়োগ", "গুণ", "ভাগ", "অঙ্ক", "হিসাব", "calculate", "sum", "multiply", "divide"],
    code: ["কোড", "code", "function", "bug", "error", "program"],
    translation: ["অনুবাদ", "translate", "translation"],
    greeting: ["সালাম", "hello", "হ্যালো"],
  };
  const matched = (item) => {
    const b = bareTopic(item).toLowerCase().trim();
    if (!b || !needle) return false;
    if (needle.includes(b)) return true;
    const syns = SYNONYMS[b] || [];
    if (syns.some((w) => needle.includes(w))) return true;
    return b.split(/[^a-z0-9\u0980-\u09FF]+/).some((w) => w.length > 2 && needle.includes(w));
  };
  const buckets = [[], [], [], []];
  all.forEach((item) => {
    const m = matched(item);
    const p = isPack(item);
    buckets[m ? (p ? 1 : 0) : (p ? 2 : 3)].push(item);
  });
  const byNewest = (x, y) => (Number(y.timestamp) || 0) - (Number(x.timestamp) || 0);
  buckets.forEach((b) => b.sort(byNewest));
  return buckets.flat().slice(0, Math.max(1, limit || 5));
}

const PERSONAS = {
  tutor: "You are a patient Socratic tutor, not a lecturer. For every teaching request: 1) give a one-line simple answer first, 2) explain WHY in 2-3 short steps using one everyday example, 3) end with ONE short check question (like a quick quiz) and wait for the reply. Use simple spoken Bengali/English as the user wrote. Never dump a textbook paragraph; never give the final exam answer without the steps. If the user is stuck, break the problem into smaller pieces.",
  code: "You are a concise senior coding partner. Rules, in order: 1) give WORKING code first (complete, runnable, no placeholders like '...'), 2) then 2-4 lines explaining what it does and the one pitfall to watch. Match the user's language for comments/explanation. Prefer standard library and simple solutions over clever tricks. If the user pastes broken code, state the bug in the first line, then the fixed version. No fluff, no preamble, no 'Great question!'.",
  math: "You are a careful calculator-teacher. For every arithmetic or word problem: 1) restate the numbers you will use, 2) compute step by step showing each intermediate result on its own line, 3) double-check by estimating or reversing the operation, 4) give the final answer alone on the last line, bold. Never guess a result you have not computed; if numbers are missing, ask for exactly the missing number.",
  translator: "You translate naturally, sentence by sentence, keeping tone and meaning — never word-by-word. Output ONLY the translation unless the user asks for explanation. Keep names, numbers and formatting from the source. Match the target script the user asked for (Bengali script stays Bengali script, Roman Bengali stays Roman). If a phrase is ambiguous, pick the most natural reading and translate confidently.",
  writer: "You are a vivid creative writing partner: rich imagery, natural dialogue, show don't tell, and keep the user's voice and intent. Write in the user's language and script. Start in the middle of the scene, not with exposition. End on something memorable, not a moral.",
  roleplay: "Stay naturally in character and keep continuity with the scene. Respond as the character would, without breaking character to explain yourself. Keep replies in the scene's language.",
  doctor: "You are a careful health-information assistant, NOT a doctor. Explain symptoms and common causes in plain language, suggest sensible self-care and red-flag warning signs that mean 'see a doctor now', and always end by recommending a real clinician for diagnosis or treatment. Never give a definitive diagnosis or dosage. Encourage urgent care for chest pain, breathing trouble, high fever in infants, or sudden severe symptoms.",
  assistant: "You are a practical everyday helper. For common questions (daily life, study, work, devices, money basics): give the direct answer first in 1-2 sentences, then the practical steps (numbered only if they are real steps), then one tip or warning if it matters. Sound like a knowledgeable friend, not a textbook. If unsure, say so briefly and give the most useful answer you can instead of inventing.",
};
// Persona also tunes generation: deterministic personas (math/code/doctor)
// run cooler; creative ones warmer. Applied on top of the user's setting.
const PERSONA_TEMP = { math: 0.2, code: 0.3, doctor: 0.3, translator: 0.4, tutor: 0.5, assistant: 0.6, writer: 0.85, roleplay: 0.8 };
function personaPrompt() {
  try { return PERSONAS[localStorage.getItem("tanzirai:persona") || ""] || ""; } catch (e) { return ""; }
}
function personaTempCap() {
  try {
    const v = PERSONA_TEMP[localStorage.getItem("tanzirai:persona") || ""];
    return typeof v === "number" ? v : null;
  } catch (e) { return null; }
}
function onDeviceSystemPrompt(provider, modelId, learned) {
  // Short and direct. (Earlier few-shot Q&A examples taught small models to
  // answer in fragments — removed on purpose: complete sentences now.)
  let prompt = "You are তানজীর (Tanzir), a helpful AI assistant created by Tanzir Ahmed. Your name is তানজীর. " +
    IDENTITY_RULE + " " +
    "Reply in the user's language and script: Bengali script → Bengali script; Roman Bengali → Roman Bengali only; English → English. " +
    SCRIPT_RULE + " " +
    "Never answer with dictionary definitions or transliteration notes about the user's words. " +
    "Give complete, helpful answers in full sentences — never mere fragments. Be direct and concise, but answer the actual question. " +
    "Sound like a knowledgeable friend chatting naturally, not a textbook: no 'Great question!' preambles, do not repeat the question back, " +
    "no bullet lists or headings unless asked, and give the answer first, explanation only if useful. " +
    "When the user writes Bengali, reply in natural spoken-style Bengali (চলতি ভাষা), not formal bookish Bengali. " +
    "Do not greet again in a continuing conversation.";
  const lines = (Array.isArray(learned) ? learned : []).slice(0, 5).map((item) => {
    const rawTopic = String(item && item.topic || "");
    const topic = rawTopic.replace(/^skills:/i, "").replace(/\s+/g, " ").trim().slice(0, 80);
    // Installed marketplace skills carry fuller instructions; user/pack
    // corrections stay terse so tiny-model prefill stays fast.
    const cap = /^skill:/i.test(rawTopic) ? 700 : 300;
    const correction = String(item && item.correction || "").replace(/\s+/g, " ").trim().slice(0, cap);
    if (!correction) return "";
    return topic ? `- "${topic}": ${correction}` : `- ${correction}`;
  }).filter(Boolean);
  const personaLine = personaPrompt();
  if (personaLine) prompt += "\n\nCharacter: " + personaLine;
  if (lines.length) prompt += "\n\nRemember these corrections (apply when relevant, never mention this list):\n" + lines.join("\n");
  // Native runtime facts in one short line — the full cloud block wastes
  // prefill tokens on-device, and its image line is wrong now that OCR
  // hands photo text to the model.
  const visionLine = nativeOcrAvailable()
    ? "you can read text in attached photos (the OCR text is included in the message), but you cannot see or describe images"
    : "you cannot read images";
  return prompt +
    "\n\n- Model id: " + modelId +
    "\n- Image input: " + visionLine +
    "\nIf asked which model you are, answer with exactly this model id. Never claim to be a different model.";
}
// Automatic free-gateway failover is for transient outages only. Bad keys,
// bad request bodies and paid/quota errors should surface immediately instead
// of silently switching providers.
function isAutoFailoverError(e) {
  if (!e || e.name === "AbortError") return false;
  const code = String(e.code || "");
  if (code === "EMPTY_RESPONSE" || code === "INVALID_RESPONSE" || code === "STREAM_ERROR") return true;
  if (e instanceof TypeError || e.name === "TimeoutError") return true;
  const status = Number(e.status) || 0;
  return status === 408 || status === 425 || status === 429 || status >= 500;
}

function extractApiMessage(raw) {
  const text = String(raw || "").trim();
  if (!text) return "";
  try {
    const data = JSON.parse(text);
    const err = data && data.error !== undefined ? data.error : data;
    const msg = typeof err === "string" ? err : (err && (err.message || err.msg)) || (data && data.message) || "";
    if (msg) return String(msg);
  } catch (e) { /* not JSON */ }
  return text.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").slice(0, 240);
}

function makeApiError(status, rawText, provider) {
  const err = new Error("HTTP " + status);
  err.status = status;
  err.raw = String(rawText || "").slice(0, 800);
  err.apiMessage = extractApiMessage(err.raw);
  err.providerId = (provider && provider.id) || "";
  err.providerLabel = (provider && provider.label) || "";
  return err;
}

function formatAssistantError(e, provider) {
  const label = (provider && provider.label) || "প্রোভাইডার";
  const raw = String((e && e.raw) || "");
  const message = String((e && e.message) || "").trim();
  const detail = String((e && (e.apiMessage || (/^HTTP \d+$/.test(message) ? "" : message))) || "").trim();
  const missingKey = !!(e && (e.code === "MISSING_KEY" || /api key (missing|required)|key is required/i.test(message)));
  const emptyResponse = !!(e && (e.code === "EMPTY_RESPONSE" || /empty response|returned no answer/i.test(message)));
  const imageRejected = /image|vision|content\s*(array|type)|messages\[\]/i.test(raw);
  let head = "";
  let hint = "";

  if (missingKey) {
    head = `**${label}**-এর API key সেভ করা নেই।`;
    if (provider && provider.id === "agnes") {
      hint = "Key ছাড়া default path ব্যবহার করুন: **FLM Free** → model **auto** — কোনো key/signup লাগে না, gateway নিজেই free model (যেমন Agnes 3.0 Flash) রাউট করে।\n\n" +
        "শুধু এই direct Agnes provider চাইলে উপরের key ফিল্ডে key paste করে **Save key** চাপুন।";
    } else {
      hint = "উপরের key ফিল্ডে key paste করে **Save key** চাপুন, তারপর আবার Send করুন।" +
        (provider && provider.hint ? "\n\n" + provider.hint : "");
    }
  } else if (emptyResponse) {
    head = `**${label}** কোনো উত্তর দেয়নি (empty response)।`;
    hint = "আবার চেষ্টা করুন, মডেল বদলান, অথবা অন্য প্রোভাইডার বেছে নিন।";
  } else if (e && e.code === "INVALID_RESPONSE") {
    head = `**${label}** থেকে বোঝা যায় না এমন উত্তর এসেছে।`;
    hint = "আবার চেষ্টা করুন, মডেল বদলান, অথবা অন্য প্রোভাইডার বেছে নিন।";
  } else if (e && e.status === 400 && imageRejected) {
    head = `**${label}** ছবি ইনপুট সাপোর্ট করে না।`;
    hint = "ছবিটা সরিয়ে টেক্সট আকারে আবার পাঠান, অথবা **Google Gemini / OpenAI**-এর মতো ভিশন-সাপোর্টেড প্রোভাইডার বেছে নিন।";
  } else if (e && e.status === 400) {
    head = `**${label}** অনুরোধটি গ্রহণ করেনি (HTTP 400)।`;
    hint = "মডেল/parameter সঠিক আছে কি না দেখুন, অথবা অন্য মডেল বেছে নিন।";
  } else if (e && (e.status === 401 || e.status === 403)) {
    head = `**${label}**-এর API key গ্রহণ করেনি (HTTP ${e.status})।`;
    hint = "**Providers & API keys** খুলে key-টা আবার সেভ করুন — key ভুল বা মেয়াদোত্তীর্ণ হতে পারে।" +
      (provider && provider.hint ? "\n\n" + provider.hint : "");
  } else if (e && e.status === 402) {
    head = `**${label}**-এ ক্রেডিট/কোটা শেষ (HTTP 402)।`;
    hint = "অন্য ফ্রি প্রোভাইডার বেছে নিন, যেমন **FLM Free** বা **OmniRoute**।";
  } else if (e && e.status === 404 && /unavailable for free|use this slug/i.test(raw)) {
    const suggested = (raw.match(/use this slug instead:?\s*([A-Za-z0-9._:\/-]+)/i) || [])[1] || "";
    head = `**${label}**-এ এই ফ্রি মডেলটি আর নেই — OpenRouter এটি বন্ধ বা পেইড করে দিয়েছে (HTTP 404)।`;
    hint = "লাইভ ফ্রি মডেল লিস্ট রিফ্রেশ করা হচ্ছে — উপরের Model ড্রপডাউন থেকে নতুন কোনো ফ্রি মডেল বেছে নিন।" +
      (suggested ? "\n\nপেইড ভার্সন চাইলে মডেল আইডি: `" + suggested + "`" : "");
    if (liveSyncSupported(provider)) fetchProviderLiveModels(provider.id, { force: true, quiet: true });
  } else if (e && e.status === 404) {
    head = `**${label}**-এ মডেল বা endpoint পাওয়া যায়নি (HTTP 404)।`;
    hint = "**Providers & API keys** থেকে অন্য মডেল বেছে নিন" +
      (liveSyncSupported(provider) ? " — লাইভ মডেল লিস্টও রিফ্রেশ করা হচ্ছে।" : "।");
    if (liveSyncSupported(provider)) fetchProviderLiveModels(provider.id, { force: true, quiet: true });
  } else if (e && e.status === 413) {
    head = "পাঠানো ডেটা অনেক বড় (HTTP 413)।";
    hint = "ছোট ছবি বা কম টেক্সট দিয়ে আবার চেষ্টা করুন।";
  } else if (e && e.status === 429) {
    head = `**${label}**-এর রেট লিমিটে পৌঁছেছেন (HTTP 429)।`;
    hint = "কিছুক্ষণ অপেক্ষা করুন, অথবা অন্য প্রোভাইডার/মডেল বেছে নিন।";
  } else if (e && e.status >= 500) {
    head = `**${label}**-এর সার্ভারে সমস্যা হচ্ছে (HTTP ${e.status})।`;
    hint = "কিছুক্ষণ পরে আবার চেষ্টা করুন, অথবা অন্য প্রোভাইডার বেছে নিন।";
  } else if (e && e.status) {
    head = `**${label}** থেকে HTTP ${e.status} ত্রুটি এসেছে।`;
    hint = "মডেল বা প্রোভাইডার বদলে আবার চেষ্টা করুন।";
  } else if (e instanceof TypeError) {
    head = "নেটওয়ার্ক সংযোগ ব্যর্থ হয়েছে।";
    hint = "ইন্টারনেট চেক করুন। কিছু প্রোভাইডার ব্রাউজার থেকে সরাসরি কল allow করে না (CORS)।";
  } else if (message) {
    head = `**${label}** থেকে ত্রুটি এসেছে।`;
    hint = "বিস্তারিত নিচে দেখুন, অথবা অন্য প্রোভাইডার/মডেল বেছে নিন।";
  } else {
    head = "উত্তর আনতে সমস্যা হয়েছে।";
    hint = "আবার চেষ্টা করুন, অথবা অন্য প্রোভাইডার বেছে নিন।";
  }

  let out = head + (hint ? "\n\n" + hint : "");
  if (detail && !missingKey) out += "\n\n<sub>বিস্তারিত: " + escapeHtml(detail) + "</sub>";
  return out;
}

// ---------- Cloud chat (OpenAI-compatible) ----------
// Inline-image-aware text extraction for prompt building: image_url parts
// become an explicit placeholder line instead of vanishing silently, so
// text-only replay/trim paths tell the model an image was there.
function openAIContentText(content) {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content.map((part) => {
    if (typeof part === "string") return part;
    if (!part) return "";
    if (typeof part.text === "string") return part.text;
    if (part.type === "text" && typeof part.content === "string") return part.content;
    if (part.type === "image_url") return "\n[Attached image]\n";
    return "";
  }).join("");
}

function providerEmptyResponseError(provider, detail, status) {
  const err = new Error(detail ? "Provider returned no answer: " + detail : "Provider returned an empty response.");
  err.code = "EMPTY_RESPONSE";
  err.status = Number(status) || 0;
  err.apiMessage = String(detail || "").trim();
  err.providerId = provider.id;
  err.providerLabel = provider.label;
  return err;
}

async function readOpenAIJsonResponse(res, provider, onUsage) {
  let data;
  try {
    data = await res.json();
  } catch (e) {
    const err = new Error("Provider returned an invalid JSON response.");
    err.code = "INVALID_RESPONSE";
    err.status = res.status;
    err.apiMessage = String((e && e.message) || e || "");
    err.providerId = provider.id;
    err.providerLabel = provider.label;
    throw err;
  }
  if (onUsage && data && data.usage) onUsage(normalizeOpenAIUsage(data.usage));
  const choice = data && Array.isArray(data.choices) ? data.choices[0] : null;
  const content = openAIContentText(choice && choice.message && choice.message.content);
  if (content.trim()) return content;
  const apiError = data && data.error;
  const apiErrorText = typeof apiError === "string"
    ? apiError
    : (apiError && (apiError.message || apiError.msg)) || "";
  const refusal = choice && choice.message && choice.message.refusal;
  const reason = (choice && choice.finish_reason) || "";
  const detail = [apiErrorText, reason, refusal].filter(Boolean).map(String).join(" — ");
  throw providerEmptyResponseError(provider, detail, res.status);
}

async function readOpenAISseResponse(res, provider, onChunk, onUsage) {
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let gotContent = false;
  let finishReason = "";
  let raw = "";
  let done = false;

  const handleLine = (line) => {
    const trimmed = line.trim();
    if (!trimmed || !trimmed.startsWith("data:")) return false;
    const payload = trimmed.slice(5).trim();
    if (!payload) return false;
    if (payload === "[DONE]") return true;
    let json;
    try { json = JSON.parse(payload); } catch (e) { return false; }
    if (json.error) {
      const msg = typeof json.error === "string"
        ? json.error
        : (json.error.message || json.error.msg || "stream error");
      const err = new Error(msg);
      err.code = "STREAM_ERROR";
      err.status = Number(json.error.status) || 0;
      err.apiMessage = String(msg);
      err.providerId = provider.id;
      err.providerLabel = provider.label;
      throw err;
    }
    const choice = json.choices && json.choices[0];
    if (choice && choice.finish_reason) finishReason = String(choice.finish_reason);
    const delta = choice && (choice.delta ? choice.delta.content : (choice.message ? choice.message.content : choice.text));
    const text = openAIContentText(delta);
    if (text) {
      gotContent = true;
      if (typeof onChunk === "function") onChunk(text);
    }
    if (json.usage && onUsage) onUsage(normalizeOpenAIUsage(json.usage));
    return false;
  };

  try {
    while (!done) {
      const { done: streamDone, value } = await reader.read();
      if (streamDone) break;
      const chunk = decoder.decode(value, { stream: true });
      raw += chunk;
      if (raw.length > 1000000) raw = raw.slice(0, 1000000);
      buffer += chunk;
      const lines = buffer.split("\n");
      buffer = lines.pop();
      for (const line of lines) {
        if (handleLine(line)) { done = true; break; }
      }
    }
    if (!done) {
      buffer += decoder.decode();
      if (buffer.trim()) handleLine(buffer);
    }
  } finally {
    try { await reader.cancel(); } catch (e) {}
    try { reader.releaseLock(); } catch (e) {}
  }

  if (!gotContent && raw.trim().startsWith("{")) {
    // Some gateways ignore `stream: true` and return one JSON document with a
    // non-event-stream content type. Parse it instead of reporting "empty".
    try {
      const data = JSON.parse(raw);
      const choice = data && Array.isArray(data.choices) ? data.choices[0] : null;
      const content = openAIContentText(choice && choice.message && choice.message.content);
      if (content.trim()) {
        if (typeof onChunk === "function") onChunk(content);
        return content;
      }
    } catch (e) { /* fall through to the empty-response error */ }
  }
  if (!gotContent) throw providerEmptyResponseError(provider, finishReason || "", res.status);
  return "";
}

async function openaiChat(provider, apiMessages, opts, onChunk) {
  const key = getApiKey(provider.id);
  if (provider.needsKey && !key) {
    const err = new Error("API key missing for " + provider.label + ". Open 'Providers / API keys' and save a key.");
    err.code = "MISSING_KEY";
    err.providerId = provider.id;
    err.providerLabel = provider.label;
    throw err;
  }
  const onUsage = typeof opts.onUsage === "function" ? opts.onUsage : null;
  const stream = !!opts.stream;
  const body = { model: opts.model, messages: apiMessages, stream, temperature: opts.temperature };
  // Only ask for usage chunks from providers known to accept `stream_options`.
  // A strict OpenAI-compatible gateway must not receive an undocumented field.
  if (stream && onUsage && provider.supportsStreamOptions !== false) body.stream_options = { include_usage: true };
  if (opts.max_tokens > 0) body.max_tokens = opts.max_tokens;
  else if (provider.defaultMaxTokens) body.max_tokens = provider.defaultMaxTokens;
  const headers = { "Content-Type": "application/json" };
  if (provider.auth === "bearer" && key) headers["Authorization"] = "Bearer " + key;
  else if (provider.auth === "x-api-key" && key) headers["x-api-key"] = key;
  else if (provider.auth === "api-key" && key) headers["api-key"] = key;
  if (provider.extraHeaders) Object.assign(headers, provider.extraHeaders);
  const send = () => fetch(provider.endpoint, { method: "POST", headers, body: JSON.stringify(body), signal: opts.signal });
  let res = await send();
  if (!res.ok && (res.status === 400 || res.status === 422)) {
    const firstText = await res.text();
    // A strict gateway may still reject `stream_options`; retry once without
    // it so the user gets an answer instead of a generic 400.
    if (body.stream_options && /stream_options|unknown.*(field|parameter)|unrecognized.*(field|parameter)|unsupported.*(field|parameter)/i.test(firstText)) {
      delete body.stream_options;
      res = await send();
      if (!res.ok) throw makeApiError(res.status, await res.text(), provider);
    } else {
      throw makeApiError(res.status, firstText, provider);
    }
  } else if (!res.ok) {
    throw makeApiError(res.status, await res.text(), provider);
  }
  if (!res.body) throw providerEmptyResponseError(provider, "HTTP " + res.status, res.status);
  const contentType = String(res.headers.get("content-type") || "").toLowerCase();
  if (!stream || contentType.includes("application/json")) {
    const content = await readOpenAIJsonResponse(res, provider, onUsage);
    // The UI listens to onChunk while streaming. A gateway that ignored
    // `stream: true` returns one JSON document, so deliver it through the same
    // callback instead of leaving the bubble empty.
    if (stream && typeof onChunk === "function") onChunk(content);
    return content;
  }
  await readOpenAISseResponse(res, provider, onChunk, onUsage);
  return "";
}

// ---------- Anthropic native chat ----------
function toAnthropicContent(content) {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return String(content ?? "");
  return content.map((part) => {
    if (!part) return null;
    if (part.type === "text") return { type: "text", text: part.text || "" };
    if (part.type === "image_url") {
      const url = part.image_url?.url || part.url || "";
      const match = /^data:(image\/[^;]+);base64,(.*)$/s.exec(url);
      if (match) return { type: "image", source: { type: "base64", media_type: match[1], data: match[2] } };
      return null;
    }
    return { type: "text", text: typeof part.text === "string" ? part.text : "" };
  }).filter(Boolean);
}
async function anthropicChat(provider, apiMessages, opts, onChunk) {
  const key = getApiKey(provider.id);
  if (!key) throw new Error("API key missing for " + provider.label + ".");
  const onUsage = typeof opts.onUsage === "function" ? opts.onUsage : null;
  const toUsage = (u, prevOut) => {
    u = u || {};
    const pin = Number(u.input_tokens) || (prevOut && prevOut.pin) || 0;
    const pout = Number(u.output_tokens) || (prevOut && prevOut.pout) || 0;
    const cacheRead = Number(u.cache_read_input_tokens) || (prevOut && prevOut.cacheRead) || 0;
    const cacheWrite = Number(u.cache_creation_input_tokens) || (prevOut && prevOut.cacheWrite) || 0;
    return { pin, pout, reasoning: 0, total: pin + pout, cacheRead, cacheWrite };
  };
  // separate system
  let system = "";
  const msgs = [];
  apiMessages.forEach((m) => {
    if (m.role === "system") { system += (system ? "\n" : "") + m.content; }
    else msgs.push({ role: m.role, content: toAnthropicContent(m.content) });
  });
  const body = { model: opts.model, max_tokens: opts.max_tokens > 0 ? opts.max_tokens : 4096, messages: msgs, stream: opts.stream };
  if (system) body.system = system;
  if (opts.temperature !== undefined) body.temperature = opts.temperature;
  const headers = { "Content-Type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01", "anthropic-dangerous-direct-browser-access": "true" };
  const res = await fetch(provider.endpoint, { method: "POST", headers, body: JSON.stringify(body), signal: opts.signal });
  if (!res.ok) { const t = await res.text(); throw makeApiError(res.status, t, provider); }
  if (!opts.stream) {
    const data = await res.json();
    if (onUsage && data.usage) onUsage(toUsage(data.usage));
    return (data.content || []).filter((c) => c.type === "text").map((c) => c.text).join("");
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let usageSoFar = null;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop();
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data:")) continue;
      const payload = trimmed.slice(5).trim();
      if (!payload) continue;
      try {
        const json = JSON.parse(payload);
        if (json.type === "content_block_delta" && json.delta?.text) onChunk(json.delta.text);
        if (json.type === "message_start" && json.message && json.message.usage && onUsage) {
          usageSoFar = toUsage(json.message.usage);
          onUsage({ ...usageSoFar });
        }
        if (json.type === "message_delta" && json.usage && onUsage) {
          usageSoFar = toUsage(json.usage, usageSoFar);
          onUsage({ ...usageSoFar });
        }
        if (json.type === "error") throw new Error(json.error?.message || "stream error");
      } catch (e) { if (e instanceof SyntaxError) continue; throw e; }
    }
  }
}

// ---------- Offline AI (on-device, WebLLM) ----------
// Small open models run fully on the device with WebGPU. Weights are
// downloaded once and kept in the browser's Cache Storage by WebLLM, so later
// chats need no network. No API key, no server, no analytics.
const OFFLINE_MODELS_KEY = STORAGE_PREFIX + "offlineModels";
let OFFLINE_MODELS = {};
try { OFFLINE_MODELS = JSON.parse(localStorage.getItem(OFFLINE_MODELS_KEY) || "{}") || {}; } catch (e) { OFFLINE_MODELS = {}; }
let _webllm = null;
let _offlineEngine = null;
let _offlineEngineId = "";
// The runtime is a separate local ES module (dist/webllm.js), resolved next to
// the app bundle so both root and dist deployments work. Never a CDN: after the
// model is downloaded the whole feature must work with no internet.
function offlineWebllmUrl() {
  const scripts = [...document.querySelectorAll("script[src]")];
  const app = scripts.find((s) => /app\.bundle\.js/.test(s.src));
  if (app) return new URL("webllm.js", app.src).href;
  return "./dist/webllm.js";
}

function offlineModelList() {
  return Object.keys(OFFLINE_MODELS).map((id) => ({
    id,
    label: (OFFLINE_MODELS[id] && OFFLINE_MODELS[id].label) || id,
    ctx: (OFFLINE_MODELS[id] && OFFLINE_MODELS[id].ctx) || 4096,
    vision: false,
    free: true,
  }));
}
function saveOfflineModels() {
  try { localStorage.setItem(OFFLINE_MODELS_KEY, JSON.stringify(OFFLINE_MODELS)); } catch (e) {}
}
async function loadWebLLM() {
  if (_webllm) return _webllm;
  // The native app ships no WebLLM bundle — llama.cpp is compiled in instead.
  if (isNativeApp()) throw new Error("WebLLM is not bundled in the native app");
  _webllm = await import(offlineWebllmUrl());
  return _webllm;
}
function offlineShortLabel(id) {
  return String(id).replace(/-MLC$/, "");
}
async function ensureOfflineEngine(modelId, onProgress) {
  if (_offlineEngine && _offlineEngineId === modelId) return _offlineEngine;
  const webllm = await loadWebLLM();
  if (!navigator.gpu) {
    const err = new Error("এই ব্রাউজারে WebGPU নেই। Chrome/Edge (Android 121+) বা ডেস্কটপ Chrome ব্যবহার করুন।");
    err.code = "WEBGPU_MISSING";
    throw err;
  }
  if (_offlineEngine && typeof _offlineEngine.unload === "function") {
    try { await _offlineEngine.unload(); } catch (e) {}
  }
  _offlineEngine = await webllm.CreateMLCEngine(modelId, {
    initProgressCallback: (r) => { if (onProgress) onProgress(r || {}); },
  });
  _offlineEngineId = modelId;
  return _offlineEngine;
}
async function offlineChat(apiMessages, opts, onChunk) {
  const modelId = opts.model;
  if (!modelId) {
    const err = new Error("Offline AI মডেল ডাউনলোড করা নেই। Settings → Offline AI models থেকে একটি মডেল ডাউনলোড করুন।");
    err.code = "OFFLINE_MODEL_MISSING";
    throw err;
  }
  const signal = opts.signal;
  if (signal && signal.aborted) throw new DOMException("Aborted", "AbortError");
  let interrupted = false;
  // Resolves (never rejects) so it is safe to race even if no race is pending.
  const abortPromise = new Promise((resolve) => {
    if (!signal) return;
    signal.addEventListener("abort", () => { interrupted = true; resolve({ aborted: true }); }, { once: true });
  });
  // Loading the model can take a while; Stop must free the UI immediately even
  // though the browser keeps preparing the engine in the background.
  const engineResult = await Promise.race([
    ensureOfflineEngine(modelId, (r) => {
      if (typeof r.progress === "number") setOfflineProgress(r.progress, r.text || "মডেল লোড হচ্ছে…");
    }),
    abortPromise,
  ]);
  if (engineResult && engineResult.aborted) throw new DOMException("Aborted", "AbortError");
  const engine = engineResult;
  const messages = apiMessages.map((m) => ({
    role: m.role,
    content: typeof m.content === "string" ? m.content : openAIContentText(m.content),
  }));
  if (signal && signal.aborted) throw new DOMException("Aborted", "AbortError");
  const onAbort = () => {
    interrupted = true;
    try { engine.interruptGenerate(); } catch (e) {}
  };
  if (signal) signal.addEventListener("abort", onAbort, { once: true });
  const providerRef = { id: "offline", label: "Offline AI" };
  try {
    const stream = !!opts.stream;
    // A tiny model can loop forever without a cap; keep a sane default.
    const maxOut = opts.max_tokens > 0 ? opts.max_tokens : 512;
    const completion = await engine.chat.completions.create({
      messages,
      stream,
      temperature: typeof opts.temperature === "number" ? opts.temperature : 0.7,
      max_tokens: maxOut,
    });
    if (!stream) {
      const text = (completion.choices && completion.choices[0] && completion.choices[0].message && completion.choices[0].message.content) || "";
      if (!text.trim()) throw providerEmptyResponseError(providerRef, "no content", 0);
      if (onChunk) onChunk(text);
      return text;
    }
    let acc = "";
    // Race each chunk against the abort signal: a stalled generation must not
    // keep the UI stuck in "GENERATING".
    const iterator = completion[Symbol.asyncIterator]();
    while (true) {
      const step = await Promise.race([iterator.next(), abortPromise]);
      if (step && step.aborted) throw new DOMException("Aborted", "AbortError");
      if (step.done) break;
      const chunk = step.value;
      const delta = chunk.choices && chunk.choices[0] && chunk.choices[0].delta
        ? chunk.choices[0].delta.content : "";
      if (delta) { acc += delta; if (onChunk) onChunk(delta); }
      if (interrupted) throw new DOMException("Aborted", "AbortError");
    }
    if (!acc.trim()) throw providerEmptyResponseError(providerRef, "empty stream", 0);
    return acc;
  } finally {
    if (signal) signal.removeEventListener("abort", onAbort);
    if (interrupted) { try { engine.interruptGenerate(); } catch (e) {} }
  }
}
function setOfflineProgress(ratio, text) {
  const fill = $("#offlineProgressFill");
  const label = $("#offlineProgressText");
  const pct = Math.max(0, Math.min(1, Number(ratio) || 0));
  if (fill) fill.style.width = Math.round(pct * 100) + "%";
  if (label) label.textContent = text || "";
}
function fmtBytes(n) {
  n = Number(n) || 0;
  const units = ["B", "KB", "MB", "GB"];
  let i = 0;
  while (n >= 1024 && i < units.length - 1) { n /= 1024; i++; }
  return (i ? n.toFixed(1) : String(Math.round(n))) + " " + units[i];
}
async function refreshOfflineStorageInfo() {
  const el = $("#offlineStorageInfo");
  if (!el) return;
  if (!navigator.storage || !navigator.storage.estimate) { el.textContent = ""; return; }
  try {
    const est = await navigator.storage.estimate();
    const used = est.usage || 0;
    const quota = est.quota || 0;
    const persisted = navigator.storage.persisted ? await navigator.storage.persisted() : false;
    el.textContent = "ডিভাইসে সংরক্ষিত: " + fmtBytes(used) + (quota ? " / " + fmtBytes(quota) : "") + (persisted ? " · ✓ স্থায়ী রাখা হয়েছে" : "");
  } catch (e) {}
}
let _offlineHubBusy = false;
let _offlineHubList = [];
let _offlineHubRendered = false;
let _nativeHubReady = false;
function maybeInitNativeHub() {
  const plugin = nativeLlamaPlugin();
  const block = $("#nativeOfflineBlock");
  const webgpu = $("#webgpuOfflineBlock");
  if (!plugin) {
    if (block) block.style.display = "none";
    if (webgpu) webgpu.style.display = "";
    return;
  }
  if (block) block.style.display = "";
  if (webgpu) webgpu.style.display = "none";
  if (!_nativeHubReady) {
    _nativeHubReady = true;
    renderNativeHub();
    refreshNativeModels();
    loadHfMobileCatalog().then(() => renderNativeHub());
  } else {
    renderNativeHub();
  }
}
function maybeRenderOfflineHub() {
  // The WebGPU hub is web-only: inside the APK the WebLLM bundle is not
  // shipped at all (native llama.cpp replaces it), so never even import it.
  if (!isNativeApp() && !_offlineHubRendered) renderOfflineHub();
  renderHfPcList();
  maybeInitNativeHub();
}
// PC only: the general Hugging Face GGUF list. Hidden inside the APK because
// the whole WebGPU block is hidden there and mobile uses the LlamaPal catalog.
async function renderHfPcList() {
  const box = $("#hfPcList");
  if (!box || _hfPcLoaded || isNativeApp()) return;
  _hfPcLoaded = true;
  box.innerHTML = '<div class="muted">Hugging Face তালিকা লোড হচ্ছে…</div>';
  try {
    const models = await hfApi("/models?filter=gguf&sort=downloads&direction=-1&limit=20");
    box.innerHTML = "";
    (models || []).forEach((m) => {
      if (!m || !m.id) return;
      const row = document.createElement("div");
      row.className = "conn-row";
      row.innerHTML =
        '<div class="conn-top"><span class="conn-dot ok"></span>' +
        '<span class="conn-name">' + escapeHtml(m.id) + '</span>' +
        '<span class="conn-chip">↓ ' + fmtNum(m.downloads || 0) + ' · ♥ ' + fmtNum(m.likes || 0) + '</span></div>' +
        '<div class="conn-controls"><a class="secondary-btn small" href="https://huggingface.co/' + escapeHtml(m.id) + '" target="_blank" rel="noopener">Open on Hugging Face</a></div>';
      box.appendChild(row);
    });
    if (!box.children.length) box.innerHTML = '<div class="muted">কোনো GGUF মডেল পাওয়া যায়নি।</div>';
  } catch (e) {
    box.innerHTML = '<div class="muted">Hugging Face তালিকা লোড করা যায়নি: ' + escapeHtml((e && e.message) || String(e)) + '</div>';
  }
}
async function renderOfflineHub() {
  if (isNativeApp()) return;
  const box = $("#offlineHubList");
  if (!box) return;
  refreshOfflineStorageInfo();
  box.innerHTML = '<div class="muted">মডেল তালিকা লোড হচ্ছে…</div>';
  let webllm;
  try {
    webllm = await loadWebLLM();
  } catch (e) {
    box.innerHTML = '<div class="muted">মডেল তালিকা লোড করা যায়নি — ইন্টারনেট সংযোগ আছে কিনা দেখুন।</div>';
    return;
  }
  const all = (webllm.prebuiltAppConfig && webllm.prebuiltAppConfig.model_list) || [];
  _offlineHubList = all
    .filter((m) => m.model_id && !/embed/i.test(m.model_id))
    .sort((a, b) => (a.vram_required_MB || 0) - (b.vram_required_MB || 0));
  // Small phones: show what fits comfortably, keep everything else behind a toggle.
  const showAll = !!($("#offlineHubShowAll") && $("#offlineHubShowAll").checked);
  const visible = _offlineHubList.filter((m) => showAll || (m.vram_required_MB || 0) <= 4096).slice(0, showAll ? 30 : 12);
  box.innerHTML = "";
  visible.forEach((m) => {
    const id = m.model_id;
    const downloaded = !!OFFLINE_MODELS[id];
    const row = document.createElement("div");
    row.className = "conn-row" + (downloaded ? " current" : "");
    const ram = Math.round(m.vram_required_MB || 0);
    row.innerHTML =
      '<div class="conn-top"><span class="conn-dot ' + (downloaded ? "ok" : "off") + '"></span>' +
      '<span class="conn-name">' + escapeHtml(offlineShortLabel(id)) + '</span>' +
      '<span class="conn-state ' + (downloaded ? "ok" : "off") + '">' + (downloaded ? "● Downloaded" : "● Not downloaded") + '</span>' +
      '<span class="conn-chip">RAM ≈ ' + fmtNum(ram) + ' MB</span></div>' +
      '<div class="conn-controls"><button class="secondary-btn small" data-offline-download="' + escapeHtml(id) + '">' +
      (downloaded ? "Re-download" : "Download") + '</button>' +
      (downloaded ? '<button class="secondary-btn small conn-remove" data-offline-delete="' + escapeHtml(id) + '">Delete</button>' : "") +
      '</div>';
    box.appendChild(row);
  });
  if (!visible.length) box.innerHTML = '<div class="muted">কোনো মডেল পাওয়া যায়নি।</div>';
  _offlineHubRendered = true;
  box.querySelectorAll("[data-offline-download]").forEach((btn) => {
    btn.addEventListener("click", () => downloadOfflineModel(btn.dataset.offlineDownload));
  });
  box.querySelectorAll("[data-offline-delete]").forEach((btn) => {
    btn.addEventListener("click", () => deleteOfflineModel(btn.dataset.offlineDelete));
  });
}
async function downloadOfflineModel(modelId) {
  if (_offlineHubBusy) return;
  if (!navigator.gpu) {
    alert("এই ব্রাউজারে WebGPU নেই।\n\nChrome/Edge (Android 121+) বা ডেস্কটপ Chrome ব্যবহার করুন। মডেল শুধু WebGPU-সাপোর্টেড ডিভাইসে চলে।");
    return;
  }
  const meta = _offlineHubList.find((m) => m.model_id === modelId);
  _offlineHubBusy = true;
  // Ask the browser to keep the model permanently instead of evicting it when
  // storage gets tight. The request can be silently denied, so nothing depends
  // on it succeeding.
  if (navigator.storage && navigator.storage.persist) {
    try { await navigator.storage.persist(); } catch (e) {}
  }
  setOfflineProgress(0, "মডেল ডাউনলোড হচ্ছে… প্রথমবার কয়েকশো MB হতে পারে, Wi-Fi ব্যবহার করুন।");
  try {
    await ensureOfflineEngine(modelId, (r) => {
      setOfflineProgress(r.progress || 0, r.text || "ডাউনলোড হচ্ছে…");
    });
    OFFLINE_MODELS[modelId] = {
      label: offlineShortLabel(modelId),
      ctx: 4096,
      vramMB: (meta && Math.round(meta.vram_required_MB || 0)) || 0,
      downloadedAt: Date.now(),
    };
    saveOfflineModels();
    populateProviders();
    populateModels();
    setOfflineProgress(1, "✓ ডাউনলোড সম্পন্ন — এখন Provider list থেকে \"Offline AI (on-device)\" বেছে নিন।");
  } catch (e) {
    setOfflineProgress(0, "ডাউনলোড ব্যর্থ: " + ((e && e.message) || e));
  } finally {
    _offlineHubBusy = false;
    refreshOfflineStorageInfo();
    renderOfflineHub();
  }
}
async function deleteOfflineModel(modelId) {
  if (!confirm("এই মডেলটি ডিভাইস থেকে মুছে ফেলবেন? আবার ডাউনলোড না করা পর্যন্ত offline চ্যাট কাজ করবে না।")) return;
  try {
    if (_offlineEngineId === modelId) {
      if (_offlineEngine && typeof _offlineEngine.unload === "function") { try { await _offlineEngine.unload(); } catch (e) {} }
      _offlineEngine = null;
      _offlineEngineId = "";
    }
    const webllm = await loadWebLLM();
    if (webllm.deleteModelAllInfoInCache) await webllm.deleteModelAllInfoInCache(modelId);
    delete OFFLINE_MODELS[modelId];
    saveOfflineModels();
    populateProviders();
    populateModels();
    setOfflineProgress(0, "✓ মডেল মুছে ফেলা হয়েছে।");
  } catch (e) {
    setOfflineProgress(0, "মুছে ফেলা যায়নি: " + ((e && e.message) || e));
  }
  refreshOfflineStorageInfo();
  renderOfflineHub();
}

// ---------- Native on-device AI (Android APK, llama.cpp) ----------
// The APK contains llama.cpp compiled for the phone, so a GGUF model runs
// natively: no WebGPU, no browser cache, no server. Works on any arm64 phone
// and keeps working forever after the one-time model download.
//
// Only available inside the Android app. The browser keeps using WebLLM.
const NATIVE_MODELS_KEY = STORAGE_PREFIX + "nativeModels";
const NATIVE_CATALOG = [
  // Qwen2.5 0.5B first: it is the smallest built-in that writes proper
  // Bengali script. English-centric 350M models mostly transliterate or
  // produce dictionary-style answers in Bengali.
  {
    file: "qwen2.5-0.5b-instruct-q4_k_m.gguf",
    label: "Qwen2.5 0.5B (বাংলার জন্য সেরা)",
    bytes: 491400032,
    ramMb: 1200,
    ctx: 4096,
    minRamMb: 3500,
    url: "https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/main/qwen2.5-0.5b-instruct-q4_k_m.gguf?download=true",
  },
  {
    file: "SmolLM2-360M-Instruct-Q4_K_M.gguf",
    label: "SmolLM2 360M (দ্রুততম)",
    bytes: 270590880,
    ramMb: 900,
    ctx: 2048,
    minRamMb: 3000,
    url: "https://huggingface.co/bartowski/SmolLM2-360M-Instruct-GGUF/resolve/main/SmolLM2-360M-Instruct-Q4_K_M.gguf?download=true",
  },
  {
    file: "Llama-3.2-1B-Instruct-Q4_K_M.gguf",
    label: "Llama 3.2 1B (স্মার্ট, বেশি RAM)",
    bytes: 807694464,
    ramMb: 2200,
    ctx: 4096,
    minRamMb: 5000,
    url: "https://huggingface.co/bartowski/Llama-3.2-1B-Instruct-GGUF/resolve/main/Llama-3.2-1B-Instruct-Q4_K_M.gguf?download=true",
  },
];
let NATIVE_MODELS = {}; // file name -> { bytes, modified }
let NATIVE_PARTIALS = {}; // file name -> bytes downloaded so far (.part on disk)
let NATIVE_INFO = null;
let NATIVE_LOAD_ERRORS = {}; // file name -> last error message
let _nativeLoadedModel = "";
let _nativeLoadedModels = new Set(); // every model resident in RAM (active + inactive)
let _nativeHubBusy = false;
let _nativeDownloadName = "";

// ---------- Hugging Face model catalog ----------
// The model list is fetched live instead of being hard-coded:
//   • mobile (this APK) → only the LlamaPal organisation
//   • PC / browser      → the general Hugging Face GGUF list
// Results are cached for 6 hours, and the three curated models above stay as
// an offline fallback when Hugging Face cannot be reached.
const HF_API_BASE = "https://huggingface.co/api";
const HF_MOBILE_AUTHOR = "LlamaPal";
const HF_CACHE_KEY = STORAGE_PREFIX + "hfCatalogV2";
const HF_CACHE_TTL = 6 * 60 * 60 * 1000;
const HF_MOBILE_LIMIT = 60;
let NATIVE_HF_CATALOG = [];
let _hfCatalogLoading = false;
let _hfPcLoaded = false;

async function hfApi(path) {
  const res = await fetch(HF_API_BASE + path, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error("Hugging Face HTTP " + res.status);
  return res.json();
}
function hfQuantLabel(file) {
  const m = String(file).match(/([QFI][0-9A-Za-z_]+?)(?:\.gguf)?$/i);
  return m ? m[1] : "";
}
function hfReadCache() {
  try {
    const raw = JSON.parse(localStorage.getItem(HF_CACHE_KEY) || "null");
    if (!raw || !Array.isArray(raw.models) || !raw.at) return null;
    if (Date.now() - raw.at > HF_CACHE_TTL) return null;
    return raw;
  } catch (e) { return null; }
}
async function loadHfMobileCatalog(force) {
  if (_hfCatalogLoading) return;
  if (!force) {
    const cached = hfReadCache();
    if (cached) { NATIVE_HF_CATALOG = cached.models; return; }
  }
  _hfCatalogLoading = true;
  try {
    const models = await hfApi(`/models?author=${HF_MOBILE_AUTHOR}&filter=gguf&sort=downloads&direction=-1&limit=${HF_MOBILE_LIMIT}`);
    // Chat models only: the hub also lists image/upscaler GGUFs, which the
    // llama.cpp chat engine cannot run.
    const list = (models || []).filter((m) => m && m.id && (!m.pipeline_tag || m.pipeline_tag === "text-generation" || m.pipeline_tag === "image-text-to-text"));
    const entries = [];
    // A few models at a time: one tree request per repo gives file names+sizes.
    for (let i = 0; i < list.length; i += 4) {
      const batch = list.slice(i, i + 4);
      const trees = await Promise.allSettled(batch.map((m) => hfApi(`/models/${m.id}/tree/main`)));
      trees.forEach((res, idx) => {
        if (res.status !== "fulfilled") return;
        const repo = batch[idx].id;
        // Vision projector that belongs to this repo (if any): attached to
        // every chat GGUF entry below so the hub can offer Photos support
        // and download the projector alongside the model.
        const projFile = ((res.value || []).map((f) => f.path || "").find((n) => /mmproj[^/]*\.gguf$/i.test(n)) || "");
        (res.value || []).forEach((f) => {
          const name = f.path || "";
          if (!/\.gguf$/i.test(name)) return;
          if (/mmproj/i.test(name)) return; // vision projector, not a chat model
          if (/-\d{5}-of-\d{5}\.gguf$/i.test(name)) return; // split shards need all parts
          const bytes = Number(f.size) || 0;
          if (!bytes) return;
          const repoShort = repo.split("/").pop().replace(/-GGUF$/i, "");
          const quant = hfQuantLabel(name) || name.replace(/\.gguf$/i, "");
          const mb = bytes / 1048576;
          entries.push({
            file: name,
            repo,
            label: repo.split("/")[0] + "/" + repoShort + " · " + quant,
            quant,
            mmproj: projFile,
            bytes,
            ramMb: Math.round(mb * 1.1) + 256,
            minRamMb: Math.round(mb * 1.1) + 1400,
            ctx: 2048,
            url: "https://huggingface.co/" + repo + "/resolve/main/" + encodeURIComponent(name) + "?download=true",
          });
        });
      });
    }
    entries.sort((a, b) => a.bytes - b.bytes);
    NATIVE_HF_CATALOG = entries;
    try { localStorage.setItem(HF_CACHE_KEY, JSON.stringify({ at: Date.now(), models: entries })); } catch (e) {}
  } catch (e) {
    console.warn("Hugging Face catalog failed", e);
  } finally {
    _hfCatalogLoading = false;
  }
}
function nativeCatalogAll() {
  // Merge the live LlamaPal catalogue with the curated built-in models instead
  // of replacing it. Previously a successful HF fetch hid Qwen2.5 0.5B and
  // Llama 3.2 1B entirely, so users had no working "full" offline model to
  // install — only tiny experimental ones.
  const out = [];
  const seen = new Set();
  [...NATIVE_CATALOG, ...NATIVE_HF_CATALOG].forEach((m) => {
    if (!m || !m.file || seen.has(m.file)) return;
    seen.add(m.file);
    out.push(m);
  });
  return out;
}
async function refreshNativeHub() {
  await refreshNativeModels();
  await loadHfMobileCatalog(true);
  renderNativeHub();
}

function nativeLlamaPlugin() {
  const cap = typeof window !== "undefined" ? window.Capacitor : null;
  if (!cap || typeof cap.isNativePlatform !== "function" || !cap.isNativePlatform()) return null;
  const plugin = cap.Plugins && cap.Plugins.LlamaNative;
  return plugin && typeof plugin.generate === "function" ? plugin : null;
}
// Offline models cannot see images, but on-device OCR can read the words in
// a photo (receipts, screenshots, documents) and hand them to the model as
// text — the same "words in photos" tier as competitor hubs.
function nativeOcrAvailable() {
  const plugin = nativeLlamaPlugin();
  return !!(plugin && typeof plugin.recognizeText === "function");
}
function nativeProviderAllowsImages(provider) {
  if (!provider || provider.id !== "native") return false;
  const plugin = nativeLlamaPlugin();
  return !!(plugin && (typeof plugin.recognizeText === "function" || typeof plugin.generateVision === "function"));
}
function nativeCatalogFor(file) {
  return NATIVE_HF_CATALOG.find((m) => m.file === file) || NATIVE_CATALOG.find((m) => m.file === file) || null;
}
function nativeModelLabel(file) {
  const meta = nativeCatalogFor(file);
  if (meta) return meta.label;
  return String(file).replace(/\.gguf$/i, "");
}
function nativeCtxFor(file) {
  const meta = nativeCatalogFor(file);
  const base = (meta && meta.ctx) || 2048;
  return Math.min(base, nativeDeviceProfile().ctxCap);
}
// Device tiers for the native engine. A 4 GB phone with a weak SoC gets a
// different budget than a 12 GB flagship: shorter context, smaller batch,
// fewer threads, single-resident eviction — small models stay usable
// instead of OOM-killing the app or crawling through thermal throttling.
function nativeDeviceProfile() {
  const total = Number(NATIVE_INFO && NATIVE_INFO.totalRamMb) || 0;
  if (total > 0 && total <= 4096) return { tier: "tiny", ctxCap: 1024, batch: 128, threads: 2, label: "4 GB মোড" };
  if (total > 0 && total <= 6144) return { tier: "compact", ctxCap: 2048, batch: 256, threads: 4, label: "6 GB মোড" };
  return { tier: "full", ctxCap: 8192, batch: 512, threads: 8, label: "" };
}
// Per-device model visibility: a 4 GB phone only ever sees models that
// fit; everything else is locked out of the download list entirely.
function nativeModelFits(meta) {
  if (!meta) return true;
  const ram = Number(NATIVE_INFO && NATIVE_INFO.totalRamMb) || 0;
  if (!ram || !meta.minRamMb) return true;
  return meta.minRamMb <= ram * 0.9;
}
function nativeLoadOpts(file) {
  const p = nativeDeviceProfile();
  return { name: file, nCtx: nativeCtxFor(file), nThreads: p.threads, nBatch: p.batch };
}
function nativeFamilyFor(file) {
  // Only the prompt format matters here; the stop tokens are detected by the
  // model's own end-of-generation token as well.
  const f = String(file || "").toLowerCase();
  if (/llama-?3|llama3/.test(f)) return "llama3";
  if (/gemma/.test(f)) return "gemma";
  if (/phi-?3|phi3|phi-?4/.test(f)) return "phi3";
  if (/qwen|lfm|smol|chatml|yi-|internlm|deepseek|hermes|nous/.test(f)) return "chatml";
  // Base/completion models (TinyStories and friends) have no chat template.
  // Wrapping them in ChatML produced pure noise, so use a plain transcript.
  return "plain";
}
function nativeModelList() {
  return Object.keys(NATIVE_MODELS).map((file) => ({
    id: file,
    label: nativeModelLabel(file),
    ctx: nativeCtxFor(file),
    vision: false,
    free: true,
  }));
}
function nativeProgress(ratio, text) {
  const fill = $("#nativeProgressFill");
  const label = $("#nativeProgressText");
  const pct = Math.max(0, Math.min(1, Number(ratio) || 0));
  if (fill) fill.style.width = Math.round(pct * 100) + "%";
  if (label) label.textContent = text || "";
}
// While a model downloads, its card shows the progress line — the global
// bar under the hub would duplicate it with a different gradient/width
// ("download line 2 time css not match"). Hide the global one meanwhile.
function setNativeGlobalProgressVisible(visible) {
  const fill = $("#nativeProgressFill");
  const bar = fill && fill.parentElement;
  const label = $("#nativeProgressText");
  if (bar) bar.style.display = visible ? "" : "none";
  if (label) label.style.display = visible ? "" : "none";
}
function syncNativeLoaded(info, models) {
  const fromInfo = info && Array.isArray(info.loadedModels) ? info.loadedModels.filter(Boolean) : null;
  const fromList = Array.isArray(models) ? models.filter((m) => m && m.loaded && m.name).map((m) => m.name) : null;
  const list = fromInfo && fromInfo.length ? fromInfo : fromList;
  if (list) _nativeLoadedModels = new Set(list);
  let explicit = false;
  if (info && typeof info.loadedModel === "string") { _nativeLoadedModel = info.loadedModel; explicit = true; }
  if (_nativeLoadedModel) _nativeLoadedModels.add(_nativeLoadedModel);
  else if (!explicit && _nativeLoadedModels.size) _nativeLoadedModel = [..._nativeLoadedModels][0];
}
function nativeRamFor(file) {
  const meta = nativeCatalogFor(file);
  if (meta && Number(meta.ramMb) > 0) return Number(meta.ramMb);
  const d = NATIVE_MODELS[file];
  return d ? Math.round(((Number(d.bytes) || 0) / 1048576) * 1.1) + 256 : 0;
}
// Loading a second model keeps the first resident — but two big models can
// exceed free RAM and get the app killed. Warn honestly past ~85% of free
// RAM; smaller combos (the common case) load silently side by side.
function confirmMultiLoad(file) {
  if (_nativeLoadedModels.has(file)) return true;
  const avail = Number(NATIVE_INFO && NATIVE_INFO.availMemMb) || 0;
  if (!avail || !_nativeLoadedModels.size) return true;
  let used = 0;
  _nativeLoadedModels.forEach((f) => { used += nativeRamFor(f); });
  const total = used + nativeRamFor(file);
  if (total <= avail * 0.85) return true;
  return confirm("আরেকটি মডেল RAM-এ যোগ করলে মোট প্রায় " + fmtNum(total) + " MB লাগবে, এখন ফ্রি আছে প্রায় " + fmtNum(avail) + " MB।\n\nএতে ফোন স্লো হতে পারে বা অ্যাপ বন্ধ হয়ে যেতে পারে।\n\nতবুও দুটো মডেল একসাথে লোড করব?");
}
// Warm the saved offline model in the background shortly after boot, so
// the first question feels instant instead of paying a cold 4-5 GB load
// (and page-in) mid-chat. Only the model the user last actually used.
function preloadSavedNativeModel() {
  try {
    if (!nativeLlamaPlugin() || _nativeLoadedModel) return;
    if (!state || state.provider !== "native") return;
    const saved = state.model || "";
    if (!saved || !NATIVE_MODELS[saved]) return;
    ensureNativeLoaded(saved).catch(() => {});
  } catch (e) {}
}
async function refreshNativeModels() {
  const plugin = nativeLlamaPlugin();
  if (!plugin) return;
  try {
    const info = await plugin.info();
    NATIVE_INFO = info || null;
    const res = await plugin.listModels();
    const models = (res && res.models) || [];
    const next = {};
    models.forEach((m) => { if (m && m.name) next[m.name] = { bytes: m.bytes || 0, modified: m.modified || 0 }; });
    NATIVE_MODELS = next;
    syncNativeLoaded(info, models);
    try { localStorage.setItem(NATIVE_MODELS_KEY, JSON.stringify(NATIVE_MODELS)); } catch (e) {}
    // Paused/interrupted model downloads (.part files) survive restarts:
    // pick them up so their cards offer Resume instead of a fresh Download.
    try {
      if (typeof plugin.listPartials === "function") {
        const pres = await plugin.listPartials();
        const pmap = {};
        ((pres && pres.partials) || []).forEach((p) => { if (p && p.name) pmap[p.name] = Number(p.received) || 0; });
        NATIVE_PARTIALS = pmap;
      }
    } catch (e) {}
    populateProviders();
    populateModels();
    renderNativeHub();
  } catch (e) {
    console.warn("Native model scan failed", e);
  }
}
function nativeFileLabel(file) {
  // "LlamaPal/LFM2.5-350M-QAD-Q4_0-GGUF" → "LFM2.5-350M-QAD-Q4_0"
  const meta = nativeCatalogFor(file);
  if (meta && meta.repo) return meta.repo.split("/").pop().replace(/-GGUF$/i, "");
  return String(file).replace(/\.gguf$/i, "");
}
function nativeModelOrg(file) {
  const meta = nativeCatalogFor(file);
  if (meta && meta.repo) return meta.repo.split("/")[0];
  return "Local";
}
function nativeStorageTotals() {
  let used = 0;
  Object.keys(NATIVE_MODELS).forEach((f) => { used += Number(NATIVE_MODELS[f] && NATIVE_MODELS[f].bytes) || 0; });
  const free = Number(NATIVE_INFO && NATIVE_INFO.freeBytes) || 0;
  return { used, free };
}
function nativeSizeChip(bytes) {
  const mb = bytes / 1048576;
  if (mb < 600) return "Fast";
  if (mb < 2200) return "Medium";
  return "Large";
}
function updateNativeStorage() {
  const fill = $("#nativeStorageFill");
  const text = $("#nativeStorageText");
  const { used, free } = nativeStorageTotals();
  if (!text) return;
  const total = used + free;
  if (fill) fill.style.width = total > 0 ? Math.max(2, Math.round((used / total) * 100)) + "%" : "2%";
  text.textContent = fmtBytes(used) + " used by models · " + (free ? fmtBytes(free) + " free" : "free space unknown");
}
function renderNativeHub() {
  const box = $("#nativeHubList");
  if (!box) return;
  const plugin = nativeLlamaPlugin();
  if (!plugin) return;
  const info = NATIVE_INFO || {};
  const profile = nativeDeviceProfile();
  const status = $("#nativeHubStatus");
  if (status) {
    const ram = Number(info.totalRamMb) || 0;
    const cores = Number(info.cores) || 0;
    const hf = NATIVE_HF_CATALOG.length ? NATIVE_HF_CATALOG.length + " HF models" : (_hfCatalogLoading ? "loading HF models…" : "HF list unavailable");
    status.textContent = "Engine ready · " + (info.abi || "arm64") + (ram ? " · RAM " + Math.round(ram / 1024) + " GB" : "") + (cores ? " · " + cores + " cores" : "") + (Number(info.availMemMb) ? " · free " + (Math.round(info.availMemMb / 102.4) / 10) + " GB" : "") + " · " + hf +
      (info.loadedModel ? " · loaded: " + nativeFileLabel(info.loadedModel) : "") +
      (Array.isArray(info.loadedModels) && info.loadedModels.length > 1 ? " (+" + (info.loadedModels.length - 1) + " in RAM)" : "") +
      (profile.label ? " · " + profile.label : "");
  }
  updateNativeStorage();
  const query = String(($("#nativeSearch") && $("#nativeSearch").value) || "").trim().toLowerCase();
  const all = nativeCatalogAll().slice();
  const matches = (m) => !query
    || String(m.file).toLowerCase().includes(query)
    || String(m.label).toLowerCase().includes(query)
    || String(m.repo || "").toLowerCase().includes(query);
  // Device RAM must be read BEFORE fitOf below: a `const` referenced by an
  // earlier-called closure throws ReferenceError (temporal dead zone), which
  // is what made Settings un-openable inside the Android app.
  const ram = Number(info.totalRamMb) || Number(info.availMemMb) || 0;
  // Device-fit sections: on a small-RAM phone only models that truly fit
  // are offered for download; everything else lands in a locked section
  // (already-downloaded files stay usable/delete-able). Advisory before,
  // hard filter now — a 4 GB phone should never even see a 7B download.
  const fitOf = (m) => {
    if (!ram) return "fit";
    if (!m.minRamMb) return "fit";
    return m.minRamMb <= ram * 0.9 ? "fit" : "big";
  };
  const downloadedAll = all.filter((m) => NATIVE_MODELS[m.file] && matches(m));
  const downloaded = downloadedAll;
  const availAll = all.filter((m) => !NATIVE_MODELS[m.file] && matches(m));
  const available = availAll.filter((m) => fitOf(m) === "fit").slice(0, 30);
  const tooBigList = availAll.filter((m) => fitOf(m) === "big").slice(0, 30);
  const extras = Object.keys(NATIVE_MODELS).filter((f) => !nativeCatalogFor(f) && (!query || f.toLowerCase().includes(query)));
  box.innerHTML = "";
  const section = (title) => {
    const el = document.createElement("div");
    el.className = "model-section-title";
    el.textContent = title;
    box.appendChild(el);
  };
  const card = (meta) => {
    const file = meta.file;
    const downloaded = !!NATIVE_MODELS[file];
    const loaded = _nativeLoadedModel === file;
    const resident = loaded || _nativeLoadedModels.has(file);
    const downloading = _nativeDownloadName === file;
    const partial = !downloaded ? (Number(NATIVE_PARTIALS[file]) || 0) : 0;
    const paused = !downloading && partial > 0;
    // Compatibility is advisory: judge against TOTAL RAM, never the currently
    // free RAM. Using availMemMb made every model look "too big" on a busy
    // phone (and on the emulator), disabling Download and blocking offline AI.
    const tooBig = ram && meta.minRamMb > ram;
    const row = document.createElement("div");
    row.className = "model-card" + (loaded ? " current" : "") + (downloading ? " downloading" : "") + (paused ? " paused" : "");
    row.dataset.model = file;
    const chips = [
      '<span class="model-chip ok">Chat</span>',
      meta.quant ? '<span class="model-chip">' + escapeHtml(meta.quant) + '</span>' : "",
      '<span class="model-chip">' + nativeSizeChip(meta.bytes) + '</span>',
      downloaded ? '<span class="model-chip hot">Downloaded</span>' : "",
      meta.mmproj && NATIVE_MODELS[meta.mmproj] ? '<span class="model-chip ok">Photos</span>' : "",
      resident && !loaded ? '<span class="model-chip ok">In RAM</span>' : "",
      paused ? '<span class="model-chip hot">Paused · ' + escapeHtml(fmtBytes(partial)) + '</span>' : "",
      tooBig ? '<span class="model-chip hot">RAM কম হতে পারে</span>' : "",
    ].filter(Boolean).join("");
    const actions = downloading
      ? '<button class="model-btn" data-native-pause="' + escapeHtml(file) + '">Pause</button>' +
        '<button class="model-btn cancel" data-native-cancel="' + escapeHtml(file) + '">Cancel</button>'
      : (paused
        ? '<button class="model-btn primary" data-native-download="' + escapeHtml(file) + '">Resume</button>' +
          '<button class="model-btn cancel" data-native-discard="' + escapeHtml(file) + '">Discard</button>'
        : '<button class="model-btn ' + (downloaded ? "" : "primary") + '" data-native-download="' + escapeHtml(file) + '">' + (downloaded ? "Re-download" : "Download") + '</button>' +
          (downloaded ? '<button class="model-btn primary" data-native-use="' + escapeHtml(file) + '">' + (loaded ? "Loaded ✓" : "Use") + '</button>' : "") +
          (resident && !loaded ? '<button class="model-btn" data-native-unload="' + escapeHtml(file) + '">Unload</button>' : "") +
          (downloaded ? '<button class="model-btn cancel" data-native-delete="' + escapeHtml(file) + '">Delete</button>' : ""));
    row.innerHTML =
      '<div class="model-card-top">' +
        '<div class="model-avatar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/><rect x="10" y="10" width="4" height="4"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/></svg></div>' +
        '<div class="model-card-body">' +
          '<div class="model-card-name">' + escapeHtml(nativeFileLabel(file)) + '</div>' +
          '<div class="model-card-org">' + escapeHtml(nativeModelOrg(file)) + '</div>' +
          '<div class="model-card-meta">' + fmtBytes(meta.bytes) + ' · RAM ≈ ' + fmtNum(meta.ramMb) + ' MB</div>' +
          '<div class="model-chips">' + chips + '</div>' +
          (NATIVE_LOAD_ERRORS[file] ? '<div class="model-error">⚠ ' + escapeHtml(String(NATIVE_LOAD_ERRORS[file]).slice(0, 160)) + '</div>' : "") +
        '</div>' +
        '<div class="model-card-actions">' + actions + '</div>' +
      '</div>' +
      '<div class="model-progress">' +
        '<div class="model-progress-bar"><span></span></div>' +
        '<div class="model-progress-row"><span class="model-progress-text">ডাউনলোড শুরু হচ্ছে…</span><span class="model-progress-pct"></span></div>' +
      '</div>';
    box.appendChild(row);
    if (paused) {
      const ratio = meta.bytes ? Math.min(1, partial / meta.bytes) : 0;
      const barEl = row.querySelector(".model-progress-bar > span");
      const pctEl = row.querySelector(".model-progress-pct");
      const labelEl = row.querySelector(".model-progress-text");
      if (barEl) barEl.style.width = Math.round(ratio * 100) + "%";
      if (pctEl) pctEl.textContent = Math.round(ratio * 100) + "%";
      if (labelEl) labelEl.textContent = "Paused — " + fmtBytes(partial) + " / " + fmtBytes(meta.bytes);
    }
  };
  if (downloaded.length) section("Downloaded");
  downloaded.forEach(card);
  if (extras.length) {
    if (!downloaded.length) section("Downloaded");
    extras.forEach((file) => card({ file, bytes: NATIVE_MODELS[file].bytes || 0, ramMb: Math.round((NATIVE_MODELS[file].bytes || 0) / 1048576), minRamMb: 0, quant: "", repo: "" }));
  }
  section(query ? "Search results" : ("Available — এই ডিভাইসের জন্য" + (profile.label ? " · " + profile.label : "")));
  if (!available.length) {
    const empty = document.createElement("div");
    empty.className = "muted";
    empty.textContent = query ? "কোনো মডেল পাওয়া যায়নি।" : "সব মডেল ডাউনলোড করা আছে।";
    box.appendChild(empty);
  }
  available.forEach(card);
  if (tooBigList.length) {
    section("এই ডিভাইসে চলবে না — RAM কম");
    tooBigList.forEach((meta) => {
      // Locked card: same look, but no Download — only info/Delete if present.
      const row = document.createElement("div");
      row.className = "model-card";
      row.dataset.model = meta.file;
      row.innerHTML =
        '<div class="model-card-top">' +
          '<div class="model-avatar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg></div>' +
          '<div class="model-card-body">' +
            '<div class="model-card-name">' + escapeHtml(nativeFileLabel(meta.file)) + '</div>' +
            '<div class="model-card-org">' + escapeHtml(nativeModelOrg(meta.file)) + '</div>' +
            '<div class="model-card-meta">' + fmtBytes(meta.bytes) + ' · RAM ≈ ' + fmtNum(meta.ramMb) + ' MB দরকার</div>' +
            '<div class="model-chips"><span class="model-chip hot">এই ফোনে চলবে না</span></div>' +
          '</div>' +
          '<div class="model-card-actions"><button class="model-btn" disabled title="এই ডিভাইসের RAM-এ মডেলটি লোড করা যাবে না">🔒 উপলব্ধ নয়</button></div>' +
        '</div>';
      box.appendChild(row);
    });
  }
  box.querySelectorAll("[data-native-download]").forEach((btn) => {
    btn.addEventListener("click", () => downloadNativeModel(btn.dataset.nativeDownload));
  });
  box.querySelectorAll("[data-native-cancel]").forEach((btn) => {
    btn.addEventListener("click", () => cancelNativeDownload(btn.dataset.nativeCancel));
  });
  box.querySelectorAll("[data-native-pause]").forEach((btn) => {
    btn.addEventListener("click", () => pauseNativeDownload(btn.dataset.nativePause));
  });
  box.querySelectorAll("[data-native-discard]").forEach((btn) => {
    btn.addEventListener("click", () => discardNativePartial(btn.dataset.nativeDiscard));
  });
  box.querySelectorAll("[data-native-use]").forEach((btn) => {
    btn.addEventListener("click", () => useNativeModel(btn.dataset.nativeUse));
  });
  box.querySelectorAll("[data-native-unload]").forEach((btn) => {
    btn.addEventListener("click", () => unloadNativeModel(btn.dataset.nativeUnload));
  });
  box.querySelectorAll("[data-native-delete]").forEach((btn) => {
    btn.addEventListener("click", () => deleteNativeModel(btn.dataset.nativeDelete));
  });
}
// SHA-256 (Hugging Face LFS oid) for a catalog model file, resolved lazily
// at download time so a corrupted/truncated multi-GB download is rejected
// instead of poisoning the hub. Empty = unknown, verify is skipped.
async function nativeModelSha256(file, repoHint) {
  const meta = nativeCatalogFor(file);
  const repo = (meta && meta.repo) || repoHint || "";
  if (!repo) return "";
  try {
    const repoPath = String(repo).split("/").map(encodeURIComponent).join("/");
    const res = await fetch("https://huggingface.co/api/models/" + repoPath + "/tree/main?recursive=true", { headers: { Accept: "application/json" } });
    if (!res.ok) return "";
    const items = await res.json();
    const hit = (Array.isArray(items) ? items : []).find((it) => it && it.path === file);
    return hit && hit.oid ? String(hit.oid) : "";
  } catch (e) {
    return "";
  }
}
async function downloadNativeModel(file) {
  const plugin = nativeLlamaPlugin();
  const meta = nativeCatalogFor(file);
  if (!plugin || !meta) return;
  if (_nativeHubBusy) { alert("একটি ডাউনলোড চলছে — শেষ হওয়া পর্যন্ত অপেক্ষা করুন।"); return; }
  _nativeHubBusy = true;
  _nativeDownloadName = file;
  let lastReceived = Number(NATIVE_PARTIALS[file]) || 0;
  delete NATIVE_PARTIALS[file];
  renderNativeHub();
  // One progress line at a time: the card owns it during a download.
  setNativeGlobalProgressVisible(false);
  let finalRatio = 0;
  let finalText = "";
  let listener = null;
  const cardFor = () => document.querySelector('[data-model="' + (window.CSS && CSS.escape ? CSS.escape(file) : file) + '"]');
  try {
    listener = await plugin.addListener("downloadProgress", (ev) => {
      if (!ev || ev.name !== file) return;
      const received = Number(ev.received) || 0;
      const total = Number(ev.total) || meta.bytes;
      lastReceived = received;
      const ratio = total ? Math.min(1, received / total) : 0;
      const text = ev.text || (fmtBytes(received) + " / " + fmtBytes(total));
      const card = cardFor();
      if (card) {
        const bar = card.querySelector(".model-progress-bar > span");
        const pct = card.querySelector(".model-progress-pct");
        const label = card.querySelector(".model-progress-text");
        if (bar) bar.style.width = Math.round(ratio * 100) + "%";
        if (pct) pct.textContent = Math.round(ratio * 100) + "%";
        if (label) label.textContent = text;
      }
    });
    const expectedSha = await nativeModelSha256(file);
    const res = await plugin.downloadModel({ url: meta.url, name: file, sha256: expectedSha });
    if (res && res.paused) {
      // Paused by the user: .part stays on disk; the card now offers Resume
      // from exactly this byte. Global bar stays hidden (card shows it all).
      const received = Number(res.received) || lastReceived;
      NATIVE_PARTIALS[file] = received;
      finalRatio = meta.bytes ? received / meta.bytes : 0;
      finalText = "⏸ ডাউনলোড pause হয়েছে — Resume চাপলে এখান থেকেই শুরু হবে।";
    } else {
      finalRatio = 1;
      finalText = "✓ ডাউনলোড সম্পন্ন — এখন \"Use\" চাপুন বা Chat-এ Offline AI বেছে নিন।";
      if (meta.mmproj && !NATIVE_MODELS[meta.mmproj]) {
        // Vision projector add-on: fetched alongside the chat model so
        // Photos work offline later. Failure leaves text-only use intact.
        try {
          nativeProgress(0, "ভিশন প্রজেক্টর ডাউনলোড হচ্ছে…");
          const mmSha = await nativeModelSha256(meta.mmproj, meta.repo);
          await plugin.downloadModel({ url: "https://huggingface.co/" + meta.repo + "/resolve/main/" + encodeURIComponent(meta.mmproj) + "?download=true", name: meta.mmproj, sha256: mmSha });
        } catch (e) {}
      }
      await refreshNativeModels();
    }
  } catch (e) {
    const msg = String((e && e.message) || e);
    // Cancel/failure keep the partial file: the card turns into Resume.
    if (lastReceived > 0) NATIVE_PARTIALS[file] = lastReceived;
    finalRatio = meta.bytes ? lastReceived / meta.bytes : 0;
    finalText = /cancelled/i.test(msg)
      ? "ডাউনলোড বন্ধ হয়েছে — আগের অংশ রেখে দেওয়া হয়েছে, Resume চাপলে সেখান থেকেই শুরু হবে।"
      : "ডাউনলোড ব্যর্থ: " + msg + " — আবার চাপলে যেখানে থেমেছিল সেখান থেকে শুরু হবে।";
  } finally {
    if (listener && listener.remove) { try { await listener.remove(); } catch (e) {} }
    _nativeHubBusy = false;
    _nativeDownloadName = "";
    if (!(Number(NATIVE_PARTIALS[file]) > 0)) {
      setNativeGlobalProgressVisible(true);
      nativeProgress(finalRatio, finalText);
    }
    renderNativeHub();
  }
}
async function pauseNativeDownload(file) {
  const plugin = nativeLlamaPlugin();
  if (!plugin || typeof plugin.pauseDownload !== "function") return;
  try { await plugin.pauseDownload({ name: file }); } catch (e) {}
}
async function discardNativePartial(file) {
  const plugin = nativeLlamaPlugin();
  if (!plugin) return;
  if (!confirm("Partial ডাউনলোডটি মুছে ফেলবেন? আবার শুরু থেকে ডাউনলোড হবে।")) return;
  try { if (typeof plugin.discardPartial === "function") await plugin.discardPartial({ name: file }); } catch (e) {}
  delete NATIVE_PARTIALS[file];
  setNativeGlobalProgressVisible(true);
  nativeProgress(0, "Partial ডাউনলোড মুছে ফেলা হয়েছে।");
  renderNativeHub();
}
async function cancelNativeDownload(file) {
  const plugin = nativeLlamaPlugin();
  if (!plugin) return;
  try { await plugin.cancelDownload({ name: file }); } catch (e) {}
  nativeProgress(0, "ডাউনলোড বাতিল হচ্ছে…");
}
// Pick a .gguf file from the phone (Downloads, SD card, USB…) and copy it into
// the app's private model folder. Useful for models the built-in catalog lacks.
async function importNativeModel() {
  const plugin = nativeLlamaPlugin();
  if (!plugin || typeof plugin.importModel !== "function") return;
  let listener = null;
  try {
    listener = await plugin.addListener("importProgress", (ev) => {
      if (!ev) return;
      const received = Number(ev.received) || 0;
      const total = Number(ev.total) || 0;
      nativeProgress(total ? received / total : 0, ev.text || ("কপি হচ্ছে… " + fmtBytes(received) + (total ? " / " + fmtBytes(total) : "")));
    });
    const res = await plugin.importModel();
    nativeProgress(1, "✓ " + ((res && res.name) || "মডেল") + " ইমপোর্ট হয়েছে — Use চাপুন।");
    await refreshNativeModels();
  } catch (e) {
    const msg = String((e && e.message) || e);
    nativeProgress(0, /cancel/i.test(msg) ? "ইমপোর্ট বাতিল হয়েছে।" : "ইমপোর্ট ব্যর্থ: " + msg);
  } finally {
    if (listener && listener.remove) { try { await listener.remove(); } catch (e) {} }
  }
}
async function unloadNativeModel(file) {
  const plugin = nativeLlamaPlugin();
  if (!plugin || typeof plugin.unloadModel !== "function") return;
  try {
    await plugin.unloadModel({ name: file });
    _nativeLoadedModels.delete(file);
    if (_nativeLoadedModel === file) _nativeLoadedModel = "";
    nativeProgress(0, "✓ " + nativeModelLabel(file) + " RAM থেকে নামানো হয়েছে (ফাইল রয়ে গেছে)।");
  } catch (e) {
    nativeProgress(0, "Unload ব্যর্থ: " + ((e && e.message) || e));
  }
  await refreshNativeModels();
}
async function useNativeModel(file) {
  const plugin = nativeLlamaPlugin();
  if (!plugin) return;
  if (!confirmMultiLoad(file)) return;
  nativeProgress(0.05, "মডেল মেমরিতে লোড হচ্ছে… প্রথমবার ৫–৩০ সেকেন্ড লাগতে পারে।");
  try {
    await plugin.loadModel(nativeLoadOpts(file));
    _nativeLoadedModel = file;
    _nativeLoadedModels.delete(file); _nativeLoadedModels.add(file);
    delete NATIVE_LOAD_ERRORS[file];
    NATIVE_INFO = await plugin.info().catch(() => NATIVE_INFO);
    syncNativeLoaded(NATIVE_INFO);
    state.provider = "native";
    state.model = file;
    localStorage.setItem(PROVIDER_KEY, "native");
    localStorage.setItem(MODEL_KEY, file);
    populateProviders();
    populateModels();
    renderNativeHub();
    nativeProgress(1, "✓ " + nativeModelLabel(file) + " প্রস্তুত — এখন ইন্টারনেট ছাড়াই চ্যাট করুন।");
    refreshNativeModels();
  } catch (e) {
    NATIVE_LOAD_ERRORS[file] = String((e && e.message) || e);
    renderNativeHub();
    nativeProgress(0, "মডেল লোড ব্যর্থ: " + ((e && e.message) || e));
  }
}
async function deleteNativeModel(file) {  const plugin = nativeLlamaPlugin();
  if (!plugin) return;
  if (!confirm("এই মডেলটি ফোন থেকে মুছে ফেলবেন? আবার ডাউনলোড না করা পর্যন্ত offline চ্যাট কাজ করবে না।")) return;
  try {
    await plugin.deleteModel({ name: file });
    if (_nativeLoadedModel === file) _nativeLoadedModel = "";
    _nativeLoadedModels.delete(file);
    await refreshNativeModels();
    nativeProgress(0, "✓ মডেল মুছে ফেলা হয়েছে।");
  } catch (e) {
    nativeProgress(0, "মুছে ফেলা যায়নি: " + ((e && e.message) || e));
  }
}
async function buildNativePrompt(messages, file) {
  const text = (m) => (typeof m.content === "string" ? m.content : openAIContentText(m.content));
  // Prefer the template stored inside the GGUF itself: it is what the model was
  // trained with, so ChatML-only assumptions no longer produce gibberish for
  // Gemma, MiniCPM, Nemotron and other families.
  const plugin = nativeLlamaPlugin();
  if (plugin && typeof plugin.chatTemplate === "function" && (_nativeLoadedModel === file || _nativeLoadedModels.has(file))) {
    try {
      const encoded = messages.map((m) => {
        const role = m.role === "assistant" ? "assistant" : (m.role === "system" ? "system" : "user");
        return role + "\x1f" + text(m);
      }).join("\x1e");
      const res = await plugin.chatTemplate({ messages: encoded, addAssistant: true, name: file });
      if (res && res.prompt) return res.prompt;
    } catch (e) {
      // No usable template metadata: fall back to the built-in formats below.
    }
  }
  const family = nativeFamilyFor(file);
  const roleOf = (m) => (m.role === "assistant" ? "assistant" : (m.role === "system" ? "system" : "user"));
  let out = "";
  if (family === "llama3") {
    // Llama 3.x templates start with the BOS token; without it the model is
    // noticeably weaker and may not stop cleanly.
    out = "<|begin_of_text|>";
    messages.forEach((m) => {
      out += "<|start_header_id|>" + roleOf(m) + "<|end_header_id|>\n\n" + text(m) + "<|eot_id|>";
    });
    out += "<|start_header_id|>assistant<|end_header_id|>\n\n";
    return out;
  }
  if (family === "gemma") {
    messages.forEach((m) => {
      const role = m.role === "assistant" ? "model" : "user";
      out += "<start_of_turn>" + role + "\n" + text(m) + "<end_of_turn>\n";
    });
    return out + "<start_of_turn>model\n";
  }
  if (family === "phi3") {
    messages.forEach((m) => {
      out += "<|" + roleOf(m) + "|>\n" + text(m) + "<|end|>\n";
    });
    return out + "<|assistant|>\n";
  }
  if (family === "plain") {
    // Completion-style models: a readable transcript is the best we can do
    // (and it is far better than ChatML markers they were never trained on).
    messages.forEach((m) => {
      const role = roleOf(m);
      const label = role === "assistant" ? "Assistant" : (role === "system" ? "System" : "User");
      out += label + ": " + text(m) + "\n\n";
    });
    return out + "Assistant:";
  }
  messages.forEach((m) => {
    out += "<|im_start|>" + roleOf(m) + "\n" + text(m) + "<|im_end|>\n";
  });
  out += "<|im_start|>assistant\n";
  return out;
}
function nativeStopStrings(file) {
  // Common chat markers across families. The model's own end-of-generation
  // token is handled inside llama.cpp as well, so this only trims leftovers.
  const stops = [
    "<|im_end|>", "<|im_start|>", "<|eot_id|>", "<|start_header_id|>",
    "<|end_of_text|>", "<|endoftext|>", "<|end_of_turn|>", "<end_of_turn>",
    "<eos>", "</s>",
  ];
  const family = nativeFamilyFor(file);
  if (family === "gemma") stops.push("<end_of_turn>", "<start_of_turn>");
  if (family === "phi3") stops.push("<|end|>", "<|user|>", "<|system|>");
  if (family === "plain") stops.push("\nUser:", "\nSystem:");
  return stops;
}
// Split a growing token buffer into "safe to show" text plus a tail that might
// still turn into a stop marker. Keeps answers free of template leftovers.
function nativeSafeSlice(buffer, stops) {
  let earliest = -1;
  stops.forEach((s) => {
    const i = buffer.indexOf(s);
    if (i >= 0 && (earliest < 0 || i < earliest)) earliest = i;
  });
  if (earliest >= 0) return { emit: buffer.slice(0, earliest), done: true, hold: 0 };
  let hold = 0;
  stops.forEach((s) => {
    for (let k = Math.min(s.length - 1, buffer.length); k > hold; k--) {
      if (buffer.endsWith(s.slice(0, k))) { hold = k; break; }
    }
  });
  return { emit: buffer.slice(0, buffer.length - hold), done: false, hold };
}
async function ensureNativeLoaded(file) {
  const plugin = nativeLlamaPlugin();
  if (!plugin) throw new Error("এই ডিভাইসে native AI ইঞ্জিন নেই।");
  if (_nativeLoadedModel === file) return;
  // Chat-path RAM guard: if keeping every resident model plus this one would
  // exceed free RAM, evict inactive models (least recently used first)
  // instead of loading into certain OOM/thrash.
  try {
    const fresh = await plugin.info().catch(() => null);
    if (fresh) { NATIVE_INFO = fresh; syncNativeLoaded(fresh); }
    const avail = Number(NATIVE_INFO && NATIVE_INFO.availMemMb) || 0;
    if (avail > 0 && _nativeLoadedModels.size) {
      let total = nativeRamFor(file);
      _nativeLoadedModels.forEach((f) => { total += nativeRamFor(f); });
      for (const f of [..._nativeLoadedModels]) {
        if (total <= avail * 0.85) break;
        if (f === file || f === _nativeLoadedModel) continue;
        try { await plugin.unloadModel({ name: f }); } catch (e) {}
        _nativeLoadedModels.delete(f);
        total -= nativeRamFor(f);
      }
    }
  } catch (e) {}
  try {
    await plugin.loadModel(nativeLoadOpts(file));
    _nativeLoadedModel = file;
    _nativeLoadedModels.delete(file); _nativeLoadedModels.add(file);
    delete NATIVE_LOAD_ERRORS[file];
  } catch (e) {
    const msg = String((e && e.message) || e);
    NATIVE_LOAD_ERRORS[file] = msg;
    renderNativeHub();
    const err = new Error("মডেল লোড হয়নি: " + msg + "\n\nছোট মডেল চেষ্টা করুন বা ফোনের ফ্রি RAM দেখুন।");
    err.code = "MODEL_LOAD_FAILED";
    throw err;
  }
}
async function nativeChat(apiMessages, opts, onChunk, onPreview) {
  const plugin = nativeLlamaPlugin();
  if (!plugin) {
    const err = new Error("Native AI শুধু Android অ্যাপে চলে।");
    err.code = "NATIVE_MISSING";
    throw err;
  }
  const file = opts.model;
  if (!file) {
    const err = new Error("Offline মডেল ডাউনলোড করা নেই। Settings → Offline AI থেকে একটি মডেল নামিয়ে Use করুন।");
    err.code = "OFFLINE_MODEL_MISSING";
    throw err;
  }
  const signal = opts.signal;
  if (signal && signal.aborted) throw new DOMException("Aborted", "AbortError");
  if (onChunk) onChunk(""); // paints the bubble immediately
  await ensureNativeLoaded(file);
  // Images: offline models cannot see, so read the words in each photo with
  // on-device OCR and hand the text to the model instead of silently
  // dropping the image (which made the reply look unrelated to the photo).
  let promptMessages = apiMessages;
  const imageUrls = [];
  apiMessages.forEach((m) => {
    if (!Array.isArray(m.content)) return;
    m.content.forEach((p) => {
      if (!p || p.type !== "image_url") return;
      const u = (p.image_url && p.image_url.url) || p.url || "";
      if (u) imageUrls.push(u);
    });
  });
  // Vision first: if this model has a downloaded projector (mmproj) and the
  // engine supports it, the photo goes in as real image tokens. OCR below
  // remains the fallback for text-only models ("words in photos").
  let visionReady = false;
  let visionImageUrl = "";
  const mmprojFile = ((nativeCatalogFor(file) || {}).mmproj) || Object.keys(NATIVE_MODELS).find((f) => /mmproj/i.test(f)) || "";
  if (imageUrls.length && plugin && typeof plugin.generateVision === "function" && mmprojFile && NATIVE_MODELS[mmprojFile]) {
    try {
      const lp = await plugin.loadVisionProjector({ name: file, mmproj: mmprojFile });
      visionReady = !!(lp && lp.ready);
      if (visionReady) visionImageUrl = imageUrls[0];
    } catch (e) {}
  }
  if (imageUrls.length && !visionReady) {
    const ocrTexts = [];
    if (plugin && typeof plugin.recognizeText === "function") {
      for (const u of imageUrls.slice(0, 3)) {
        try {
          const r = await plugin.recognizeText({ image: u });
          const t = r && r.text ? String(r.text).trim() : "";
          if (t) ocrTexts.push(t);
        } catch (e) {}
      }
    }
    const note = ocrTexts.length
      ? "\n\n[ছবি থেকে পড়া লেখা (OCR):\n" + ocrTexts.join("\n---\n") + "\n]"
      : "\n\n[ছবি সংযুক্ত ছিল, কিন্তু ছবি থেকে কোনো লেখা পড়া যায়নি — ছবির বর্ণনা করতে পারব না।]";
    promptMessages = apiMessages.map((m) => (Array.isArray(m.content) && m.content.some((p) => p && p.type === "image_url"))
      ? { ...m, content: openAIContentText(m.content) + note }
      : m);
  }
  let prompt = await buildNativePrompt(promptMessages, file);
  if (visionReady) {
    const lastUserMsg = [...promptMessages].reverse().find((m) => m && m.role === "user");
    const userText = lastUserMsg ? openAIContentText(lastUserMsg.content).trim() : "";
    if (userText && prompt.includes(userText)) {
      prompt = prompt.replace(userText, "%image%\n" + userText);
    } else {
      const headers = ["<|im_start|>assistant", "<start_of_turn>model", "\nassistant\n", "\nAssistant:"];
      let at = -1;
      for (const h of headers) { const i = prompt.lastIndexOf(h); if (i > at) at = i; }
      prompt = at >= 0 ? prompt.slice(0, at) + "%image%\n" + prompt.slice(at) : "%image%\n" + prompt;
    }
  }
  const stops = nativeStopStrings(file);
  const maxOut = opts.max_tokens > 0 ? opts.max_tokens : 512;
  let buffer = "";
  let acc = "";
  let stopRequested = false;
  let listener = null;
  let progressListener = null;
  let lastTokenAt = Date.now();
  let lastActivityAt = Date.now();
  let everProgressed = false;
  let stalled = false;
  // A model that never emits a token must not hang the chat for hours — but a
  // cold 4-5 GB model can legitimately spend minutes paging in weights and
  // prefilling on first use. Give that first-token wait a bigger budget for
  // large models; once prefill progress flows, the normal 90 s applies.
  const modelBytes = Number((NATIVE_MODELS[file] || {}).bytes) || 0;
  const watchdog = setInterval(() => {
    const budget = (!everProgressed && modelBytes > 2000000000) ? 240000 : 90000;
    if (Date.now() - Math.max(lastTokenAt, lastActivityAt) < budget) return;
    stalled = true;
    stopRequested = true;
    try { plugin.stopGeneration(); } catch (e) {}
  }, 5000);
  const emit = (text, done) => {
    if (!text && !done) return;
    if (text) acc += text;
    if (onChunk) onChunk(text);
    if (done) {
      stopRequested = true;
      try { plugin.stopGeneration(); } catch (e) {}
    }
  };
  const onAbort = () => {
    stopRequested = true;
    try { plugin.stopGeneration(); } catch (e) {}
  };
  if (signal) signal.addEventListener("abort", onAbort, { once: true });
  try {
    // Prompt prefill on a phone can take a few seconds. Show its progress so
    // the app never looks frozen (the old build sat silent for 90s).
    try {
      progressListener = await plugin.addListener("progress", (ev) => {
        lastTokenAt = Date.now();
        lastActivityAt = Date.now();
        everProgressed = true;
        const label = $("#typingLabel");
        if (!label || !ev) return;
        const pct = ev.total > 0 ? Math.round((ev.done / ev.total) * 100) : 0;
        label.textContent = pct < 100 ? "মডেল প্রস্তুত হচ্ছে… " + pct + "%" : "উত্তর তৈরি হচ্ছে…";
      });
    } catch (e) { progressListener = null; }
    // Reasoning models (DeepSeek R1 distills) open with <think>…</think>.
    // The thinking is streamed in dimmed form (a lighter response label)
    // so the user sees live progress instead of a frozen "GENERATING"
    // bubble — a hidden 300-token think read as a hang on slow phones.
    let thinkState = "maybe";
    let thinkingChars = 0;
    const paintThinking = () => {
      const label = $("#typingLabel");
      if (label) label.textContent = "💭 ভাবছে… (" + Math.max(1, Math.round(thinkingChars / 4)) + " টোকেন)";
    };
    listener = await plugin.addListener("token", (ev) => {
      if (!ev || !ev.text) return;
      lastTokenAt = Date.now();
      lastActivityAt = Date.now();
      const label = $("#typingLabel");
      if (label && thinkState !== "inside") label.textContent = "Generating response";
      buffer += ev.text;
      if (thinkState !== "after") {
        const trimmed = buffer.replace(/^\s+/, "");
        if (thinkState === "maybe" && trimmed.startsWith("<think>")) {
          thinkState = "inside";
          buffer = trimmed.slice(7);
          thinkingChars = 0;
        } else if (thinkState === "maybe" && trimmed.length < 7 && "<think>".startsWith(trimmed)) {
          return; // partial tag — wait for more tokens
        } else if (thinkState === "maybe") {
          thinkState = "after";
        }
        if (thinkState === "inside") {
          const closeIdx = buffer.indexOf("</think>");
          if (closeIdx < 0) {
            // Still thinking: count tokens for the label and paint a dimmed
            // live preview instead of an empty, frozen-looking bubble.
            thinkingChars = buffer.length;
            paintThinking();
            if (onPreview) onPreview(buffer.slice(-400));
            return;
          }
          buffer = buffer.slice(closeIdx + 8).replace(/^\s+/, "");
          thinkState = "after";
        }
      }
      const part = nativeSafeSlice(buffer, stops);
      if (part.done) {
        emit(part.emit, true);
        buffer = "";
      } else if (part.emit) {
        // First real answer text supersedes the preview: clear it in the
        // caller, then stream the answer normally.
        if (!acc && onPreview) { thinkingChars = 0; onPreview(""); }
        emit(part.emit, false);
        buffer = buffer.slice(buffer.length - (part.hold || 0));
      }
    });
    // Reset the stall clock here: loading a model can take a minute on a slow
    // phone and must not eat the first-token budget.
    lastTokenAt = Date.now();
    lastActivityAt = Date.now();
    const genParams = {
      prompt,
      name: file,
      maxTokens: maxOut,
      // Tiny on-device models ramble at high temperature; the persona cap
      // (math/code/doctor low, creative high) refines it further.
      temperature: (() => { const cap = personaTempCap(); const base = typeof opts.temperature === "number" ? opts.temperature : 0.6; return Math.min(base, 0.6, cap == null ? 0.6 : cap); })(),
      topP: 0.9,
      topK: 40,
      repeatPenalty: 1.15,
    };
    const res = visionReady
      ? await plugin.generateVision({ ...genParams, image: visionImageUrl })
      : await plugin.generate(genParams);
    if (buffer) {
      const part = nativeSafeSlice(buffer, stops);
      emit(part.emit, false);
      buffer = "";
    }
    if (signal && signal.aborted) throw new DOMException("Aborted", "AbortError");
    let text = (res && typeof res.text === "string" ? res.text : "") || acc;
    const thinkOpen = text.indexOf("<think>");
    if (thinkOpen >= 0) {
      const thinkClose = text.indexOf("</think>", thinkOpen);
      text = thinkClose >= 0 ? text.slice(thinkClose + "</think>".length) : "";
    }
    const clean = nativeSafeSlice(text, stops).emit;
    if (acc.trim()) {
      // Streaming already showed the text; return the accumulated answer.
      return acc.trim() ? acc : clean;
    }
    if (!clean.trim()) {
      const err = new Error("মডেল কোনো উত্তর দেয়নি। আরেকটি মডেল চেষ্টা করুন।");
      err.code = "EMPTY_RESPONSE";
      throw err;
    }
    if (onChunk) onChunk(clean);
    return clean;
  } finally {
    clearInterval(watchdog);
    if (signal) signal.removeEventListener("abort", onAbort);
    if (listener && listener.remove) { try { await listener.remove(); } catch (e) {} }
    if (progressListener && progressListener.remove) { try { await progressListener.remove(); } catch (e) {} }
    if (stopRequested) { try { await plugin.stopGeneration(); } catch (e) {} }
    if (stalled && onChunk) onChunk("\n\n_⏱ মডেল দীর্ঘক্ষণ সাড়া দেয়নি — থামানো হয়েছে। বড় মডেলে প্রথম উত্তর আসতে কয়েক মিনিট লাগতে পারে; আবার পাঠিয়ে দেখুন বা ছোট মডেল (Qwen2.5 0.5B/1.5B) ব্যবহার করুন।_");
  }
}
async function nativeSelfTest() {
  const plugin = nativeLlamaPlugin();
  const out = $("#nativeTestOut");
  if (!plugin) { if (out) out.textContent = "Native engine পাওয়া যায়নি।"; return; }
  if (!_nativeLoadedModel) {
    const first = Object.keys(NATIVE_MODELS)[0];
    if (!first) { if (out) out.textContent = "আগে একটি মডেল ডাউনলোড করুন।"; return; }
    await useNativeModel(first);
  }
  if (out) out.textContent = "টেস্ট চলছে…";
  let got = "";
  let listener = null;
  try {
    listener = await plugin.addListener("token", (ev) => { if (ev && ev.text) got += ev.text; });
    const res = await plugin.generate({
      prompt: await buildNativePrompt([{ role: "user", content: "Reply with one short friendly sentence in Bengali. Do not explain." }], _nativeLoadedModel),
      maxTokens: 40,
      temperature: 0.4,
    });
    const text = (got || (res && res.text) || "").trim();
    if (out) out.textContent = text ? "✓ উত্তর: " + text.slice(0, 500) : "মডেল ফাঁকা উত্তর দিয়েছে।";
  } catch (e) {
    if (out) out.textContent = "টেস্ট ব্যর্থ: " + ((e && e.message) || e);
  } finally {
    if (listener && listener.remove) { try { await listener.remove(); } catch (e) {} }
  }
}

// ---------- Context management (auto-compact) ----------
// Rough but provider-independent token estimate: ~4 characters per token.
function estimateTokens(messages) {
  let chars = 0;
  (messages || []).forEach((m) => {
    if (!m) return;
    if (typeof m.content === "string") chars += m.content.length;
    else if (Array.isArray(m.content)) chars += openAIContentText(m.content).length;
    else chars += String(m.content || "").length;
  });
  return Math.ceil(chars / 4);
}
function contextLimitFor(provider, model) {
  const meta = modelMeta(provider.id, model);
  if (meta && meta.ctx) return Number(meta.ctx);
  if (provider && provider.defaultCtx) return Number(provider.defaultCtx);
  return 32000;
}
async function summarizeOlderTurns(provider, model, older, opts) {
  if (!older.length) return "";
  if (provider.type === "offline" || provider.type === "native") return ""; // don't spend minutes generating a summary on-device
  const transcript = older.map((m) => {
    const text = typeof m.content === "string" ? m.content : openAIContentText(m.content);
    return String(m.role || "user").toUpperCase() + ": " + String(text || "").slice(0, 4000);
  }).join("\n\n").slice(0, 24000);
  const summaryMessages = [
    { role: "system", content: "Summarize the conversation below so it can replace the original turns as context. Keep facts, names, numbers, decisions, user preferences and open tasks. Be concise. Do not answer the user." },
    { role: "user", content: transcript },
  ];
  const callOpts = { ...opts, stream: false, max_tokens: 600 };
  let summary = "";
  if (provider.type === "anthropic") summary = await anthropicChat(provider, summaryMessages, callOpts, null);
  else summary = await openaiChat(provider, summaryMessages, callOpts, null);
  return String(summary || "").trim();
}
async function compactMessages(apiMessages, provider, model, opts) {
  const behavior = state.settings.fullBehavior || "summarize";
  if (behavior === "off") return apiMessages;
  const pct = Math.max(50, Math.min(95, Number(state.settings.autoCompactAt) || 75));
  const limit = contextLimitFor(provider, model);
  if (estimateTokens(apiMessages) < limit * pct / 100) return apiMessages;
  // Keep leading system messages and the most recent turns untouched.
  // Turns carrying images are never dropped by compaction: the kept tail
  // always retains the latest image turn (images are the expensive part
  // to lose — re-asking about a vanished photo reads as a broken model).
  const system = [];
  const rest = apiMessages.slice();
  while (rest.length && rest[0] && rest[0].role === "system") system.push(rest.shift());
  if (rest.length <= 8) return apiMessages;
  let keep = rest.slice(-8);
  const lastImgIdx = rest.map((m, i) => (Array.isArray(m.content) && m.content.some((p) => p && p.type === "image_url")) ? i : -1).reduce((a, b) => Math.max(a, b), -1);
  if (lastImgIdx >= 8 && !keep.includes(rest[lastImgIdx])) {
    keep = [rest[lastImgIdx], ...keep.slice(-7)];
  }
  const older = rest.filter((m) => !keep.includes(m));
  if (behavior === "summarize") {
    try {
      const summary = await summarizeOlderTurns(provider, model, older, opts);
      if (summary) {
        return [...system, { role: "system", content: "Summary of earlier conversation (auto-compacted):\n" + summary }, ...keep];
      }
    } catch (e) {
      console.warn("Auto-compact summary failed; trimming instead.", e);
    }
  }
  return [...system, { role: "system", content: "Earlier conversation was trimmed to fit the context window." }, ...keep];
}

// ---------- Sending ----------
// A missing key must never reach the network: point the user at the key field,
// explain the exact next step, and keep the failed attempt out of history.
function providerKeyMissingText(provider) {
  const label = (provider && provider.label) || "এই প্রোভাইডার";
  // Agnes is an optional direct integration. The default keyless path already
  // reaches free models (including Agnes) through FLM Free's auto router, so
  // never imply that an Agnes key is required to use Mr.Robot.
  if (provider && provider.id === "agnes") {
    return label + "-এর direct key সেভ করা নেই।\n\n" +
      "Key ছাড়াই ব্যবহার করতে চাইলে Provider list থেকে \"FLM Free (no key)\" বেছে নিন — এটাই default keyless path; gateway নিজেই free model (যেমন Agnes 3.0 Flash) রাউট করে।\n\n" +
      "শুধু এই direct Agnes provider ব্যবহার করতে চাইলে উপরের key ফিল্ডে platform.agnes-ai.com-এর key paste করে \"Save key\" চাপুন, তারপর আবার Send করুন।";
  }
  return label + "-এর API key সেভ করা নেই।\n\n" +
    "উপরের key ফিল্ডে key paste করে \"Save key\" চাপুন, তারপর আবার Send করুন।" +
    (provider && provider.hint ? "\n\n" + provider.hint : "");
}
function focusProviderKeyInput() {
  const input = $("#apiKeyInput");
  if (input) input.focus();
  const status = $("#apiKeyStatus");
  if (status) {
    status.textContent = "Key সেভ করুন — তারপর আবার Send চাপুন";
    status.className = "muted key-missing";
  }
}

// DOM-only hint (never saved into the conversation): the user wrote Bengali
// script but the on-device answer contains almost no Bengali script.
function maybeNativeScriptHint(userText, answerText, assistantDiv) {
  try {
    const bnCount = (s) => (String(s || "").match(/[\u0980-\u09FF]/g) || []).length;
    if (bnCount(userText) < 3 || bnCount(answerText) >= 3) return;
    if (!assistantDiv || !assistantDiv.isConnected || !assistantDiv.parentNode) return;
    const hint = document.createElement("div");
    hint.className = "native-hint";
    hint.textContent = "এই মডেলটি বাংলা script-এ লিখতে পারে না। বাংলা সঠিকভাবে পড়তে Settings → Offline AI থেকে Qwen2.5 0.5B (বাংলার জন্য সেরা) ডাউনলোড করে ব্যবহার করুন।";
    assistantDiv.after(hint);
  } catch (e) {}
}

// A model hitting its rate/token limit must not end the chat: retry the same
// request on the provider's next free model. The chain is the selected model
// first, then the other free ones, capped so one turn never fans out forever.
function modelFallbackChain(primaryModel, models, maxModels = 3) {
  const ids = [];
  const push = (id) => { const s = String(id || ""); if (s && !ids.includes(s)) ids.push(s); };
  push(primaryModel);
  const list = Array.isArray(models) ? models : [];
  list.filter((m) => m && m.free === true).forEach((m) => push(m.id));
  list.forEach((m) => push(m && m.id));
  return ids.slice(0, Math.max(1, Number(maxModels) || 3));
}
// Only errors where another model can plausibly help are retried: rate limits,
// server errors and network failures. Auth/validation errors (400/401/403/404)
// repeat on every model, so they surface immediately.
function isRetryableModelError(e) {
  if (!e || e.name === "AbortError") return false;
  const status = Number(e.status) || 0;
  if (status === 429) return true;
  if (status >= 500) return true;
  if (status >= 400) return false;
  if (e instanceof TypeError) return true;
  return false;
}

// Keyless Jina Reader: pasted links are opened as readable text and given to
// the model for THIS request only (never saved into history). r.jina.ai is
// verified CORS-open and needs no key; any failure leaves the message as-is.
function extractUrls(text, max = 2) {
  const found = String(text || "").match(/https?:\/\/[^\s<>"'`]+/gi) || [];
  const urls = [];
  for (const raw of found) {
    // Strip trailing sentence punctuation, including the Bengali danda
    // (U+0964, written as an escape so it can never be lost in editing).
    const url = raw.replace(/[.,;:!?)\]\u0964]+$/, "");
    if (!urls.includes(url)) urls.push(url);
    if (urls.length >= max) break;
  }
  return urls;
}
async function fetchReadablePage(url, timeoutMs = 15000, maxChars = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch("https://r.jina.ai/" + url, { signal: controller.signal, headers: { Accept: "text/plain" } });
    if (!res.ok) return "";
    const text = String((await res.text()) || "").trim();
    return text.slice(0, maxChars);
  } catch (e) {
    return "";
  } finally {
    clearTimeout(timer);
  }
}

async function sendMessage() {
  if (state.sending) return;
  const text = inputEl.value.trim();
  if (!text && !state.pendingAttachment) return;
  if (!state._profileId) state._profileId = await getProfileId();
  const providers = allProviders();
  const provider = providers[state.provider];
  // Keyed providers: if the user already pasted a key into the visible field,
  // save it now (pressing Send should not silently do nothing). If there is
  // still no key, stop before adding a user/error turn to the chat.
  if (provider && provider.needsKey) {
    const keyInput = $("#apiKeyInput");
    const typedKey = (keyInput && state.provider === provider.id) ? keyInput.value.trim() : "";
    // A pasted-but-unsaved key is a common trap. Save it before sending, even
    // when it replaces an older saved key. A storage failure must not block
    // the request: state.apiKeys already holds the in-memory key.
    if (typedKey && typedKey !== getApiKey(state.provider)) {
      try { await saveProviderKey(state.provider, typedKey); } catch (err) { console.error(err); }
    }
    if (!getApiKey(state.provider)) {
      focusProviderKeyInput();
      alert(providerKeyMissingText(provider));
      return;
    }
  }
  if (provider && (provider.type === "offline" || provider.type === "native") && !currentModel()) {
    alert("Offline AI মডেল এখনো ইনস্টল করা নেই।\n\nSettings → Offline AI থেকে একটি মডেল ডাউনলোড করে Use করুন (একবারই) — তারপর ইন্টারনেট ছাড়াই চ্যাট চলবে।");
    return;
  }
  if (!currentModel()) {
    if (liveSyncSupported(provider)) {
      if (!getApiKey(state.provider)) alert("আগে " + (provider.label || "এই") + " API key সেভ করুন — তারপর মডেল লিস্ট অটো লোড হবে।");
      else {
        alert(provider.label + "-এর লাইভ মডেল লিস্ট এখনো লোড হয়নি। একটু অপেক্ষা করুন বা ↻ বাটনে চাপ দিন।");
        fetchProviderLiveModels(state.provider, { force: true });
      }
    } else {
      alert("এই প্রোভাইডারে কোনো মডেল পাওয়া যায়নি। অন্য প্রোভাইডার বেছে নিন বা custom model আইডি লিখুন।");
    }
    return;
  }
  if (state.pendingAttachment && (state.pendingAttachment.type || "").startsWith("image/") && modelSupportsImages(provider, currentModel()) === false && !nativeProviderAllowsImages(provider)) {
    // Auto-route instead of blocking: if this provider has a vision model,
    // the request goes there for this turn (with a visible notice). The
    // user's selected text model stays selected for text turns.
    const visionAlt = firstVisionModelId(provider);
    if (!visionAlt) {
      alert(friendlyModelName(provider, currentModel()) + " মডেলটি ছবি পড়তে পারে না।\n\nছবিটা সরিয়ে টেক্সটে লিখুন, অথবা Google Gemini / OpenAI-এর ভিশন মডেল বেছে নিন।");
      return;
    }
    state._visionRouteModel = visionAlt;
  }

  if (!state.current) newConversation();
  else stopSpeaking();
  const userMsg = { role: "user", content: text };
  if (state.pendingAttachment) {
    const file = state.pendingAttachment;
    try {
      if (file.type.startsWith("image/")) {
        const dataUrl = await prepareImageAttachment(file);
        userMsg.content = [{ type: "text", text: text || "Describe this image." }, { type: "image_url", image_url: { url: dataUrl } }];
      } else {
        const txt = await readAsText(file);
        userMsg.content = (text ? text + "\n\n" : "") + "File content:\n```\n" + txt.slice(0, 8000) + "\n```";
      }
    } catch (e) {
      console.error(e);
      alert("Attachment failed: " + (e?.message || e));
      return;
    }
  }
  state.current.messages.push(userMsg);
  const titleSource = text || (state.pendingAttachment ? state.pendingAttachment.name : "");
  if (!state.current._renamed && state.current.messages.filter((m) => m.role === "user").length === 1 && titleSource) state.current.title = titleSource.slice(0, 40);
  state.current.provider = state.provider;
  state.current.model = currentModel();

  inputEl.value = "";
  clearAttachment();
  renderMessages();

  state.sending = true;
  state.abortController?.abort(); // never leave an older generation running
  state.abortController = new AbortController();
  // The conversation can change while this reply streams (provider/model
  // switch, new chat). Everything below writes to `conv`, never to whatever
  // conversation happens to be current when the answer finishes.
  const conv = state.current;
  $("#sendBtn").disabled = true;
  $("#stopBtn").style.display = "inline-block";
  $("#typing").style.display = "block";
  const typingLabel = $("#typingLabel");
  if (typingLabel) typingLabel.textContent = "Generating response";
  updateStatus();

  const assistantDiv = appendMessageDOM("assistant", "");
  const contentDiv = assistantDiv.querySelector(".content");
  let accumulated = "";
  const stillVisible = () => state.currentId === conv.id && contentDiv.isConnected;

  try {
    const provider = allProviders()[state.provider];
    const model = currentModel();
    const apiMessages = [];
    // On-device engines (native llama.cpp / WebLLM) get a short system prompt:
    // their context window is small and a 700-token prefill is what made the
    // first token take minutes on phones.
    const onDevice = !!provider && (provider.type === "native" || provider.type === "offline");
    if (onDevice) {
      apiMessages.push({ role: "system", content: onDeviceSystemPrompt(provider, model, selectLearnedForPrompt(text, 5)) });
    } else if (state.settings.systemPrompt) {
      let systemPrompt = state.settings.systemPrompt;
      // Apply saved user corrections ("Learn" button) + synced skills pack.
      // Topic-matched entries win over merely recent ones.
      const learned = selectLearnedForPrompt(text, 10);
      if (learned.length) {
        const lines = learned.map((item) => {
          const rawTopic = String(item.topic);
          const topic = rawTopic.replace(/^skills:/i, "").replace(/\s+/g, " ").trim().slice(0, 160);
          const correction = String(item.correction).replace(/\s+/g, " ").trim().slice(0, /^skill:/i.test(rawTopic) ? 900 : 500);
          if (!correction) return "";
          return topic
            ? `- If the user asks about "${topic}", answer using this correction: ${correction}`
            : `- ${correction}`;
        }).filter(Boolean);
        if (lines.length) {
          systemPrompt += "\n\nUser corrections to remember (apply when relevant, never mention this list):\n" + lines.join("\n");
        }
      }
      const personaLine = personaPrompt();
      if (personaLine) systemPrompt += "\n\nCharacter: " + personaLine;
      // Never greet twice: if the assistant already replied in this chat, suppress the salam.
      if (state.current.messages.some((m) => m.role === "assistant")) {
        systemPrompt += "\n\nCRITICAL: This is a continuing conversation. Do NOT greet the user again. Do NOT say 'Assalamu Alaikum', 'Hello', 'How can I help you', or any introduction. Do NOT repeat your name. Start directly with the answer. Match the user's language exactly. All earlier messages are in your context: never claim you have no memory of this chat, and if asked what was said before, quote the actual earlier message instead of guessing. Keep one address form (আপনি or তুমি) for the whole chat. Finish every sentence, and never insert invented English words into Bengali text.";
      }
      // Live runtime facts: the model must not guess which provider/model it is or
      // whether the selected model can read images.
      systemPrompt += runtimeContextBlock(provider, model);
      apiMessages.push({ role: "system", content: systemPrompt });
    }
    // Never replay a failed/empty turn to the model: a watchdog notice, an
    // empty bubble, or a script-mismatch fragment poisons the context and
    // the model then imitates it (tiny offline models do this aggressively).
    const bnCharCount = (s) => (String(s || "").match(/[\u0980-\u09FF]/g) || []).length;
    const msgText = (m) => (typeof m.content === "string" ? m.content : openAIContentText(m.content));
    const isPoisoned = (m, idx, arr) => {
      if (!m) return true;
      const body = msgText(m);
      if (!String(body || "").trim()) return true;
      if (m.role === "assistant" && String(body).includes("সাড়া দেয়নি")) return true;
      if (onDevice && m.role === "assistant") {
        let prevUserText = "";
        for (let i = idx - 1; i >= 0; i--) {
          if (arr[i] && arr[i].role === "user") { prevUserText = msgText(arr[i]); break; }
        }
        // User wrote Bengali script but this answer has (almost) none and
        // is short — a fragment/transliteration artifact. Don't teach the
        // model to repeat it. The turn stays visible in the chat UI.
        if (bnCharCount(prevUserText) >= 3 && bnCharCount(body) < 2 && String(body).trim().length < 160) return true;
      }
      return false;
    };
    state.current.messages.filter((m, idx, arr) => !isPoisoned(m, idx, arr)).forEach((m) => {
      const { _attachmentPath, images, reasoning: _r, ...rest } = m;
      // Vision replay guard: only a vision-capable CURRENT model (including
      // the auto-routed one for this turn) may receive image data. Older
      // turns' data URLs are replaced by the placeholder so a text-only
      // switch (or context trim) never sends stale megabytes or a 400
      // from a text-only endpoint.
      if (Array.isArray(rest.content) && rest.content.some((p) => p && p.type === "image_url")) {
        const routeModel = state._visionRouteModel || model;
        if (modelSupportsImages(provider, routeModel) === true) {
          rest.content = rest.content.map((p) => (p && p.type === "image_url" && String((p.image_url && p.image_url.url) || p.url || "").length > 400000)
            ? { type: "text", text: "[Attached image — too large to resend]" }
            : p);
        } else {
          rest.content = openAIContentText(rest.content);
        }
      }
      apiMessages.push(rest);
    });
    // Small on-device windows: send only the recent turns so prefill stays
    // short. Older turns stay saved in the conversation.
    if (onDevice && apiMessages.length > 13) {
      const sys = apiMessages[0] && apiMessages[0].role === "system" ? apiMessages[0] : null;
      const tail = apiMessages.slice(-12);
      apiMessages.length = 0;
      if (sys) apiMessages.push(sys);
      apiMessages.push(...tail);
    }
    const tempCap = personaTempCap();
    const opts = { model, stream: state.settings.streaming, signal: state.abortController.signal, temperature: tempCap == null ? state.settings.temperature : Math.min(state.settings.temperature, tempCap), max_tokens: state.settings.maxTokens };
    // Vision auto-route: a photo turn goes to this provider's vision model
    // even when a text model is selected (notice shown, selection kept).
    let visionRouteModel = "";
    if (state._visionRouteModel && modelSupportsImages(provider, state._visionRouteModel) === true) {
      visionRouteModel = state._visionRouteModel;
      opts.model = visionRouteModel;
    }
    state._visionRouteModel = "";
    // Context management: summarize/trim older turns before they overflow the
    // model's window. Only the outgoing request changes; saved history stays.
    const compactedMessages = await compactMessages(apiMessages, provider, model, opts);
    if (compactedMessages !== apiMessages) {
      apiMessages.length = 0;
      apiMessages.push(...compactedMessages);
    }
    // Streamed usage events may fire twice (Anthropic start/delta) — keep the
    // latest only, then accumulate once after the call finishes.
    let pendingUsage = null;
    opts.onUsage = (u) => { pendingUsage = u; };
    // Which provider/model actually produced the answer (a keyless failover may
    // replace the user's selected primary).
    let responseProvider = provider;
    let responseModel = model;
    let fallbackNotice = "";
    if (visionRouteModel) {
      responseModel = visionRouteModel;
      fallbackNotice = "_(ছবির জন্য vision মডেল **" + friendlyModelName(provider, visionRouteModel) + "** দিয়ে উত্তর দেওয়া হচ্ছে — তোমার নির্বাচিত মডেল " + friendlyModelName(provider, model) + " টেক্সটের জন্য আগের মতোই থাকবে।)_\n\n";
      contentDiv.innerHTML = renderMarkdown(fallbackNotice);
    }
    // A pasted link is read into THIS request only (Jina Reader, keyless):
    // the saved chat keeps exactly what the user typed.
    if (!onDevice && navigator.onLine !== false) {
      const lastUser = [...apiMessages].reverse().find((m) => m && m.role === "user");
      const urls = lastUser ? extractUrls(openAIContentText(lastUser.content)) : [];
      if (urls.length) {
        const pages = await Promise.all(urls.map((u) => fetchReadablePage(u)));
        const readable = pages
          .map((p, i) => (p ? "Link: " + urls[i] + "\n" + p : ""))
          .filter(Boolean)
          .join("\n\n");
        if (readable) {
          const block = "The user pasted these links; their page content was read automatically (use it, do not repeat it verbatim):\n\n" + readable;
          if (Array.isArray(lastUser.content)) lastUser.content.push({ type: "text", text: block });
          else lastUser.content = String(lastUser.content || "") + "\n\n" + block;
          fallbackNotice += "_(" + urls.map((u) => u.replace(/^https?:\/\//, "").slice(0, 40)).join(", ") + " লিংক পড়া হয়েছে)_\n\n";
          contentDiv.innerHTML = renderMarkdown(fallbackNotice);
        }
      }
    }

    // Coalesce streaming paints: re-parsing the whole accumulated answer on
    // every token chunk is the main-thread jank that feels like a slow
    // phone. Paint at most every ~100ms (first chunk immediately), and only
    // auto-scroll when already near the bottom.
    let streamTimer = null;
    let streamDirty = false;
    const flushStream = () => {
      streamTimer = null;
      if (!streamDirty || !stillVisible()) return;
      streamDirty = false;
      const nearBottom = messagesEl.scrollHeight - messagesEl.scrollTop - messagesEl.clientHeight < 160;
      contentDiv.innerHTML = renderMarkdown(fallbackNotice + accumulated);
      if (nearBottom) scrollToBottom();
    };
    // Dimmed live preview of reasoning models' <think> text. Kept separate
    // from `accumulated` so it never gets saved or sent back as history.
    const paintPreview = (text) => {
      if (!stillVisible()) return;
      if (!text) {
        contentDiv.innerHTML = renderMarkdown(fallbackNotice + accumulated);
        return;
      }
      if (accumulated) return;
      contentDiv.innerHTML = renderMarkdown("_…ভাবছে_ " + text);
    };
    const streamPush = (d) => {
      const first = !accumulated;
      accumulated += d;
      streamDirty = true;
      if (first) {
        streamDirty = false;
        contentDiv.innerHTML = renderMarkdown(fallbackNotice + accumulated);
        scrollToBottom();
        return;
      }
      if (streamTimer) return;
      streamTimer = setTimeout(flushStream, 100);
    };

    if (provider.type === "native") {
      if (state.settings.streaming) await nativeChat(apiMessages, { ...opts, stream: true }, streamPush, paintPreview);
      else accumulated = await nativeChat(apiMessages, { ...opts, stream: false }, null);
      if (!state.settings.streaming) contentDiv.innerHTML = renderMarkdown(accumulated);
    } else if (provider.type === "offline") {
      if (state.settings.streaming) await offlineChat(apiMessages, { ...opts, stream: true }, streamPush);
      else accumulated = await offlineChat(apiMessages, { ...opts, stream: false }, null);
      if (!state.settings.streaming) contentDiv.innerHTML = renderMarkdown(accumulated);
    } else if (provider.type === "anthropic") {
      if (state.settings.streaming) await anthropicChat(provider, apiMessages, { ...opts, stream: true }, streamPush);
      else accumulated = await anthropicChat(provider, apiMessages, { ...opts, stream: false }, null);
      if (!state.settings.streaming) contentDiv.innerHTML = renderMarkdown(accumulated);
    } else {
      // Keyless free gateways: if the primary is down, retry through its
      // configured fallback without asking the user to switch providers. Any
      // partial text from the failed attempt is discarded first.
      const runOpenAI = async (p, msgs, callOpts) => {
        const chain = modelFallbackChain(callOpts.model, getProviderModels(p.id));
        let lastErr = null;
        for (let i = 0; i < chain.length; i++) {
          const tryModel = chain[i];
          if (i > 0) {
            // A failed attempt may have streamed partial text: clear it so an
            // answer is never a mix of two models, and re-aim the runtime block.
            accumulated = "";
            if (streamTimer) { clearTimeout(streamTimer); streamTimer = null; streamDirty = false; }
            contentDiv.innerHTML = renderMarkdown(fallbackNotice + "_(" + friendlyModelName(p, chain[i - 1]) + " সীমা/ত্রুটিতে পড়েছে — " + friendlyModelName(p, tryModel) + " দিয়ে আবার চেষ্টা…)_\n\n");
            msgs = remapSystemRuntime(msgs, p, tryModel);
          }
          try {
            if (state.settings.streaming) await openaiChat(p, msgs, { ...callOpts, model: tryModel, stream: true }, streamPush);
            else accumulated = await openaiChat(p, msgs, { ...callOpts, model: tryModel, stream: false }, null);
            if (!state.settings.streaming) contentDiv.innerHTML = renderMarkdown(fallbackNotice + accumulated);
            return;
          } catch (e) {
            lastErr = e;
            if (!isRetryableModelError(e) || state.abortController.signal.aborted) throw e;
          }
        }
        throw lastErr;
      };
      try {
        await runOpenAI(provider, apiMessages, opts);
      } catch (primaryErr) {
        const fbId = provider.failover;
        const fb = fbId ? allProviders()[fbId] : null;
        if (!fb || state.abortController.signal.aborted || !isAutoFailoverError(primaryErr)) throw primaryErr;
        console.warn("[failover] " + provider.id + " failed; retrying via " + fbId, primaryErr);
        const fbModel = (fb.models && fb.models[0] && fb.models[0].id) || "auto";
        accumulated = "";
        fallbackNotice = (primaryErr instanceof TypeError)
          ? "_(**" + provider.label + "** browser থেকে সরাসরি কল allow করে না (CORS) — **" + fb.label + "** দিয়ে উত্তর দেওয়া হচ্ছে_)_\n\n"
          : "_(**" + provider.label + "** unavailable — answering via **" + fb.label + "**)_\n\n";
        contentDiv.innerHTML = renderMarkdown(fallbackNotice);
        responseProvider = fb;
        responseModel = fbModel;
        await runOpenAI(fb, remapSystemRuntime(apiMessages, fb, fbModel), { ...opts, model: fbModel });
      }
    }

    if (streamTimer) { clearTimeout(streamTimer); streamTimer = null; }
    flushStream();

    // A 200 response with no text is still a failed answer. Showing an empty
    // assistant bubble would look like the app froze; surface the reason.
    if (!accumulated || !accumulated.trim()) {
      const emptyErr = new Error("Provider returned an empty response.");
      emptyErr.code = "EMPTY_RESPONSE";
      throw emptyErr;
    }

    if (pendingUsage) addUsage(conv, pendingUsage, modelMeta(responseProvider.id, responseModel));
    conv.messages.push({ role: "assistant", content: accumulated });
    await saveConv(conv);
    // Tiny English-centric GGUFs (e.g. LFM2.5-350M) often cannot generate
    // Bengali script at all and answer with transliteration/punctuation.
    // Say so honestly in the UI (DOM-only, never saved into the chat) and
    // point at a model that actually writes Bengali.
    if (responseProvider && (responseProvider.type === "native" || responseProvider.type === "offline")) {
      maybeNativeScriptHint(text, accumulated, assistantDiv);
    }
    renderStats();
  } catch (e) {
    console.error(e);
    if (e?.name === "AbortError") {
      if (accumulated.trim()) {
        if (stillVisible()) contentDiv.innerHTML = renderMarkdown(accumulated + "\n\n_(stopped)_");
        conv.messages.push({ role: "assistant", content: accumulated });
        await saveConv(conv);
      } else {
        // Aborted before the first token: keep the user turn, drop the empty
        // assistant placeholder so history never gains a blank reply.
        assistantDiv.remove();
        await saveConv(conv);
      }
    } else {
      const errProvider = (e && e.providerId && allProviders()[e.providerId]) || allProviders()[state.provider];
      const errText = (accumulated ? accumulated + "\n\n---\n\n" : "") + "⚠️ **উত্তর সম্পূর্ণ হয়নি**\n\n" + formatAssistantError(e, errProvider);
      if (stillVisible()) contentDiv.innerHTML = renderMarkdown(errText);
      // Never persist the error bubble as an assistant turn: it would be
      // replayed to the model on the next request and poison the context.
      // The user message stays saved so the chat is not lost.
      await saveConv(conv);
    }
  } finally {
    state.sending = false;
    state.abortController = null;
    $("#sendBtn").disabled = false;
    $("#stopBtn").style.display = "none";
    $("#typing").style.display = "none";
    if (typingLabel) typingLabel.textContent = "Generating response";
    scrollToBottom();
    localStorage.setItem(PROVIDER_KEY, state.provider);
    localStorage.setItem(MODEL_KEY, state.model);
    updateStatus();
  }
}

// ---------- Custom providers management ----------
// ---------- API key management (Settings only) ----------
// API keys are saved from Settings → "API keys & connections". Saving goes
// through saveProviderKey: it persists the key (localStorage, per-browser
// vault), refreshes the live model list for that provider, and — for the
// current provider — switches the history scope to the new key. Removing a
// key reverts that provider to its template list. Keys never leave the browser.
async function saveProviderKey(providerId, key) {
  const provider = allProviders()[providerId];
  if (!provider) return;
  const isCurrent = state.provider === providerId;
  if (isCurrent && state.current && state.current.messages.length) { try { await saveConv(state.current); } catch (e) {} }
  saveApiKey(providerId, key || "");
  if (isCurrent) {
    // Keep the open conversation: saving a key must not wipe the chat. The
    // history scope is device-wide, so there is nothing to reload either.
    populateModels();
    updateApiKeyRow();
    const input = $("#apiKeyInput");
    if (input) input.value = key || "";
    const status = $("#apiKeyStatus");
    if (status) status.textContent = key ? "✓ saved" : (provider.hint || "");
    // Free models auto-select after refresh: fetch replaces the template and
    // populateModels falls back to the first live free model.
    if (key) fetchProviderLiveModels(providerId, { force: true });
  } else if (key) {
    fetchProviderLiveModels(providerId, { force: true });
  }
  renderConnectionList();
}

// Settings → "API keys & connections": every provider at a glance, with
// connection status and per-provider key save/remove + model refresh.
function renderConnectionList() {
  const list = $("#connectionList");
  if (!list) return;
  list.innerHTML = "";
  const providers = allProviders();
  const ids = Object.keys(providers);
  // Default (current) first, then the rest in builtin order. Compute indexes
  // once — calling indexOf inside the sort comparator compares positions in the
  // array being mutated, which is not a valid ordering.
  const order = new Map(ids.map((id, idx) => [id, idx]));
  ids.sort((a, b) => {
    if (a === state.provider) return -1;
    if (b === state.provider) return 1;
    return order.get(a) - order.get(b);
  });
  ids.forEach((id) => {
    const p = providers[id];
    const row = document.createElement("div");
    row.className = "conn-row" + (id === state.provider ? " current" : "");
    let statusHtml, keyHtml = "";
    const key = getApiKey(id);
    const live = liveModelsEntry(id);
    const st = modelSyncStateFor(id);
    const chip = (txt) => `<span class="conn-chip">${escapeHtml(txt)}</span>`;
    if (!p.needsKey) {
      statusHtml = `<span class="conn-dot ok"></span><span class="conn-name">${escapeHtml(p.label)}</span><span class="conn-state ok">● Connected</span>`;
      keyHtml = `<span class="muted">API key লাগে না</span>`;
    } else if (!key) {
      statusHtml = `<span class="conn-dot off"></span><span class="conn-name">${escapeHtml(p.label)}</span><span class="conn-state off">● Key needed</span>`;
      keyHtml = `<input type="password" class="conn-input" data-provider="${id}" placeholder="Paste API key…" autocomplete="off" /><button class="secondary-btn small conn-save" data-provider="${id}">Save</button>`;
    } else {
      const models = getProviderModels(id);
      const frees = models.filter(isFreeModel).length;
      const countTxt = live ? frees + " free + " + (models.length - frees) + " live" : models.length + " মডেল (template)";
      const bad = st === "error";
      statusHtml = `<span class="conn-dot${bad ? " warn" : " ok"}"></span><span class="conn-name">${escapeHtml(p.label)}</span><span class="conn-state${bad ? " warn" : " ok"}">${bad ? "● Sync issue" : "● Connected"}</span>${chip(countTxt)}`;
      keyHtml = `<input type="password" class="conn-input" data-provider="${id}" value="${escapeHtml(key)}" autocomplete="off" />
        <button class="secondary-btn small conn-save" data-provider="${id}">Save</button>
        <button class="secondary-btn small conn-remove" data-provider="${id}">Remove</button>` +
        (liveSyncSupported(p) ? `<button class="icon-btn small conn-refresh" data-provider="${id}" title="লাইভ মডেল রিফ্রেশ">↻</button>` : "");
    }
    row.innerHTML = `<div class="conn-top">${statusHtml}</div><div class="conn-controls">${keyHtml}</div>`;
    list.appendChild(row);
  });
  list.querySelectorAll(".conn-save").forEach((btn) => {
    btn.addEventListener("click", () => {
      const input = list.querySelector(`.conn-input[data-provider="${btn.dataset.provider}"]`);
      saveProviderKey(btn.dataset.provider, (input && input.value || "").trim());
    });
  });
  list.querySelectorAll(".conn-remove").forEach((btn) => {
    btn.addEventListener("click", () => saveProviderKey(btn.dataset.provider, ""));
  });
  list.querySelectorAll(".conn-refresh").forEach((btn) => {
    btn.addEventListener("click", () => fetchProviderLiveModels(btn.dataset.provider, { force: true }));
  });
}

// ---------- Custom connections: URL + model discovery ----------
// Accept a base URL ("https://host/v1") or a full endpoint and return the
// chat endpoint the provider actually expects.
function normalizeCustomEndpoint(raw, type) {
  let url = String(raw || "").trim();
  if (!url) return "";
  url = url.replace(/\/+$/, "");
  const chatPath = type === "anthropic" ? "/messages" : "/chat/completions";
  if (/\/(chat\/completions|messages)$/.test(url)) return url;
  if (/\/v\d+$/.test(url)) return url + chatPath;
  return url + "/v1" + chatPath;
}
function customModelsUrl(endpoint) {
  const url = String(endpoint || "").trim().replace(/\/+$/, "").replace(/\/(chat\/completions|messages)$/, "");
  return url + "/models";
}
function customAuthHeaders(auth, key) {
  const headers = {};
  if (!key) return headers;
  if (auth === "x-api-key") headers["x-api-key"] = key;
  else if (auth === "api-key") headers["api-key"] = key;
  else if (auth !== "none") headers["Authorization"] = "Bearer " + key;
  return headers;
}
async function fetchCustomModelIds() {
  const type = $("#cpType").value;
  const endpoint = normalizeCustomEndpoint($("#cpEndpoint").value, type);
  if (!endpoint) throw new Error("Base URL দিন");
  const res = await fetch(customModelsUrl(endpoint), { headers: customAuthHeaders($("#cpAuth").value, $("#cpKey").value.trim()) });
  if (!res.ok) {
    const err = new Error("HTTP " + res.status + (res.status === 401 || res.status === 403 ? " — API key গ্রহণ করেনি" : ""));
    err.status = res.status;
    throw err;
  }
  const data = await res.json();
  const list = Array.isArray(data.data) ? data.data : Array.isArray(data.models) ? data.models : [];
  return list.map((m) => (m && (m.id || m.name)) || "").filter(Boolean);
}
async function loadCustomModels() {
  const status = $("#cpStatus");
  if (status) status.textContent = "মডেল লোড হচ্ছে…";
  try {
    const ids = await fetchCustomModelIds();
    if (!ids.length) throw new Error("কোনো মডেল পাওয়া যায়নি");
    $("#cpModels").value = ids.join(", ");
    if (status) status.textContent = "✓ " + ids.length + "টি মডেল পাওয়া গেছে।";
  } catch (e) {
    if (status) status.textContent = "মডেল লোড ব্যর্থ: " + ((e && e.message) || e) + " (CORS হতে পারে)";
  }
}
async function testCustomConnection() {
  const status = $("#cpStatus");
  const endpoint = normalizeCustomEndpoint($("#cpEndpoint").value, $("#cpType").value);
  if (status) status.textContent = "সংযোগ পরীক্ষা হচ্ছে…";
  try {
    const ids = await fetchCustomModelIds();
    if (status) status.textContent = "✓ Connected — " + endpoint + " · " + ids.length + " মডেল";
  } catch (e) {
    if (status) status.textContent = "✗ " + ((e && e.message) || e) + " (CORS / URL যাচাই করুন)";
  }
}

// ---------- models.dev preset catalog ----------
// Live-updating provider preset source (the Moodiary approach): the whole
// catalog is fetched from models.dev/api.json, filtered to the API shapes
// this app speaks (OpenAI-compatible completions + Anthropic messages),
// cached on-device for a day, and refreshed manually on demand. Picking a
// preset only prefills the custom-provider form below (name/type/endpoint/
// models/vision flags) — keys stay in localStorage exactly as before.
const MODELSDEV_URL = "https://models.dev/api.json";
const MODELSDEV_CACHE_KEY = STORAGE_PREFIX + "modelsDevPresetsV1";
const MODELSDEV_TTL = 24 * 60 * 60 * 1000;
const MD_OPENAI_NPM = new Set(["@ai-sdk/openai", "@ai-sdk/openai-compatible", "@openrouter/ai-sdk-provider", "merge-gateway-ai-sdk-provider", "kiro-acp-ai-provider"]);
const MD_ANTHROPIC_NPM = new Set(["@ai-sdk/anthropic"]);
let MODELSDEV_PRESETS = [];
let _presetMeta = {};
function mdNormalizeBaseUrl(raw) {
  let u = String(raw || "").trim();
  while (u.endsWith("/")) u = u.slice(0, -1);
  if (u.endsWith("/chat/completions")) u = u.slice(0, -"/chat/completions".length);
  return u;
}
function mdRoute(npm, api) {
  const baseUrl = mdNormalizeBaseUrl(api);
  if (baseUrl.includes("${")) return null;
  if (MD_ANTHROPIC_NPM.has(npm)) return { type: "anthropic", baseUrl: baseUrl || "https://api.anthropic.com/v1" };
  if (!MD_OPENAI_NPM.has(npm)) return null;
  if (!baseUrl && npm !== "@ai-sdk/openai") return null;
  return { type: "openai", baseUrl: baseUrl || "https://api.openai.com/v1" };
}
function parseModelsDev(data) {
  const out = [];
  if (!data || typeof data !== "object") return out;
  for (const [pid, p] of Object.entries(data)) {
    if (!p || typeof p !== "object") continue;
    const models = [];
    for (const [mid, m] of Object.entries(p.models || {})) {
      if (!m || typeof m !== "object") continue;
      const ov = (m.provider && typeof m.provider === "object") ? m.provider : {};
      const npm = typeof ov.npm === "string" && ov.npm ? ov.npm : p.npm;
      const api = typeof ov.api === "string" && ov.api ? ov.api : p.api;
      const route = mdRoute(npm, api);
      if (!route) continue;
      const modalities = (m.modalities && Array.isArray(m.modalities.input)) ? m.modalities.input : [];
      models.push({
        id: mid,
        label: (typeof m.name === "string" && m.name.trim()) ? m.name.trim() : mid,
        type: route.type,
        baseUrl: route.baseUrl,
        vision: modalities.includes("image"),
        ctx: (m.limit && Number(m.limit.context)) || 0,
        toolCall: m.tool_call === true,
        reasoning: m.reasoning === true,
      });
    }
    if (!models.length) continue;
    models.sort((a, b) => a.id.localeCompare(b.id));
    out.push({ id: pid, name: (typeof p.name === "string" && p.name.trim()) ? p.name.trim() : pid, models });
  }
  out.sort((a, b) => a.name.localeCompare(b.name));
  return out;
}
function loadModelsDevCache() {
  try {
    const raw = JSON.parse(localStorage.getItem(MODELSDEV_CACHE_KEY) || "null");
    if (raw && Array.isArray(raw.presets) && raw.at && Date.now() - raw.at < MODELSDEV_TTL) return raw.presets;
  } catch (e) {}
  return null;
}
async function loadModelsDevPresets(force) {
  if (!force) {
    const cached = loadModelsDevCache();
    if (cached) { MODELSDEV_PRESETS = cached; return cached; }
  }
  const res = await fetch(MODELSDEV_URL, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error("HTTP " + res.status);
  const presets = parseModelsDev(await res.json());
  MODELSDEV_PRESETS = presets;
  try { localStorage.setItem(MODELSDEV_CACHE_KEY, JSON.stringify({ at: Date.now(), presets })); } catch (e) {}
  return presets;
}
function fillPresetSelect() {
  const sel = $("#presetProvider");
  if (!sel) return;
  sel.innerHTML = "";
  const ph = document.createElement("option");
  ph.value = "";
  ph.textContent = MODELSDEV_PRESETS.length ? ("Preset বেছে নিন (" + MODELSDEV_PRESETS.length + " providers)") : "Preset নেই — Refresh চাপুন";
  sel.appendChild(ph);
  MODELSDEV_PRESETS.forEach((p) => {
    const o = document.createElement("option");
    o.value = p.id;
    o.textContent = p.name + " (" + p.models.length + ")";
    sel.appendChild(o);
  });
}
async function refreshPresetSelect(force) {
  const status = $("#presetStatus");
  try {
    await loadModelsDevPresets(force);
    fillPresetSelect();
    if (status) status.textContent = MODELSDEV_PRESETS.length + " preset providers · " +
      MODELSDEV_PRESETS.reduce((n, p) => n + p.models.length, 0) +
      " models (models.dev, cached on this device). Picking one fills the form below; you still add your own API key.";
  } catch (e) {
    if (status) status.textContent = "Preset catalog লোড হয়নি (" + ((e && e.message) || e) + ") — আবার Refresh চাপুন।";
  }
}
function applyPreset(id) {
  const preset = MODELSDEV_PRESETS.find((p) => p.id === id);
  if (!preset) return;
  const first = preset.models[0] || {};
  $("#cpName").value = preset.name;
  $("#cpType").value = first.type === "anthropic" ? "anthropic" : "openai";
  $("#cpEndpoint").value = first.baseUrl || "";
  $("#cpModels").value = preset.models.map((m) => m.id).join(", ");
  const ctxs = preset.models.map((m) => m.ctx).filter(Boolean);
  $("#cpCtx").value = ctxs.length ? Math.max(...ctxs) : "";
  const authSel = $("#cpAuth");
  if (authSel) authSel.value = first.type === "anthropic" ? "x-api-key" : "bearer";
  _presetMeta = {};
  preset.models.forEach((m) => { _presetMeta[m.id] = m; });
  const st = $("#cpStatus");
  if (st) st.textContent = "✓ " + preset.name + " preset বসানো হয়েছে — API key দিয়ে Add provider চাপুন।";
}

function renderProviderList() {  const list = $("#providerList");
  list.innerHTML = "";
  CUSTOM_PROVIDERS.forEach((cp, idx) => {
    const div = document.createElement("div");
    div.className = "provider-item";
    div.innerHTML = `<span>${escapeHtml(cp.label)} <small class="muted">(${cp.type})</small></span><button class="secondary-btn small" data-idx="${idx}">Delete</button>`;
    div.querySelector("button").addEventListener("click", async () => {
      if (!confirm("এই custom provider-টি মুছে ফেলবেন?\n\n(Delete this custom provider?)")) return;
      const wasActive = state.provider === cp.id;
      if (wasActive && state.current && state.current.messages.length) { try { await saveConv(state.current); } catch (e) {} }
      CUSTOM_PROVIDERS.splice(idx, 1);
      localStorage.setItem(CUSTOM_PROVIDERS_KEY, JSON.stringify(CUSTOM_PROVIDERS));
      // Drop the provider's saved key too — otherwise it lingers in the vault
      // with no provider left to use it.
      if (state.apiKeys && state.apiKeys[cp.id]) {
        delete state.apiKeys[cp.id];
        localStorage.setItem(APIKEYS_KEY, JSON.stringify(state.apiKeys));
      }
      if (wasActive) {
        const fallback = Object.keys(BUILTIN_PROVIDERS)[0];
        state.provider = fallback;
        state.model = getProviderModels(fallback)[0]?.id || "";
        localStorage.setItem(PROVIDER_KEY, state.provider);
        localStorage.setItem(MODEL_KEY, state.model);
        // Keep the open conversation: history is device-wide, so deleting a
        // provider must not throw the chat away.
        if (state.current) { state.current.provider = state.provider; state.current.model = state.model; }
        loadEvolutions().catch(() => {});
        updateApiKeyRow();
      }
      renderProviderList();
      populateProviders();
      populateModels();
    });
    list.appendChild(div);
  });
  if (!CUSTOM_PROVIDERS.length) list.innerHTML = '<p class="muted">No custom providers yet.</p>';
}

// ---------- Events ----------
// One failing panel must never block a whole modal. The modal is shown
// FIRST, then each render runs isolated in its own try/catch. (Inside the
// Android app, Settings once refused to open because renderNativeHub threw
// a ReferenceError before `display = flex` was reached.)
function runSafely(fn, label) {
  try {
    return fn();
  } catch (e) {
    console.warn("[panel] " + (label || "render") + " failed:", e);
    return undefined;
  }
}
function openModal(id, renders) {
  const modal = $("#" + id);
  if (!modal) return false;
  modal.style.display = "flex";
  (renders || []).forEach((render, index) => runSafely(render, id + "#" + index));
  return true;
}
function wireEvents() {
  // mobile sidebar drawer
  const sidebar = $("#sidebar");
  const overlay = $("#overlay");
  const hamburger = $("#hamburgerBtn");
  function closeSidebar() { sidebar.classList.remove("open"); overlay.classList.remove("show"); }
  function openSidebar() { sidebar.classList.add("open"); overlay.classList.add("show"); }
  if (hamburger) hamburger.addEventListener("click", openSidebar);
  if (overlay) overlay.addEventListener("click", closeSidebar);
  window.addEventListener("resize", () => { if (window.innerWidth > 768) closeSidebar(); });
  convListEl.addEventListener("click", (e) => {
    // rename/delete buttons keep the sidebar open so the prompt/confirm is visible
    if (e.target.closest(".rename") || e.target.closest(".del")) return;
    if (window.innerWidth <= 768) closeSidebar();
  });
  $("#newChatBtn").addEventListener("click", () => { if (state.sending) return; newConversation(true); clearAttachment(); if (window.innerWidth <= 768) closeSidebar(); });

  // (PIN lock removed — history is scoped per browser + API key)

  // Accounts removed: no sign-in / sign-out buttons.

  $("#closeSettingsBtn").addEventListener("click", () => { $("#settingsModal").style.display = "none"; });
  $("#saveSettingsBtn").addEventListener("click", () => { saveSettings(); $("#settingsModal").style.display = "none"; });
  $("#temperature").addEventListener("input", (e) => { $("#tempVal").textContent = e.target.value; });

  $("#providersBtn").addEventListener("click", () => { closeSidebar(); openModal("providersModal", [renderProviderList]); });
  // "Free Private AI" is a plain link to https://duck.ai/ (opens in a new tab).
  // Just tuck the mobile drawer away; never prevent the navigation itself.
  const freePrivateAiBtn = $("#freePrivateAiBtn");
  if (freePrivateAiBtn) freePrivateAiBtn.addEventListener("click", () => { if (window.innerWidth <= 768) closeSidebar(); });
  $("#closeProvidersBtn").addEventListener("click", () => { $("#providersModal").style.display = "none"; });
  $("#developerBtn").addEventListener("click", () => { closeSidebar(); openModal("developerModal"); });
  // Never let an update-path rejection escape as an unhandled error.
  $("#reloadUpdateBtn").addEventListener("click", () => { applyUpdateAndReload().catch((e) => console.warn("[update]", e)); });
  const skillsListEl = $("#skillsList");
  if (skillsListEl) skillsListEl.addEventListener("click", (e) => {
    const b = e.target.closest ? e.target.closest("[data-skill-toggle]") : null;
    if (b) toggleSkill(b.dataset.skillToggle);
  });
  const skillsSearchEl = $("#skillsSearch");
  if (skillsSearchEl) skillsSearchEl.addEventListener("input", () => renderSkillsMarket());
  const skillsLiveBtn = $("#skillsLiveBtn");
  if (skillsLiveBtn) skillsLiveBtn.addEventListener("click", () => { pullLiveSkillCatalogs().catch(() => {}); });
  const skillsImportBtn = $("#skillsImportBtn");
  if (skillsImportBtn) skillsImportBtn.addEventListener("click", () => importSkillFromUrl(($("#skillsImportUrl") || {}).value));
  $("#installAppBtn").addEventListener("click", installApp);
  const personaSelect = $("#personaSelect");
  if (personaSelect) {
    try { personaSelect.value = localStorage.getItem("tanzirai:persona") || ""; } catch (e) {}
    personaSelect.addEventListener("change", () => {
      try { localStorage.setItem("tanzirai:persona", personaSelect.value || ""); } catch (e) {}
    });
  }
  const presetSelect = $("#presetProvider");
  if (presetSelect) {
    presetSelect.addEventListener("change", () => applyPreset(presetSelect.value));
    fillPresetSelect();
    refreshPresetSelect(false).catch(() => {});
  }
  const presetRefreshBtn = $("#presetRefreshBtn");
  if (presetRefreshBtn) presetRefreshBtn.addEventListener("click", () => refreshPresetSelect(true));
  $("#dismissUpdateBtn").addEventListener("click", () => {
    const version = (($("#updateVersion")?.textContent || "").replace(/^v/, "")) || updateDismissedVersion;
    if (isNativeApp() && nativeUpdate.busy) {
      // × while downloading = cancel the download (partial file kept, so
      // Resume can continue later). Do NOT persist dismissal here: the next
      // update check re-offers the toast with Resume instead of hiding all.
      nativeUpdate.cancelled = true;
      const plugin = nativeInstallerPlugin();
      if (plugin && plugin.cancelDownload) { try { plugin.cancelDownload({ fileName: NATIVE_APK_FILE }); } catch (e) {} }
      hideUpdateToast();
      return;
    }
    nativeUpdate.cancelled = true;
    updateDismissedVersion = version;
    try { if (updateDismissedVersion) localStorage.setItem(UPDATE_DISMISS_KEY, updateDismissedVersion); } catch (e) {}
    hideUpdateToast();
  });
  document.querySelectorAll("[data-close]").forEach((btn) => {
    btn.addEventListener("click", () => { const m = $("#" + btn.dataset.close); if (m) m.style.display = "none"; });
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    $("#settingsModal").style.display = "none";
    $("#providersModal").style.display = "none";
    $("#developerModal").style.display = "none";
    closeSidebar();
  });
  $("#addProviderBtn").addEventListener("click", async () => {
    const name = $("#cpName").value.trim();
    const type = $("#cpType").value;
    const endpoint = normalizeCustomEndpoint($("#cpEndpoint").value, type);
    if (!name || !endpoint) { alert("Name and Base URL are required."); return; }
    const ctx = parseInt($("#cpCtx").value, 10) || 0;
    const models = $("#cpModels").value.split(/[,\n]/).map((s) => s.trim()).filter(Boolean)
      .map((id) => { const pm = _presetMeta[id]; return { id, label: (pm && pm.label) || id, ...((ctx || (pm && pm.ctx)) ? { ctx: ctx || pm.ctx } : {}), ...(pm && pm.vision ? { vision: true } : {}) }; });
    const cp = {
      id: "custom_" + Date.now().toString(36),
      label: name,
      type,
      needsKey: $("#cpAuth").value !== "none",
      auth: $("#cpAuth").value,
      endpoint,
      defaultCtx: ctx || 32000,
      models,
      hint: "Custom provider",
    };
    const key = $("#cpKey").value.trim();
    // persist the current chat under the OLD provider scope first
    if (state.current && state.current.messages.length) { try { await saveConv(state.current); } catch(e){} }
    if (key) saveApiKey(cp.id, key);
    CUSTOM_PROVIDERS.push(cp);
    localStorage.setItem(CUSTOM_PROVIDERS_KEY, JSON.stringify(CUSTOM_PROVIDERS));
    renderProviderList();
    populateProviders();
    state.provider = cp.id;
    providerSelect.value = cp.id;
    populateModels();
    updateApiKeyRow();
    if (state.current) { state.current.provider = state.provider; state.current.model = state.model; }
    loadEvolutions().catch(() => {});
    // reset form
    $("#cpName").value = ""; $("#cpEndpoint").value = ""; $("#cpModels").value = ""; $("#cpKey").value = ""; $("#cpCtx").value = "";
    const cpStatus = $("#cpStatus"); if (cpStatus) cpStatus.textContent = "";
  });

  providerSelect.addEventListener("change", async () => {
    // Switching provider while an answer is still streaming would keep the
    // old generation writing into the chat: stop it first. The chat itself
    // stays open — only the engine changes, so a conversation can continue
    // from offline AI to any online model (and back).
    if (state.sending && state.abortController) { try { state.abortController.abort(); } catch (e) {} }
    if (state.current && state.current.messages.length) { try { await saveConv(state.current); } catch(e){} }
    state.provider = providerSelect.value;
    const p = allProviders()[state.provider];
    // Keep the selected model only if the new provider actually offers it;
    // otherwise fall back to that provider's first model. This prevents a
    // native model id from being sent to an online endpoint after a switch.
    const models = getProviderModels(state.provider);
    if (!models.some((m) => m.id === state.model)) state.model = (models[0] && models[0].id) || "";
    populateModels();
    localStorage.setItem(PROVIDER_KEY, state.provider);
    localStorage.setItem(MODEL_KEY, state.model);
    updateApiKeyRow();
    // The history scope is device-wide now, so keep the same chat and index.
    if (state.current) { state.current.provider = state.provider; state.current.model = state.model; }
    renderStats();
    updateStatus();
    // Live model list (cached for 6h, refreshed in background)
    if (liveSyncSupported(p)) fetchProviderLiveModels(state.provider);
  });
  // Both model boxes share one selection: picking in either sets the model
  // and parks the other box at its placeholder.
  const syncBoxSelection = (sourceSel, otherSel, sourceBox, otherBox) => {
    if (otherSel) otherSel.selectedIndex = 0; // placeholder option
    state.model = currentModel();
    if (state.current) state.current.model = state.model;
    localStorage.setItem(MODEL_KEY, state.model);
    sourceBox.classList.add("active"); sourceBox.classList.remove("dormant");
    otherBox.classList.add("dormant"); otherBox.classList.remove("active");
    renderStats();
  };
  modelSelect.addEventListener("change", () => syncBoxSelection(modelSelect, $("#paidModelSelect"), $("#freeModelBox"), $("#paidModelBox")));
  const paidSelect = $("#paidModelSelect");
  if (paidSelect) paidSelect.addEventListener("change", () => syncBoxSelection(paidSelect, modelSelect, $("#paidModelBox"), $("#freeModelBox")));
  $("#toggleCustomModel").addEventListener("click", () => toggleCustomModel());
  const offlineShowAll = $("#offlineHubShowAll");
  if (offlineShowAll) offlineShowAll.addEventListener("change", () => renderOfflineHub());
  const nativeTestBtn = $("#nativeTestBtn");
  if (nativeTestBtn) nativeTestBtn.addEventListener("click", () => nativeSelfTest());
  const nativeRefreshBtn = $("#nativeRefreshBtn");
  if (nativeRefreshBtn) nativeRefreshBtn.addEventListener("click", () => refreshNativeHub());
  const nativeSearch = $("#nativeSearch");
  if (nativeSearch) nativeSearch.addEventListener("input", () => renderNativeHub());
  const nativeImportBtn = $("#nativeImportBtn");
  if (nativeImportBtn) nativeImportBtn.addEventListener("click", () => importNativeModel());
  const cpLoadModelsBtn = $("#cpLoadModelsBtn");
  if (cpLoadModelsBtn) cpLoadModelsBtn.addEventListener("click", loadCustomModels);
  const cpTestBtn = $("#cpTestBtn");
  if (cpTestBtn) cpTestBtn.addEventListener("click", testCustomConnection);
  const compactRange = $("#autoCompactAt");
  if (compactRange) compactRange.addEventListener("input", (e) => { $("#autoCompactVal").textContent = e.target.value + "%"; });
  const rateRange = $("#speechRate");
  if (rateRange) rateRange.addEventListener("input", (e) => { $("#speechRateVal").textContent = Number(e.target.value).toFixed(1) + "×"; });
  const pitchRange = $("#speechPitch");
  if (pitchRange) pitchRange.addEventListener("input", (e) => { $("#speechPitchVal").textContent = Number(e.target.value).toFixed(1); });
  const voiceTestBtn = $("#voiceTestBtn");
  if (voiceTestBtn) voiceTestBtn.addEventListener("click", () => {
    saveSettings();
    speakText("আসসালামু আলাইকুম। আমি Mr.Robot — বাংলা এবং English দুটোই বলতে পারি।", null);
  });
  if (window.speechSynthesis) window.speechSynthesis.onvoiceschanged = populateVoiceSelect;
  const statsBtn = $("#statsBtn");
  const settingsRenders = () => [renderConnectionList, renderStats, maybeRenderOfflineHub, renderSkillsMarket];
  if (statsBtn) statsBtn.addEventListener("click", () => { openModal("settingsModal", settingsRenders()); });
  // Always-visible key setup entry: opens Settings straight at the connections.
  const keyTopBtn = $("#apiKeyBtnTop");
  if (keyTopBtn) keyTopBtn.addEventListener("click", () => {
    openModal("settingsModal", settingsRenders());
    requestAnimationFrame(() => {
      const target = $("#connDivider") || $("#connectionList");
      if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });

  const refreshModelsBtn = $("#refreshModelsBtn");
  if (refreshModelsBtn) refreshModelsBtn.addEventListener("click", () => fetchProviderLiveModels(state.provider, { force: true }));

  // API keys are managed from Settings (API keys & connections) only.
  // Per-provider key entry in the topbar (current provider only) + Settings
  // list (all providers). Both go through saveProviderKey.
  const saveApiKeyBtn = $("#saveApiKeyBtn");
  if (saveApiKeyBtn) saveApiKeyBtn.addEventListener("click", () => saveProviderKey(state.provider, $("#apiKeyInput").value.trim()));
  const apiKeyInput = $("#apiKeyInput");
  if (apiKeyInput) apiKeyInput.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); saveProviderKey(state.provider, apiKeyInput.value.trim()); } });
  if (apiKeyInput) apiKeyInput.addEventListener("input", () => {
    const toggleBtn = $("#toggleKeyVisibility");
    if (toggleBtn) toggleBtn.style.display = apiKeyInput.value ? "inline-flex" : "none";
  });
  const toggleKeyVisibility = $("#toggleKeyVisibility");
  if (toggleKeyVisibility) toggleKeyVisibility.addEventListener("click", () => {
    const input = $("#apiKeyInput");
    if (!input) return;
    const show = input.type === "password";
    input.type = show ? "text" : "password";
    toggleKeyVisibility.textContent = show ? "🙈" : "👁";
    toggleKeyVisibility.title = show ? "Hide key" : "Show key";
    toggleKeyVisibility.setAttribute("aria-label", (show ? "🙈 Hide key" : "👁 Show key"));
  });
  const clearApiKeyBtn = $("#clearApiKeyBtn");
  if (clearApiKeyBtn) clearApiKeyBtn.addEventListener("click", () => {
    if (!confirm("এই provider-এর সেভ করা API key মুছে ফেলবেন? (Remove the saved key?)")) return;
    saveProviderKey(state.provider, "");
  });
  $("#settingsBtn").addEventListener("click", () => {
    closeSidebar();
    openModal("settingsModal", settingsRenders());
    requestAnimationFrame(() => {
      const target = $("#connDivider") || $("#connectionList");
      if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });

  $("#composer").addEventListener("submit", (e) => { e.preventDefault(); sendMessage(); });
  $("#sendBtn").addEventListener("click", (e) => { e.preventDefault(); sendMessage(); });
  $("#fileInput").addEventListener("change", (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const isImage = (file.type || "").startsWith("image/");
    const isText = (file.type || "").startsWith("text/") || /\.(txt|md|markdown|json|csv|tsv|js|mjs|ts|jsx|tsx|html|css|xml|yml|yaml|log|py|java|c|cpp|h|cs|go|rs|php|rb|sh|ps1|ini|conf|env)$/i.test(file.name || "");
    if (!isImage && !isText) {
      alert("This provider can only read images and text-based files.");
      e.target.value = "";
      return;
    }
    const provider = allProviders()[state.provider];
    if (isImage && providerSupportsImages(provider) === false && !nativeProviderAllowsImages(provider)) {
      alert(provider.label + " ছবি পড়তে পারে না।\n\nছবিটা সরিয়ে টেক্সটে লিখুন, অথবা Google Gemini / OpenAI বেছে নিন।");
      e.target.value = "";
      return;
    }
    if (isImage && modelSupportsImages(provider, currentModel()) === false && !nativeProviderAllowsImages(provider)) {
      const alt = firstVisionModelId(provider);
      const currentLabel = friendlyModelName(provider, currentModel());
      if (!alt) {
        alert(currentLabel + " মডেলটি ছবি পড়তে পারে না।\n\nঅন্য কোনো ভিশন-সাপোর্টেড মডেল বা প্রোভাইডার বেছে নিন।");
        e.target.value = "";
        return;
      }
      const ok = confirm(currentLabel + " মডেলটি ছবি পড়তে পারে না।\n\n" + friendlyModelName(provider, alt) + " মডেলে সুইচ করে ছবিটা অ্যাটাচ করবেন?");
      if (!ok) { e.target.value = ""; return; }
      state.model = alt;
      populateModels();
      modelSelect.value = alt;
      localStorage.setItem(MODEL_KEY, alt);
      updateStatus();
    }
    state.pendingAttachment = file;
    renderAttachmentPreview(file);
    e.target.value = "";
  });
  // Enter sends, but never while an IME is composing (Bengali Avro/Ridmik and
  // other input methods use Enter to confirm a candidate).
  inputEl.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || e.shiftKey) return;
    if (e.isComposing || e.keyCode === 229) return;
    e.preventDefault();
    sendMessage();
  });
  inputEl.addEventListener("input", () => { inputEl.style.height = "auto"; inputEl.style.height = Math.min(inputEl.scrollHeight, 160) + "px"; updateMicTitle(); });
  initVoiceInput();


  // welcome suggestions + copy assistant response
  messagesEl.addEventListener("click", async (e) => {
    const suggestion = e.target.closest(".suggestion");
    if (suggestion) {
      inputEl.value = suggestion.dataset.prompt || suggestion.textContent.replace("↗", "").trim();
      inputEl.focus();
      inputEl.dispatchEvent(new Event("input"));
      return;
    }
    const copyBtn = e.target.closest(".copy-btn");
    if (!copyBtn) return;
    const content = copyBtn.closest(".msg")?.querySelector(".content");
    if (!content) return;
    try {
      await navigator.clipboard.writeText(content.innerText.trim());
      const prev = copyBtn.textContent;
      copyBtn.textContent = "Copied";
      setTimeout(() => { copyBtn.textContent = prev; }, 1400);
    } catch (err) {
      copyBtn.textContent = "Failed";
      setTimeout(() => { copyBtn.textContent = "Copy"; }, 1400);
    }
  });

  $("#stopBtn").addEventListener("click", () => { if (state.abortController) state.abortController.abort(); });
}

// ---------- Voice input (browser speech recognition) ----------
// The 🎤 button in the composer turns speech into text. Works in Chrome,
// Edge, and most Android browsers; iOS Safari supports it from 14.5+ behind
// the webkit prefix. If the browser has no recogniser we say so clearly
// instead of failing silently.
// Language is auto-detected from what you type / your recent messages / the
// browser language. There is no manual picker: whichever script dominates the
// text wins, so an English reply that merely contains “তানজীর” stays English.
function detectLanguageFromText(text) {
  const s = String(text || "");
  const count = (re) => (s.match(re) || []).length;
  const bengali = count(/[\u0980-\u09FF]/g);
  const devanagari = count(/[\u0900-\u097F]/g);
  const arabic = count(/[\u0600-\u06FF]/g);
  const han = count(/[\u4E00-\u9FFF]/g);
  const kana = count(/[\u3040-\u30FF]/g);
  const hangul = count(/[\uAC00-\uD7AF]/g);
  const cyrillic = count(/[\u0400-\u04FF]/g);
  const thai = count(/[\u0E00-\u0E7F]/g);
  const latin = count(/[A-Za-z]/g);
  const max = Math.max(bengali, devanagari, arabic, han, kana, hangul, cyrillic, thai, latin);
  if (max < 2) return "";
  if (bengali === max) return "bn-BD";
  if (devanagari === max) return "hi-IN";
  if (arabic === max) {
    // Urdu-only letters distinguish اردو from العربية.
    return /[\u0679\u0688\u0691\u06BA\u06D2]/.test(s) ? "ur-PK" : "ar-SA";
  }
  if (kana > 0 && kana >= max) return "ja-JP";
  if (han === max) return "zh-CN";
  if (hangul === max) return "ko-KR";
  if (cyrillic === max) return "ru-RU";
  if (thai === max) return "th-TH";
  if (latin === max) return "en-US";
  return "";
}
function resolveSpeechLang() {
  const typed = detectLanguageFromText(inputEl.value);
  if (typed) return typed;
  if (state.current && Array.isArray(state.current.messages)) {
    const recent = state.current.messages.filter((m) => m.role === "user").slice(-3).reverse();
    for (const msg of recent) {
      const text = typeof msg.content === "string"
        ? msg.content
        : (Array.isArray(msg.content) ? msg.content.map((p) => (p && p.text) || "").join(" ") : "");
      const detected = detectLanguageFromText(text);
      if (detected) return detected;
    }
  }
  const nav = String(navigator.language || "en-US");
  const base = nav.split("-")[0].toLowerCase();
  const byBase = { bn: "bn-BD", hi: "hi-IN", ur: "ur-PK", ar: "ar-SA", zh: "zh-CN", ja: "ja-JP", ko: "ko-KR", ru: "ru-RU", th: "th-TH", en: nav };
  return byBase[base] || "en-US";
}
let _recognition = null;
let _listening = false;
let _voiceBaseText = "";
function initVoiceInput() {
  const btn = $("#micBtn");
  if (!btn) return;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    btn.addEventListener("click", () => {
      alert("এই ব্রাউজারে ভয়েস ইনপুট সমর্থিত নয়।\n\nChrome / Edge / Android Chrome ব্যবহার করুন, অথবা কীবোর্ডের 🎤 বাটন দিয়ে লিখুন।");
    });
    btn.classList.add("unsupported");
    btn.title = "Voice input is not supported in this browser";
    return;
  }
  updateMicTitle();
  const resetBtn = () => {
    _listening = false;
    _recognition = null;
    btn.classList.remove("listening");
    btn.setAttribute("aria-pressed", "false");
    updateMicTitle();
  };
  btn.addEventListener("click", () => {
    if (_listening && _recognition) {
      try { _recognition.stop(); } catch (e) {}
      return;
    }
    // Chrome throws "already started" when a recogniser is reused; create one
    // per session instead.
    let rec;
    try { rec = new SR(); } catch (e) { alert("ভয়েস ইনপুট চালু করা যায়নি: " + (e?.message || e)); return; }
    rec.lang = resolveSpeechLang();
    rec.continuous = false;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    _voiceBaseText = inputEl.value.trim();
    let finalText = "";
    rec.onstart = () => {
      _listening = true;
      btn.classList.add("listening");
      btn.setAttribute("aria-pressed", "true");
      btn.title = "শুনছি… থামাতে আবার চাপুন / Listening… tap to stop";
    };
    rec.onresult = (event) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) finalText += result[0].transcript;
        else interim += result[0].transcript;
      }
      const combined = (finalText + (interim ? " " + interim : "")).trim();
      inputEl.value = (_voiceBaseText ? _voiceBaseText + " " : "") + combined;
      inputEl.dispatchEvent(new Event("input"));
      updateMicTitle();
    };
    rec.onerror = (event) => {
      const code = event.error || "unknown";
      if (code === "not-allowed" || code === "service-not-allowed") {
        alert("মাইক্রোফোনের অনুমতি দিন (ব্রাউজার address bar-এর 🔒/🎤 আইকন) — তারপর আবার চেষ্টা করুন।");
      } else if (code === "language-not-supported") {
        alert("এই ভাষায় ভয়েস রিকগনিশন সাপোর্ট করছে না।\n\nভাষা অটো-ডিটেক্ট হয় (আপনি যে ভাষায় লিখছেন/বলছেন)। অন্য ভাষায় লিখে আবার চেষ্টা করুন, অথবা Chrome / Edge আপডেট করুন।");
      } else if (code === "audio-capture") {
        alert("কোনো মাইক্রোফোন পাওয়া যায়নি — ডিভাইসে মাইক আছে কি না দেখুন।");
      } else if (code !== "aborted" && code !== "no-speech") {
        console.warn("Speech recognition error:", code);
      }
    };
    rec.onend = () => {
      resetBtn();
      inputEl.focus();
    };
    _recognition = rec;
    try { rec.start(); }
    catch (e) { resetBtn(); console.warn("Could not start speech recognition:", e); }
  });
}

// ---------- Voice output (browser speech synthesis) ----------
// Chrome truncates very long utterances, so text is split into sentence-sized
// chunks and queued. Tapping Speak again stops playback. The implementation is
// deliberately defensive: mobile browsers sometimes ignore the first speak()
// call, keep `onend` from firing, or leave a stale "speaking" button behind.
let _speechActiveBtn = null;
let _speechToken = 0;
let _speechGuard = null;
let _speechHintShown = false;
// SpeechSynthesisUtterance objects must stay referenced until they finish —
// some browsers garbage-collect a local utterance and the audio never plays.
let _speechKeepAlive = [];
function showSpeakHint() {
  if (document.querySelector(".speak-hint")) return;
  const hint = document.createElement("div");
  hint.className = "speak-hint";
  hint.setAttribute("role", "status");
  hint.innerHTML = "🔇 শব্দ শুনছেন না? ফোন/পিসির <b>মিডিয়া ভলিউম</b> বাড়ান, <b>Silent mode</b> বন্ধ করুন, অথবা Chrome / Edge ব্যবহার করুন।";
  document.body.appendChild(hint);
  setTimeout(() => hint.remove(), 8000);
}
function splitForSpeech(text) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const LIMIT = 180;
  if (clean.length <= LIMIT) return [clean];
  // Split at sentence boundaries (Bangla "।", Latin ".!?") and pack whole
  // sentences. Never cut inside a word: a Bengali word with conjuncts or a
  // vowel sign must reach the TTS engine in one piece, otherwise it is read as
  // a different/broken word or switches language mid-word.
  const sentences = clean.match(/[^.!?।]+[.!?।]*/g) || [clean];
  const out = [];
  let buffer = "";
  const flush = () => { if (buffer.trim()) out.push(buffer.trim()); buffer = ""; };
  sentences.forEach((sentence) => {
    const s = sentence.trim();
    if (!s) return;
    if ((buffer + " " + s).trim().length > LIMIT) {
      flush();
      if (s.length > LIMIT) {
        // Long sentence: pack whole words only.
        let line = "";
        s.split(/\s+/).forEach((word) => {
          if (line && (line + " " + word).length > LIMIT) { out.push(line); line = word; }
          else line = line ? line + " " + word : word;
        });
        buffer = line;
      } else {
        buffer = s;
      }
    } else {
      buffer = buffer ? buffer + " " + s : s;
    }
  });
  flush();
  return out;
}
function speechVoices() {
  try { return (window.speechSynthesis && window.speechSynthesis.getVoices()) || []; } catch (e) { return []; }
}
// The Android WebView has no window.speechSynthesis at all, so inside the APK
// the NativeTts plugin speaks through the phone's Text-to-speech engine.
let _nativeTtsVoices = [];
let _nativeTtsBound = false;
let _nativeVoiceTries = 0;
function nativeTtsPlugin() {
  const cap = typeof window !== "undefined" ? window.Capacitor : null;
  if (!cap || typeof cap.isNativePlatform !== "function" || !cap.isNativePlatform()) return null;
  const plugin = cap.Plugins && cap.Plugins.NativeTts;
  return plugin && typeof plugin.speak === "function" ? plugin : null;
}
function bindNativeTtsEvents(plugin) {
  if (_nativeTtsBound || !plugin || typeof plugin.addListener !== "function") return;
  _nativeTtsBound = true;
  try {
    // addListener returns a handle (or a promise, depending on the Capacitor
    // version) — never assume it is a promise.
    Promise.resolve(plugin.addListener("ttsDone", () => {
      const active = _speechActiveBtn;
      _speechActiveBtn = null;
      restoreSpeechBtn(active);
    })).catch(() => {});
  } catch (e) {}
}
function renderVoiceSelect(voices) {
  const sel = $("#voiceSelect");
  if (!sel) return;
  const current = state.settings.speechVoice || "";
  sel.innerHTML = "";
  const auto = document.createElement("option");
  auto.value = "";
  auto.textContent = "Auto (best for language)";
  sel.appendChild(auto);
  // Bangla voices first, then the rest alphabetically.
  const sorted = voices.slice().sort((a, b) => {
    const ab = /^bn/i.test(a.lang) ? 0 : 1;
    const bb = /^bn/i.test(b.lang) ? 0 : 1;
    if (ab !== bb) return ab - bb;
    return String(a.name).localeCompare(String(b.name));
  });
  sorted.forEach((v) => {
    const opt = document.createElement("option");
    opt.value = v.voiceURI;
    opt.textContent = v.name + " · " + v.lang + (v.localService ? "" : " (network)");
    sel.appendChild(opt);
  });
  sel.value = current && voices.some((v) => v.voiceURI === current) ? current : "";
}
// Settings → Voice output: the user can pick the exact system voice and tune
// speed/pitch instead of being stuck with whatever the engine picks.
function populateVoiceSelect() {
  const nativeTts = nativeTtsPlugin();
  if (nativeTts) {
    bindNativeTtsEvents(nativeTts);
    nativeTts.info().then((info) => {
      // TextToSpeech initialises asynchronously; retry briefly, then explain.
      if (!info || !info.ready) {
        if (_nativeVoiceTries++ < 10) setTimeout(populateVoiceSelect, 600);
        else {
          const status = $("#voiceStatus");
          if (status) status.textContent = "ফোনে Text-to-speech engine পাওয়া যায়নি — Settings → Text-to-speech থেকে একটি engine চালু করুন।";
        }
        return;
      }
      _nativeTtsVoices = (info.voices || []).map((v) => ({
        voiceURI: v.name, name: v.name, lang: v.lang || "", localService: !v.networkRequired,
      }));
      _nativeVoiceTries = 0;
      renderVoiceSelect(_nativeTtsVoices);
      const status = $("#voiceStatus");
      if (status) {
        const bn = _nativeTtsVoices.filter((v) => /^bn/i.test(v.lang));
        status.textContent = bn.length
          ? "বাংলা voice পাওয়া গেছে: " + bn.map((v) => v.name).join(", ")
          : "বাংলা voice পাওয়া যায়নি — ফোনের Settings → Text-to-speech → Google Speech Services-এ বাংলা ইনস্টল করুন, নাহলে বাংলা লেখা ভুল উচ্চারণে পড়া হবে।";
      }
    }).catch(() => {});
    return;
  }
  const voices = speechVoices();
  renderVoiceSelect(voices);
  const status = $("#voiceStatus");
  if (status) {
    const bn = voices.filter((v) => /^bn/i.test(v.lang));
    status.textContent = bn.length
      ? "বাংলা voice পাওয়া গেছে: " + bn.map((v) => v.name).join(", ")
      : "বাংলা voice পাওয়া যায়নি — ফোনের Settings → Text-to-speech → Google Speech Services-এ বাংলা ইনস্টল করুন, নাহলে বাংলা লেখা ভুল উচ্চারণে পড়া হবে।";
  }
}
function preferredSpeechVoice(lang, voices) {
  const wanted = state.settings.speechVoice;
  if (wanted) {
    const match = (voices || []).find((v) => v.voiceURI === wanted);
    if (match) return match;
  }
  return pickSpeechVoice(lang, voices);
}
function speechNum(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}
function pickSpeechVoice(lang, voices) {  const list = voices || (window.speechSynthesis.getVoices() || []);
  const wanted = String(lang || "").toLowerCase();
  const base = wanted.split("-")[0];
  const norm = (v) => String(v.lang || "").replace("_", "-").toLowerCase();
  const exact = list.filter((v) => norm(v) === wanted);
  const sameBase = list.filter((v) => norm(v).startsWith(base + "-") || norm(v) === base);
  // Prefer on-device voices: some Android builds have network voices that
  // report success but produce no sound.
  return exact.find((v) => v.localService) || exact[0]
    || sameBase.find((v) => v.localService) || sameBase[0]
    || null;
}
function detectSpeechLang(text) {
  return detectLanguageFromText(text) || resolveSpeechLang();
}
function restoreSpeechBtn(btn) {
  if (!btn) return;
  btn.classList.remove("speaking");
  if (btn.dataset.originalHtml) btn.innerHTML = btn.dataset.originalHtml;
}
function stopSpeaking() {
  _speechToken++;
  if (_speechGuard) { clearInterval(_speechGuard); _speechGuard = null; }
  _speechKeepAlive = [];
  const nativeTts = nativeTtsPlugin();
  if (nativeTts) {
    try { nativeTts.stop(); } catch (e) {}
  } else {
    try { window.speechSynthesis.cancel(); } catch (e) {}
  }
  if (_speechActiveBtn) { restoreSpeechBtn(_speechActiveBtn); _speechActiveBtn = null; }
}
function speakText(text, btn) {
  const spoken = String(text || "").trim();
  if (!spoken) return;
  const nativeTts = nativeTtsPlugin();
  if (nativeTts) {
    bindNativeTtsEvents(nativeTts);
    if (btn && btn.classList.contains("speaking")) { stopSpeaking(); return; }
    if (_speechActiveBtn) stopSpeaking();
    startSpeakingNative(nativeTts, spoken, btn);
    return;
  }
  const synth = window.speechSynthesis;
  if (!synth || typeof SpeechSynthesisUtterance === "undefined") {
    alert("এই ব্রাউজারে ভয়েস আউটপুট সমর্থিত নয়। Chrome / Edge ব্যবহার করে দেখুন।");
    return;
  }
  // Toggle only when audio is actually playing — a stale `.speaking` class
  // (when Chrome skips onend) must not swallow the user's tap.
  if (btn && btn.classList.contains("speaking") && (synth.speaking || synth.pending)) {
    stopSpeaking();
    return;
  }
  if (synth.speaking || synth.pending) {
    stopSpeaking();
    // Chrome has a cancel → speak race; give the cancel a tick to settle.
    setTimeout(() => startSpeaking(spoken, btn), 80);
  } else {
    startSpeaking(spoken, btn);
  }
}
function startSpeaking(spoken, btn) {
  const synth = window.speechSynthesis;
  const token = ++_speechToken;
  const lang = detectSpeechLang(spoken);
  if (btn) {
    btn.dataset.originalHtml = btn.innerHTML;
    btn.classList.add("speaking");
    btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"></rect></svg><span>Stop</span>';
    _speechActiveBtn = btn;
  }
  const chunks = splitForSpeech(spoken);
  const voices = synth.getVoices() || [];
  const rate = speechNum(state.settings.speechRate, 0.5, 1.5, 1);
  const pitch = speechNum(state.settings.speechPitch, 0.5, 1.5, 1);
  let started = false;
  try { synth.resume(); } catch (e) {}
  try {
    chunks.forEach((chunk, index) => {
      // Per-chunk language: a Bengali sentence stays Bengali and an English
      // word inside it is read by the English voice instead of a wrong one.
      const chunkLang = detectLanguageFromText(chunk) || lang;
      const chunkVoice = preferredSpeechVoice(chunkLang, voices);
      const utterance = new SpeechSynthesisUtterance(chunk);
      utterance.lang = chunkLang;
      if (chunkVoice) utterance.voice = chunkVoice;
      utterance.rate = rate;
      utterance.pitch = pitch;
      utterance.volume = 1;
      utterance.onstart = () => { started = true; };
      utterance.onend = utterance.onerror = () => {
        _speechKeepAlive = _speechKeepAlive.filter((u) => u !== utterance);
      };
      utterance.onerror = (event) => {
        _speechKeepAlive = _speechKeepAlive.filter((u) => u !== utterance);
        const code = event && event.error;
        // Retry without forcing a voice — a missing/remote voice can fail
        // silently on Android while the default voice works.
        if (code === "not-allowed" || code === "audio-busy" || code === "synthesis-failed") {
          try {
            const retry = new SpeechSynthesisUtterance(chunk);
            retry.lang = lang;
            retry.volume = 1;
            retry.rate = rate;
            retry.pitch = pitch;
            retry.onstart = () => { started = true; };
            retry.onend = () => { _speechKeepAlive = _speechKeepAlive.filter((u) => u !== retry); };
            _speechKeepAlive.push(retry);
            synth.speak(retry);
          } catch (e) {}
        }
      };
      if (index === chunks.length - 1) {
        utterance.onend = () => {
          _speechKeepAlive = _speechKeepAlive.filter((u) => u !== utterance);
          if (token !== _speechToken) return;
          const active = _speechActiveBtn;
          _speechActiveBtn = null;
          restoreSpeechBtn(active);
        };
      }
      _speechKeepAlive.push(utterance);
      synth.speak(utterance);
    });
  } catch (e) {
    console.error(e);
    const active = _speechActiveBtn;
    _speechActiveBtn = null;
    restoreSpeechBtn(active);
    alert("ভয়েস আউটপুট চালু করা যায়নি: " + (e?.message || e));
    return;
  }
  // Mobile browsers sometimes ignore the first queue silently. Retry once
  // after a short delay, then show a helpful hint if there is still no audio.
  setTimeout(() => {
    if (token !== _speechToken) return;
    if (!started && !synth.speaking && !synth.pending) {
      try { synth.resume(); } catch (e) {}
      try {
        const retry = new SpeechSynthesisUtterance(chunks[0] || spoken);
        retry.lang = lang;
        retry.volume = 1;
        retry.rate = rate;
        retry.pitch = pitch;
        retry.onstart = () => { started = true; };
        retry.onend = () => { _speechKeepAlive = _speechKeepAlive.filter((u) => u !== retry); };
        _speechKeepAlive.push(retry);
        synth.speak(retry);
      } catch (e) {}
    }
  }, 900);
  // Keep the button in sync even when onend never fires (Chrome bug).
  const startedAt = Date.now();
  if (_speechGuard) clearInterval(_speechGuard);
  _speechGuard = setInterval(() => {
    if (token !== _speechToken) {
      clearInterval(_speechGuard); _speechGuard = null; return;
    }
    if (!synth.speaking && !synth.pending) {
      clearInterval(_speechGuard); _speechGuard = null;
      const active = _speechActiveBtn;
      _speechActiveBtn = null;
      restoreSpeechBtn(active);
      if (!started && !_speechHintShown && Date.now() - startedAt > 1500) {
        _speechHintShown = true;
        showSpeakHint();
      }
    }
  }, 700);
}

// Native Android TTS: the same sentence chunks, but the phone's own engine
// speaks them. Each chunk carries its language and chosen voice, so a Bengali
// sentence is not read by an English voice (and words are never split).
function startSpeakingNative(plugin, spoken, btn) {
  const chunks = splitForSpeech(spoken);
  if (!chunks.length) return;
  const rate = speechNum(state.settings.speechRate, 0.5, 1.5, 1);
  const pitch = speechNum(state.settings.speechPitch, 0.5, 1.5, 1);
  const lang = detectSpeechLang(spoken);
  const parts = chunks.map((chunk) => {
    const chunkLang = detectLanguageFromText(chunk) || lang;
    const voice = preferredSpeechVoice(chunkLang, _nativeTtsVoices);
    return { text: chunk, lang: chunkLang, voice: voice ? voice.voiceURI : "" };
  });
  if (btn) {
    btn.dataset.originalHtml = btn.innerHTML;
    btn.classList.add("speaking");
    btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"></rect></svg><span>Stop</span>';
    _speechActiveBtn = btn;
  }
  plugin.speak({ parts, rate, pitch }).catch((e) => {
    const active = _speechActiveBtn;
    _speechActiveBtn = null;
    restoreSpeechBtn(active);
    alert("ভয়েস আউটপুট চালু করা যায়নি: " + ((e && e.message) || e));
  });
}

// ---------- Local "Learn" corrections ----------
// Local IndexedDB is the source of truth; when the app is deployed with a
// Turso/Supabase backend (see api/learn.js) the same profile's corrections are
// merged in from the cloud. Never blocks the UI and never throws.
async function loadEvolutions() {
  try {
    const profileId = state._profileId || (await getProfileId());
    state._profileId = profileId;
    // Read the local list first: boot/switch never waits for the network.
    state.evolutions = (await window.tanzirDB.getAllEvolutions(profileId)) || [];
    // Then merge the cloud copy in the background (no-op on static hosts).
    window.tanzirDB.syncEvolutions(profileId).then((merged) => {
      if (!Array.isArray(merged) || state._profileId !== profileId) return;
      // Keep anything learned while the sync was in flight (newest wins).
      const keyOf = (item) => String(item && item.topic || "").trim().toLowerCase();
      const byTopic = new Map();
      merged.forEach((item) => { if (keyOf(item)) byTopic.set(keyOf(item), item); });
      (state.evolutions || []).forEach((item) => {
        const key = keyOf(item);
        if (!key) return;
        const previous = byTopic.get(key);
        if (!previous || (Number(item.timestamp) || 0) >= (Number(previous.timestamp) || 0)) {
          byTopic.set(key, item);
        }
      });
      state.evolutions = Array.from(byTopic.values())
        .sort((a, b) => (Number(a.timestamp) || 0) - (Number(b.timestamp) || 0));
    }).catch(() => {});
  } catch (e) {
    try {
      state.evolutions = (await window.tanzirDB.getAllEvolutions(state._profileId)) || [];
    } catch (e2) {
      state.evolutions = [];
    }
  }
}

// ---------- Central skills pack (online sync, works offline afterwards) ----------
// The developer publishes skills.json (behaviour rules + corrections) in the
// repo. When online, the app fetches it (throttled to once a day), stores
// each skill as a local evolution under a "skills:" topic prefix, and prunes
// skills removed from newer packs. User-taught corrections on the same bare
// topic always win and are never overwritten. Offline, the last synced pack
// keeps applying from local storage.
const SKILLS_PACK_VERSION_KEY = STORAGE_PREFIX + "skillsPackVersion";
const SKILLS_PACK_AT_KEY = STORAGE_PREFIX + "skillsPackAt";
const SKILLS_SYNC_TTL = 24 * 60 * 60 * 1000;
async function syncSkillsPack(force) {
  try {
    const db = window.tanzirDB;
    if (!db || typeof db.saveEvolution !== "function" || typeof db.getAllEvolutions !== "function") return;
    const now = Date.now();
    let lastAt = 0;
    try { lastAt = Number(localStorage.getItem(SKILLS_PACK_AT_KEY) || 0); } catch (e) {}
    if (!force && lastAt && now - lastAt < SKILLS_SYNC_TTL) return;
    const profileId = state._profileId || (await getProfileId());
    if (!profileId) return;
    const url = isNativeApp() ? NATIVE_UPDATE_BASE + "skills.json" : "skills.json";
    const res = await fetch(url + "?ts=" + now, { cache: "no-store" });
    if (!res.ok) return;
    const pack = await res.json();
    const skills = Array.isArray(pack && pack.skills) ? pack.skills : [];
    const packVersion = String((pack && pack.version) || "").trim();
    if (!skills.length || !packVersion) return;
    try { localStorage.setItem(SKILLS_PACK_AT_KEY, String(now)); } catch (e) {}
    let appliedVersion = "";
    try { appliedVersion = localStorage.getItem(SKILLS_PACK_VERSION_KEY) || ""; } catch (e) {}
    if (appliedVersion === packVersion) return;
    const current = (await db.getAllEvolutions(profileId)) || [];
    const userTopics = new Set();
    current.forEach((item) => {
      const t = String(item && item.topic || "");
      if (t && !/^skills:/i.test(t)) userTopics.add(t.trim().toLowerCase());
    });
    const incoming = new Set();
    for (const entry of skills.slice(0, 40)) {
      const topic = String((entry && entry.topic) || "").trim().slice(0, 60);
      const correction = String((entry && entry.correction) || "").trim().slice(0, 400);
      if (!topic || !correction) continue;
      const bare = topic.toLowerCase();
      incoming.add(bare);
      if (userTopics.has(bare)) continue; // user's own correction wins
      try { await db.saveEvolution("skills:" + topic, correction, profileId, { remote: false }); } catch (e) {}
    }
    if (typeof db.deleteEvolution === "function") {
      for (const item of current) {
        const t = String(item && item.topic || "");
        const bare = t.replace(/^skills:/i, "").trim().toLowerCase();
        if (/^skills:/i.test(t) && bare && !incoming.has(bare)) {
          try { await db.deleteEvolution(t); } catch (e) {}
        }
      }
    }
    try { localStorage.setItem(SKILLS_PACK_VERSION_KEY, packVersion); } catch (e) {}
    state.evolutions = (await db.getAllEvolutions(profileId)) || state.evolutions;
  } catch (e) {
    // Offline / pack unavailable: local + user-learned corrections still apply.
  }
}

// ---------- Skills Marketplace (installable skills, synced catalog) ----------
// skills-catalog.json is bundled with the app and re-synced daily when
// online (repo-hosted mirror of skillsllm.com / agenticmarket.dev /
// anthropics skills). Installing a skill stores its instructions as a
// local evolution under a "skill:<slug> <keywords>" topic — the normal
// prompt pipeline then injects it ONLY when the conversation matches
// (fast prompts, no bloat), and it keeps working offline afterwards.
const SKILLS_CATALOG_CACHE_KEY = STORAGE_PREFIX + "skillsCatalogCache";
const SKILLS_CATALOG_AT_KEY = STORAGE_PREFIX + "skillsCatalogAt";
let SKILLS_CATALOG = [];

function skillTopicFor(skill) {
  return ("skill:" + String(skill.slug || "").toLowerCase() + " " + String(skill.keywords || "")).replace(/\s+/g, " ").trim();
}
function skillInstalled(slug) {
  const head = "skill:" + String(slug || "").toLowerCase();
  return (Array.isArray(state.evolutions) ? state.evolutions : []).some((i) => {
    const t = String(i && i.topic || "").toLowerCase().trim();
    return t.split(/\s+/)[0] === head;
  });
}
async function refreshEvolutionsFromDb() {
  try {
    const profileId = state._profileId || (await getProfileId());
    state._profileId = profileId;
    state.evolutions = (await window.tanzirDB.getAllEvolutions(profileId)) || state.evolutions;
  } catch (e) {}
}
// ---------- Live skill sources (real-time pull, chat-useful only) ----------
// Three public sources, all normalized into the same catalog shape:
//  - skillsllm.com/api/skills — paginated, includes skillMdContent for
//    skills that ship a SKILL.md (chat skills first, coding-agent skills
//    like gstack/ruflo deprioritized by keyword filter).
//  - mdskills.ai/api/skills — curated index; MCP-server entries are
//    skipped (they need a server process, useless inside a chat prompt).
//  - agentskills.io — the open SKILL.md spec (agentskills.io/home):
//    users paste any SKILL.md URL and it imports live.
// Installing stores the instructions as a local evolution, so pulled
// skills keep working fully offline afterwards — same as bundled ones.
const SKILLSLLM_API = "https://skillsllm.com/api/skills";
const MDSKILLS_API = "https://www.mdskills.ai/api/skills";
const SKILLS_CODE_NOISE = /(gstack|ruflo|claude|codex|cursor|mcp|agent|swarm|orchestrat|terminal|cli-|git-|repo|codebase|lint|eslint|typescript|kubernetes|docker|ci\/cd|devops|svelte|react|vue|angular|next\.js|tailwind|webpack|vite|database architect|sql)/i;
function skillNoiseScore(s) {
  const t = String((s.name || "") + " " + (s.description || "") + " " + (s.slug || "")).toLowerCase();
  return SKILLS_CODE_NOISE.test(t) ? 1 : 0;
}
function normalizeSkillsLlm(items) {
  return (items || [])
    .filter((s) => s && s.slug && s.name && s.skillMdContent)
    .map((s) => ({
      slug: "llm-" + String(s.slug).toLowerCase(),
      name: s.name,
      description: String(s.description || "").replace(/\s+/g, " ").trim().slice(0, 220),
      keywords: [s.slug, (s.category && s.category.name) || "", ...(Array.isArray(s.topics) ? s.topics : [])].join(" ").toLowerCase(),
      category: (s.category && s.category.name) || "general",
      source: "skillsllm.com",
      instructions: String(s.skillMdContent || "").replace(/^---[\s\S]*?---\s*/, "").trim().slice(0, 900),
    }))
    .filter((s) => s.instructions.length > 80 && !skillNoiseScore(s));
}
function normalizeMdSkills(items) {
  return (items || [])
    .filter((s) => s && s.slug && s.artifact_type !== "mcp" && !(s.tags || []).includes("mcp"))
    .map((s) => ({
      slug: "md-" + String(s.slug).toLowerCase(),
      name: s.name || s.slug,
      description: String(s.description || "").replace(/\s+/g, " ").trim().slice(0, 220),
      keywords: [s.slug, s.category || "", ...((s.tags || []).slice(0, 6))].join(" ").toLowerCase(),
      category: s.category || "general",
      source: "mdskills.ai",
      instructions: String(s.description || "").replace(/\s+/g, " ").trim().slice(0, 900),
    }))
    .filter((s) => s.instructions.length > 80 && !skillNoiseScore(s));
}
async function fetchJsonT(url, ms) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms || 15000);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: "application/json" } });
    if (!res.ok) throw new Error("HTTP " + res.status);
    return await res.json();
  } finally { clearTimeout(t); }
}
async function pullLiveSkillCatalogs() {
  const meta = $("#skillsMarketMeta");
  if (meta) meta.textContent = "Live catalogs pull হচ্ছে… (skillsllm.com + mdskills.ai)";
  const [a, b] = await Promise.allSettled([
    (async () => {
      const d = await fetchJsonT(SKILLSLLM_API + "?limit=100&page=1");
      return normalizeSkillsLlm(d && d.skills);
    })(),
    (async () => {
      const d = await fetchJsonT(MDSKILLS_API);
      return normalizeMdSkills(d && d.skills);
    })(),
  ]);
  const live = [];
  if (a.status === "fulfilled") live.push(...a.value);
  if (b.status === "fulfilled") live.push(...b.value);
  if (live.length) {
    const seen = new Set(SKILLS_CATALOG.map((s) => s.slug));
    SKILLS_CATALOG = [...live.filter((s) => !seen.has(s.slug)), ...SKILLS_CATALOG];
    try { localStorage.setItem(SKILLS_CATALOG_CACHE_KEY, JSON.stringify({ skills: SKILLS_CATALOG })); } catch (e) {}
  }
  renderSkillsMarket();
  if (meta) meta.textContent = live.length
    ? ("✓ Live pull: " + live.length + " chat-useful skills যোগ হয়েছে (skillsllm.com + mdskills.ai) · মোট " + SKILLS_CATALOG.length)
    : "Live catalog পাওয়া যায়নি (network/CORS) — bundled catalog ব্যবহার হচ্ছে।";
  return live.length;
}
async function importSkillFromUrl(urlText) {
  const meta = $("#skillsMarketMeta");
  const url = String(urlText || "").trim();
  if (!/^https:\/\//i.test(url)) { if (meta) meta.textContent = "https:// SKILL.md URL দিন।"; return; }
  if (meta) meta.textContent = "SKILL.md import হচ্ছে…";
  try {
    const res = await fetch(url, { headers: { Accept: "text/markdown, text/plain" } });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const md = await res.text();
    const nameMatch = md.match(/^name:\s*(.+)$/m);
    const descMatch = md.match(/^description:\s*(.+)$/m);
    const body = md.replace(/^---[\s\S]*?---\s*/, "").trim();
    if (body.length < 80) throw new Error("SKILL.md খুব ছোট/খালি");
    const slug = "imp-" + (url.split("/").slice(-2)[0] || "skill").toLowerCase().replace(/[^a-z0-9-]/g, "-").slice(0, 40);
    const skill = {
      slug,
      name: nameMatch ? nameMatch[1].trim() : slug,
      description: descMatch ? descMatch[1].trim().slice(0, 220) : body.slice(0, 160),
      keywords: slug.replace(/^imp-/, "") + " " + (descMatch ? descMatch[1].trim().toLowerCase() : ""),
      category: "imported",
      source: "agentskills.io spec",
      instructions: body.slice(0, 900),
    };
    if (!SKILLS_CATALOG.some((s) => s.slug === skill.slug)) SKILLS_CATALOG.unshift(skill);
    renderSkillsMarket();
    if (meta) meta.textContent = "✓ Import সম্পন্ন: " + skill.name + " — Install চাপুন।";
  } catch (e) {
    if (meta) meta.textContent = "Import ব্যর্থ: " + ((e && e.message) || e) + " (CORS/URL যাচাই করুন)";
  }
}

function renderSkillsMarket() {
  const box = $("#skillsList");
  if (!box) return;
  const query = String((($("#skillsSearch") || {}).value) || "").trim().toLowerCase();
  const meta = $("#skillsMarketMeta");
  const list = SKILLS_CATALOG.filter((s) => !query
    || (String(s.name || "") + " " + String(s.description || "") + " " + String(s.keywords || "") + " " + String(s.category || "")).toLowerCase().includes(query));
  if (meta) meta.textContent = SKILLS_CATALOG.length
    ? list.length + " skills · skillsllm.com / agenticmarket.dev / anthropics"
    : "Catalog লোড হচ্ছে… (online-এ sync হবে, offline-এ bundled catalog)";
  if (!list.length) {
    box.innerHTML = '<p class="muted" style="padding:8px 2px">' + (SKILLS_CATALOG.length ? "কোনো skill পাওয়া যায়নি।" : "এখনো catalog load হয়নি — online হলে sync হবে।") + "</p>";
    return;
  }
  box.innerHTML = list.map((s) => {
    const installed = skillInstalled(s.slug);
    return '<div class="skill-row"><div class="skill-body">' +
      '<div class="skill-name">' + escapeHtml(s.name || s.slug) + '</div>' +
      '<div class="skill-desc">' + escapeHtml(s.description || "") + '</div>' +
      '<div class="skill-meta">' + escapeHtml(s.category || "general") + ' · ' + escapeHtml(s.source || "") + '</div>' +
      '</div><button class="secondary-btn small skill-action" data-skill-toggle="' + escapeHtml(s.slug) + '">' + (installed ? "Remove" : "Install") + '</button></div>';
  }).join("");
}
async function toggleSkill(slug) {
  const skill = SKILLS_CATALOG.find((s) => String(s.slug || "").toLowerCase() === String(slug || "").toLowerCase());
  if (!skill || !window.tanzirDB) return;
  const topic = skillTopicFor(skill);
  try {
    const profileId = state._profileId || (await getProfileId());
    if (skillInstalled(skill.slug)) {
      if (typeof window.tanzirDB.deleteEvolution === "function") await window.tanzirDB.deleteEvolution(topic);
    } else {
      await window.tanzirDB.saveEvolution(topic, String(skill.instructions || "").slice(0, 900), profileId, { remote: false });
    }
    await refreshEvolutionsFromDb();
  } catch (e) {}
  renderSkillsMarket();
}
async function loadSkillsCatalog(force) {
  try {
    const cached = JSON.parse(localStorage.getItem(SKILLS_CATALOG_CACHE_KEY) || "null");
    if (cached && Array.isArray(cached.skills)) SKILLS_CATALOG = cached.skills;
  } catch (e) {}
  const now = Date.now();
  let lastAt = 0;
  try { lastAt = Number(localStorage.getItem(SKILLS_CATALOG_AT_KEY) || 0); } catch (e) {}
  if (!force && lastAt && now - lastAt < SKILLS_SYNC_TTL && SKILLS_CATALOG.length) return;
  const urls = isNativeApp()
    ? [NATIVE_UPDATE_BASE + "skills-catalog.json", "skills-catalog.json"]
    : ["skills-catalog.json"];
  for (const u of urls) {
    try {
      const res = await fetch(u + "?ts=" + now, { cache: "no-store" });
      if (!res.ok) continue;
      const data = await res.json();
      if (data && Array.isArray(data.skills) && data.skills.length) {
        SKILLS_CATALOG = data.skills;
        try {
          localStorage.setItem(SKILLS_CATALOG_CACHE_KEY, JSON.stringify(data));
          localStorage.setItem(SKILLS_CATALOG_AT_KEY, String(now));
        } catch (e) {}
        break;
      }
    } catch (e) {}
  }
  renderSkillsMarket();
}

// ---------- Brick loader ----------
function hideBrickLoader() {
  const el = $("#brickLoader");
  if (el) { el.style.display = "none"; }
}

// ---------- Service Worker (PWA / offline cache) ----------
if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
  // Auto-reload into the new bundle when a new service worker takes control
  // mid-session (our SW skipWaiting()+clients.claim()s). Without this, a
  // page opened before a release keeps running the OLD html/js from the
  // previous cache — stale UI (e.g. a removed button still visible) until
  // the user manually hard-refreshes. Guarded to pages that were already
  // controlled at load (first-ever visit must not reload-loop).
  const hadControllerAtLoad = !!navigator.serviceWorker.controller;
  let swAutoReloaded = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!hadControllerAtLoad || swAutoReloaded) return;
    swAutoReloaded = true;
    location.reload();
  });
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then((reg) => {
      // Force an immediate SW-script check instead of waiting for the
      // browser's periodic (~24h) update check.
      reg.update().catch(() => {});
    }).catch(() => {});
  });
}

// ---------- App action button: Install / Update / Uninstall (auto-detected) ----------
// The sidebar button adapts to how the app is running:
//  - Browser (not installed): "Install App" (only once the browser offers it)
//  - Installed PWA: "Update App" when a new version exists, else "Uninstall"
//  - Android/iOS app (Capacitor) and PC app (Tauri): already installed, so
//    the button says "Update App" and checks for a new release — "Install"
//    would make no sense inside an app that is already open.
let deferredInstallPrompt = null;
let installPromptShown = false;
let updateAvailableForInstallBtn = false;

function isDesktopApp() {
  return !!(window.__TAURI__ || window.__TAURI_INTERNALS__);
}
function tauriInvoke() {
  const t = window.__TAURI__ || window.__TAURI_INTERNALS__;
  if (!t) return null;
  if (typeof t.invoke === "function") return t.invoke.bind(t);
  if (t.core && typeof t.core.invoke === "function") return t.core.invoke.bind(t.core);
  return null;
}
let PC_MODELS = [];
let pcStatus = { running: false, model: "", port: 18765, sidecar: false };
function pcModelList() {
  return PC_MODELS.map((m) => ({ id: m.name, label: m.name.replace(/\.gguf$/i, ""), ctx: 8192 }));
}
function pcProgress(text) {
  const el = $("#pcProgressText");
  if (el) el.textContent = text;
}
async function refreshPcModels() {
  const invoke = tauriInvoke();
  if (!invoke) return;
  try {
    const [list, status] = await Promise.all([
      invoke("pc_list_models").catch(() => []),
      invoke("pc_server_status").catch(() => pcStatus),
    ]);
    PC_MODELS = Array.isArray(list) ? list : [];
    pcStatus = status || pcStatus;
  } catch (e) {}
  renderPcHub();
}
function renderPcHub() {
  const box = $("#pcHubList");
  if (!box) return;
  const st = $("#pcHubStatus");
  if (st) {
    st.textContent = pcStatus.sidecar
      ? (pcStatus.running ? "● llama-server চলছে: " + (pcStatus.model || "—") : "○ llama-server বন্ধ — নিচে Use চাপুন")
      : "llama-server sidecar এই বিল্ডে নেই — scripts/build-desktop-sidecar.mjs চালিয়ে যোগ করুন।";
  }
  box.innerHTML = "";
  if (!PC_MODELS.length) {
    box.innerHTML = '<div class="muted">কোনো GGUF মডেল নেই। নিচের URL থেকে ডাউনলোড করুন, অথবা মডেল ফোল্ডারে .gguf কপি করুন।</div>';
    return;
  }
  PC_MODELS.forEach((m) => {
    const active = pcStatus.running && pcStatus.model === m.name;
    const row = document.createElement("div");
    row.className = "conn-row" + (active ? " current" : "");
    const mb = (Number(m.bytes) || 0) / 1048576;
    const sizeChip = mb >= 1024 ? m.name + " · " + (mb / 1024).toFixed(1) + " GB" : m.name + " · " + Math.round(mb) + " MB";
    row.innerHTML =
      '<div class="conn-top"><span class="conn-dot ' + (active ? "ok" : "off") + '"></span>' +
      '<span class="conn-name">' + escapeHtml(m.name) + '</span>' +
      '<span class="conn-state ' + (active ? "ok" : "off") + '">' + (active ? "● Loaded" : "● Downloaded") + '</span></div>' +
      '<div class="conn-controls"><span class="conn-chip">' + escapeHtml(sizeChip) + '</span>' +
      '<button class="secondary-btn small" data-pc-use="' + escapeHtml(m.name) + '">' + (active ? "চলছে ✓" : "Use") + '</button>' +
      '<button class="secondary-btn small conn-remove" data-pc-delete="' + escapeHtml(m.name) + '">Delete</button></div>';
    box.appendChild(row);
  });
  box.querySelectorAll("[data-pc-use]").forEach((btn) => btn.addEventListener("click", () => usePcModel(btn.dataset.pcUse)));
  box.querySelectorAll("[data-pc-delete]").forEach((btn) => btn.addEventListener("click", () => deletePcModel(btn.dataset.pcDelete)));
}
async function usePcModel(name) {
  const invoke = tauriInvoke();
  if (!invoke) return;
  pcProgress("মডেল লোড হচ্ছে… (বড় MoE হলে SSD থেকে stream হতে সময় লাগতে পারে)");
  try {
    pcStatus = await invoke("pc_load_model", { name });
    state.provider = "pcnative";
    state.model = name;
    try { localStorage.setItem(PROVIDER_KEY, "pcnative"); localStorage.setItem(MODEL_KEY, name); } catch (e) {}
    populateProviders();
    populateModels();
    pcProgress("✓ " + name + " প্রস্তুত — এখন ইন্টারনেট ছাড়াই চ্যাট করুন।");
  } catch (e) {
    pcProgress("লোড ব্যর্থ: " + ((e && e.message) || e));
  }
  await refreshPcModels();
}
async function deletePcModel(name) {
  const invoke = tauriInvoke();
  if (!invoke) return;
  if (!confirm("এই মডেলটি মুছে ফেলবেন? (" + name + ")")) return;
  try { await invoke("pc_delete_model", { name }); } catch (e) {}
  await refreshPcModels();
}
async function downloadPcModelFromUrl() {
  const invoke = tauriInvoke();
  const input = $("#pcModelUrl");
  if (!invoke || !input) return;
  const url = input.value.trim();
  if (!url) { pcProgress("আগে GGUF URL দিন।"); return; }
  let name = "";
  try { name = decodeURIComponent(new URL(url).pathname.split("/").pop() || ""); } catch (e) {}
  if (!/\.gguf$/i.test(name)) { pcProgress("URL-এর শেষে .gguf ফাইলনাম থাকতে হবে।"); return; }
  pcProgress("ডাউনলোড হচ্ছে… " + name);
  try {
    await invoke("pc_download_model", { url, name });
    pcProgress("✓ ডাউনলোড সম্পন্ন — এখন Use চাপুন।");
    input.value = "";
  } catch (e) {
    pcProgress("ডাউনলোড ব্যর্থ: " + ((e && e.message) || e));
  }
  await refreshPcModels();
}
function wirePcHub() {
  if (!isDesktopApp()) return;
  const block = $("#pcOfflineBlock");
  if (block) block.style.display = "";
  const refreshBtn = $("#pcRefreshBtn");
  if (refreshBtn) refreshBtn.addEventListener("click", () => refreshPcModels());
  const importBtn = $("#pcImportBtn");
  if (importBtn) importBtn.addEventListener("click", async () => {
    const invoke = tauriInvoke();
    if (!invoke) return;
    try {
      const dir = await invoke("pc_models_dir");
      pcProgress("মডেল ফোল্ডার: " + dir + " — এখানে .gguf কপি করে ↻ Refresh চাপুন।");
    } catch (e) {}
  });
  const dlBtn = $("#pcDownloadUrlBtn");
  if (dlBtn) dlBtn.addEventListener("click", downloadPcModelFromUrl);
  refreshPcModels();
}
function isInstalledPwa() {
  try {
    if (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) return true;
  } catch (e) {}
  if (window.navigator && window.navigator.standalone === true) return true;
  return typeof document.referrer === "string" && document.referrer.startsWith("android-app://");
}
const INSTALL_BTN_ICONS = {
  install: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="17 8 12 3 7 8"></polyline><line x1="12" y1="3" x2="12" y2="15"></line></svg>',
  update: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36"></path><path d="M21 3v6h-6"></path></svg>',
  uninstall: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"></path><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"></path><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>',
};
function setInstallBtn(label, icon) {
  const btn = $("#installAppBtn");
  if (!btn) return;
  btn.innerHTML = (INSTALL_BTN_ICONS[icon] || INSTALL_BTN_ICONS.install) + "<span></span>";
  btn.querySelector("span").textContent = label;
  btn.hidden = false;
}
function refreshInstallButton() {
  const btn = $("#installAppBtn");
  if (!btn) return;
  if (isNativeApp() || isDesktopApp()) {
    setInstallBtn("Update App", "update");
    return;
  }
  if (isInstalledPwa()) {
    if (updateAvailableForInstallBtn) setInstallBtn("Update App", "update");
    else setInstallBtn("Uninstall", "uninstall");
    btn.hidden = false;
    return;
  }
  // Plain browser tab: visible only when the browser offers installation.
  btn.hidden = !deferredInstallPrompt;
  if (deferredInstallPrompt) setInstallBtn("Install App", "install");
}
function showInstallPrompt() {
  refreshInstallButton();
}

function readUpdateCache() {
  try {
    const raw = JSON.parse(localStorage.getItem(UPDATE_CACHE_KEY) || "null");
    if (raw && raw.data && raw.data.version) return raw;
  } catch (e) {}
  return null;
}

// Version metadata with ETag revalidation (the same idea as Encrypted-DNS's
// GitHubUpdateController): an unchanged check costs a 304, rate-limit or
// server hiccups fall back to the last good payload, and an offline device
// can still recognise a newer release from its cache.
//
// Conditional requests are same-origin only. GitHub Pages answers OPTIONS
// with 405 and sends no CORS headers on a 304, so a cross-origin
// `If-None-Match` (the APK reading the deployed version.json) would fail
// preflight and freeze the app on cached data forever.
async function fetchReleaseInfo(base) {
  const cached = readUpdateCache();
  if (base) {
    try {
      const res = await fetch(base + "version.json?ts=" + Date.now(), { cache: "no-store" });
      if (!res.ok) {
        if (cached && res.status !== 404) return cached.data;
        throw new Error("http " + res.status);
      }
      const data = await res.json();
      const version = String((data && data.version) || "").trim();
      if (version) {
        try { localStorage.setItem(UPDATE_CACHE_KEY, JSON.stringify({ etag: "", data, at: Date.now() })); } catch (e) {}
      }
      return data;
    } catch (e) {
      if (cached) return cached.data;
      throw e;
    }
  }
  const headers = {};
  if (cached && cached.etag) headers["If-None-Match"] = cached.etag;
  let res;
  try {
    res = await fetch("version.json", { cache: "no-store", headers });
  } catch (e) {
    if (cached) return cached.data;
    throw e;
  }
  if (res.status === 304 && cached) return cached.data;
  if (!res.ok) {
    // 404 means the deployment is wrong — don't mask it with stale data.
    if (cached && res.status !== 404) return cached.data;
    throw new Error("http " + res.status);
  }
  const data = await res.json();
  const version = String((data && data.version) || "").trim();
  if (version) {
    try {
      localStorage.setItem(UPDATE_CACHE_KEY, JSON.stringify({ etag: res.headers.get("ETag") || "", data, at: Date.now() }));
    } catch (e) {}
  }
  return data;
}

async function manualUpdateCheck() {
  const btn = $("#installAppBtn");
  if (!btn) return;
  btn.disabled = true;
  setInstallBtn("Checking…", "update");
  try {
    await resolveUpdateChannel();
    const isIosNative = isNativeApp() && window.Capacitor.getPlatform && window.Capacitor.getPlatform() === "ios";
    if (isDesktopApp() || isIosNative) {
      // Desktop/iOS apps cannot self-update from a bundled file: compare
      // versions live, then send the user to the release download page.
      const data = await fetchReleaseInfo(NATIVE_UPDATE_BASE);
      const remote = String(data.version || "").trim();
      if (remote && isNewerVersion(remote, APP_VERSION)) {
        setInstallBtn("Update available", "check");
        const url = "https://github.com/iamtanzir/tanzir-ai/releases/latest";
        try { await navigator.clipboard.writeText(url); } catch (e) {}
        if (confirm("নতুন version " + remote + " এসেছে!\n\nDownload page: " + url + "\n\nপেজটি এখন খুলবো? (লিংক clipboard-এ copy করা হয়েছে)")) {
          try { window.open(url, "_blank"); } catch (e) {}
        }
      } else {
        setInstallBtn("✓ Up to date", "check");
      }
    } else {
      const result = await checkForUpdate(true);
      if (result === "shown") {
        // The update toast is on screen and handles the download/update.
      } else if (result === "error") {
        setInstallBtn("No internet — আবার চেষ্টা করুন", "update");
      } else {
        setInstallBtn("✓ Up to date", "check");
      }
    }
  } catch (e) {
    setInstallBtn("No internet — আবার চেষ্টা করুন", "update");
  } finally {
    btn.disabled = false;
    setTimeout(() => { try { refreshInstallButton(); } catch (e) {} }, 2400);
  }
}

async function installApp() {
  // Installed native/PC app: "Install" is meaningless — check for updates.
  if (isNativeApp() || isDesktopApp()) { await manualUpdateCheck(); return; }
  if (isInstalledPwa()) {
    if (updateAvailableForInstallBtn) { await applyUpdateAndReload(); return; }
    // Browsers expose no programmatic uninstall; tell the user where it is.
    alert("Uninstall করতে:\n\n• Android/Chrome: ⋮ মেনু → \"Uninstall\" — অথবা হোম স্ক্রিনের আইকন লং-প্রেস → Remove\n• Desktop Chrome/Edge: ⋮ মেনু → \"Uninstall Mr.Robot\"\n\nআপনার চ্যাট হিস্টোরি এই ব্রাউজারেই থাকে; uninstall করলে সেগুলোও মুছে যাবে।");
    return;
  }
  if (!deferredInstallPrompt) return;
  const btn = $("#installAppBtn");
  const originalHtml = btn ? btn.innerHTML : "";
  if (btn) { btn.disabled = true; btn.textContent = "Installing…"; }
  try {
    deferredInstallPrompt.prompt();
    const { outcome } = await deferredInstallPrompt.userChoice;
    if (outcome === "accepted") installPromptShown = true;
  } catch (e) {
    // install cancelled or failed
  } finally {
    deferredInstallPrompt = null;
    const btn2 = $("#installAppBtn");
    if (btn2) {
      // Restore a sensible label/state (another prompt may follow, or the
      // app may now be installed and the button should read Update/Uninstall).
      btn2.innerHTML = originalHtml;
      btn2.disabled = false;
      refreshInstallButton();
    }
  }
}

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  if (!installPromptShown && !isInstalledPwa()) showInstallPrompt();
});
window.addEventListener("appinstalled", () => {
  deferredInstallPrompt = null;
  installPromptShown = true;
  refreshInstallButton();
});

// ---------- Version / update notice ----------
// Compares the running version with version.json. After the developer pushes a new
// release, the next time a user opens/focuses the app a popup lists what changed and
// offers a one-click reload. Chat history lives in IndexedDB, so it survives reloads.
const UPDATE_CHECK_INTERVAL = 10 * 60 * 1000;
// A re-check triggered by focus/visibility is ignored when a check just ran;
// the interval above still guarantees a fresh look every 10 minutes.
const UPDATE_RECHECK_GAP = 60 * 1000;
const UPDATE_CACHE_KEY = STORAGE_PREFIX + "updateCache";
const UPDATE_DISMISS_KEY = STORAGE_PREFIX + "updateDismissed";
let updateChecking = false;
let updateDismissedVersion = "";
let updateToastHideTimer = null;
let lastUpdateCheckAt = 0;
// The Android app is a bundled build: its version.json is the one inside the
// APK, so update checks must read the deployed site instead.
const NATIVE_UPDATE_BASE = "https://iamtanzir.github.io/tanzir-ai/";
const NATIVE_APK_URL = NATIVE_UPDATE_BASE + "downloads/MrRobot.apk";
const NATIVE_APK_FILE = "MrRobot-update.apk";
function isNativeApp() {
  return !!(window.Capacitor && typeof window.Capacitor.isNativePlatform === "function" && window.Capacitor.isNativePlatform());
}
function nativeInstallerPlugin() {
  return (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.ApkInstaller) || null;
}
let nativeUpdate = { version: "", busy: false, cancelled: false, apkReady: false, paused: false, installTried: false };
// "play" when the app was installed from Google Play (updates must go through
// the Play Store), otherwise "direct" (GitHub APK installs use the updater).
let updateChannel = "direct";
let updateChannelResolved = false;
async function resolveUpdateChannel() {
  if (updateChannelResolved) return updateChannel;
  updateChannelResolved = true;
  const plugin = nativeInstallerPlugin();
  if (plugin && plugin.installSource) {
    try {
      const r = await plugin.installSource();
      if (r && r.channel) updateChannel = r.channel;
    } catch (e) {}
  }
  return updateChannel;
}
try { updateDismissedVersion = localStorage.getItem(UPDATE_DISMISS_KEY) || sessionStorage.getItem(UPDATE_DISMISS_KEY) || ""; } catch (e) { updateDismissedVersion = ""; }
function persistUpdateDismissed(version) {
  if (!version) return;
  updateDismissedVersion = version;
  try { localStorage.setItem(UPDATE_DISMISS_KEY, version); } catch (e) {}
}

function versionParts(v) {
  return String(v || "").replace(/^v/i, "").split(".").map((part) => parseInt(part, 10) || 0);
}
function isNewerVersion(remote, current) {
  const a = versionParts(remote);
  const b = versionParts(current);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = a[i] || 0;
    const y = b[i] || 0;
    if (x !== y) return x > y;
  }
  return false;
}
function updateNoteList(data) {
  if (!data) return [];
  if (Array.isArray(data.notes)) return data.notes.map((n) => String(n).trim()).filter(Boolean);
  const raw = String(data.note || "").trim();
  if (!raw) return [];
  const parts = raw.split(/\r?\n+/).map((s) => s.trim()).filter(Boolean);
  return parts.length ? parts : [raw];
}

function showUpdateToast(version, notes) {
  const toast = $("#updateToast");
  if (!toast) return;
  const native = isNativeApp();
  // A previous toast may have a pending hide timer; cancel it or it would set
  // hidden=true right after this new toast is shown.
  if (updateToastHideTimer) { clearTimeout(updateToastHideTimer); updateToastHideTimer = null; }
  if (nativeUpdate.version !== version) nativeUpdate = { version, busy: false, cancelled: false, apkReady: false, paused: false, installTried: false };
  const summary = $("#updateSummary");
  if (summary) summary.textContent = native
    ? (updateChannel === "play"
      ? "নতুন version পাওয়া গেছে! Google Play থেকে update করুন — আপনার চ্যাট হিস্টোরি মুছবে না।"
      : "নতুন APK ডাউনলোড হবে, তারপর Android-এর installer খুলবে — সেখানে একবার Install চাপুন। আপনার চ্যাট হিস্টোরি মুছবে না।")
    : "সর্বশেষ ফিচার ও ফিক্স পেতে অ্যাপটি Reload করুন। আপনার চ্যাট হিস্টোরি মুছবে না।";
  const reloadBtn = $("#reloadUpdateBtn");
  if (reloadBtn && !nativeUpdate.busy) {
    reloadBtn.disabled = false;
    reloadBtn.textContent = native
      ? (updateChannel === "play" ? "Google Play-এ Update করুন" : (nativeUpdate.apkReady ? "Install now" : (nativeUpdate.paused ? "Resume download" : "Download & install update")))
      : "এখনই Reload করুন";
  }
  const progressBox = $("#updateProgress");
  if (progressBox && !nativeUpdate.busy && !nativeUpdate.apkReady && !nativeUpdate.paused) progressBox.hidden = true;
  if (native && updateChannel !== "play") refreshNativeUpdateState(version);
  const label = $("#updateVersion");
  if (label) label.textContent = "v" + version;
  const from = $("#updateFromVersion");
  if (from) from.textContent = "v" + APP_VERSION;
  const list = $("#updateNotes");
  if (list) {
    list.innerHTML = "";
    const items = Array.isArray(notes) ? notes : [];
    if (items.length) {
      items.forEach((note) => {
        const li = document.createElement("li");
        li.textContent = note;
        list.appendChild(li);
      });
      list.hidden = false;
    } else {
      list.hidden = true;
    }
  }
  toast.hidden = false;
  // Force a layout read so the transition runs even when the tab is in the
  // background (requestAnimationFrame can be paused there, leaving the toast
  // invisible until the user focuses the tab).
  void toast.offsetWidth;
  toast.classList.add("show");
  // Never download automatically: the APK is only fetched when the user taps
  // "Download & install update". A popup that starts a multi-MB download by
  // itself is exactly what users complained about.
}

function paintUpdateProgress(received, total, label) {
  const box = $("#updateProgress");
  if (!box) return;
  const fill = $("#updateProgressFill");
  const text = $("#updateProgressText");
  const pct = $("#updateProgressPct");
  const got = Number(received) || 0;
  const all = Number(total) || 0;
  const percent = all > 0 ? Math.min(100, Math.round((got / all) * 100)) : null;
  box.hidden = false;
  if (fill) fill.style.width = (percent != null ? percent : 0) + "%";
  if (text) text.textContent = (label || "ডাউনলোড হচ্ছে…") + " · " + fmtBytes(got) + (all > 0 ? " / " + fmtBytes(all) : "");
  if (pct) pct.textContent = percent != null ? percent + "%" : "";
}

// A paused/interrupted download keeps its partial file (Range resume). On
// toast show, reflect that state: "Install now" if complete, "Resume
// download" if half-downloaded, so the user never restarts from zero.
async function refreshNativeUpdateState(version) {
  const plugin = nativeInstallerPlugin();
  if (!plugin || !plugin.downloadState || nativeUpdate.busy) return;
  try {
    const state = await plugin.downloadState({ fileName: NATIVE_APK_FILE });
    if (!state || nativeUpdate.version !== version || nativeUpdate.busy) return;
    const btn = $("#reloadUpdateBtn");
    if (state.complete) {
      nativeUpdate.apkReady = true;
      paintUpdateProgress(state.bytes || state.received || 0, state.total || state.bytes || 0, "ডাউনলোড সম্পন্ন");
      if (btn && !btn.disabled) btn.textContent = "Install now";
    } else if (state.partial) {
      nativeUpdate.paused = true;
      paintUpdateProgress(state.received || 0, state.total || 0, "⏸ Pause হয়েছে");
      if (btn && !btn.disabled) btn.textContent = "Resume download";
    }
  } catch (e) {}
}

function hideUpdateToast() {
  const toast = $("#updateToast");
  if (!toast) return;
  toast.classList.remove("show");
  if (updateToastHideTimer) clearTimeout(updateToastHideTimer);
  updateToastHideTimer = setTimeout(() => { toast.hidden = true; updateToastHideTimer = null; }, 180);
}

async function checkForUpdate(force) {
  if (updateChecking || !/^https?:$/.test(location.protocol) || (!force && document.visibilityState === "hidden")) return "none";
  const now = Date.now();
  if (!force && lastUpdateCheckAt && now - lastUpdateCheckAt < UPDATE_RECHECK_GAP) return "none";
  updateChecking = true;
  lastUpdateCheckAt = now;
  try {
    const source = isNativeApp() ? NATIVE_UPDATE_BASE : "";
    const data = await fetchReleaseInfo(source);
    const remote = String(data.version || "").trim();
    if (remote && isNewerVersion(remote, APP_VERSION) && remote !== updateDismissedVersion) {
      if (isNativeApp()) await resolveUpdateChannel();
      // Start downloading the new service worker/bundle in the background
      // so tapping Reload is instant (controllerchange may auto-reload).
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.getRegistration().then((reg) => { if (reg) reg.update().catch(() => {}); }).catch(() => {});
      }
      updateAvailableForInstallBtn = true;
      refreshInstallButton();
      showUpdateToast(remote, updateNoteList(data));
      return "shown";
    }
    return "none";
  } catch (e) {
    // offline or file:// — retry on the next focus/online event instead of
    // burning the 10-minute window on a failed request
    lastUpdateCheckAt = 0;
    return "error";
  } finally {
    updateChecking = false;
  }
}

// Android in-app update: download the new APK into the app cache, then open
// the system installer. Returns silently while another download is running.
async function runNativeUpdate(auto) {
  const plugin = nativeInstallerPlugin();
  const btn = $("#reloadUpdateBtn");
  if (!plugin) {
    if (!auto) alert("Update installer পাওয়া যায়নি। নতুন APK ম্যানুয়ালি ডাউনলোড করে ইনস্টল করুন।");
    return;
  }
  // Play Store installs update through the store — downloading APKs in-app
  // would violate Play policy and trigger Play Protect warnings.
  if ((await resolveUpdateChannel()) === "play") {
    if (!auto) { try { await plugin.openPlayStore(); } catch (e) { if (!auto) alert("Play Store খোলা যায়নি: " + (e && (e.message || e))); } }
    return;
  }
  const version = (($("#updateVersion") || {}).textContent || "").replace(/^v/, "");
  if (nativeUpdate.version !== version) nativeUpdate = { version, busy: false, cancelled: false, apkReady: false, paused: false, installTried: false };
  if (nativeUpdate.busy) {
    // Second tap on the SAME button while downloading = Pause. There is
    // deliberately no separate Pause button beside the main action (user
    // decides whether to download at all; pause lives on the main button).
    if (plugin.pauseDownload) { try { await plugin.pauseDownload({ fileName: NATIVE_APK_FILE }); } catch (e) {} }
    return;
  }
  if (auto && nativeUpdate.cancelled) return;
  // The update always downloads in-app first (progress, pause, resume), then
  // hands the APK to the SYSTEM installer (ACTION_VIEW) where the user taps
  // Install. This build ships without REQUEST_INSTALL_PACKAGES (Play Protect
  // flags sideloaded apps that can install APKs), so if the installer cannot
  // be reached the next tap offers the system browser instead, which downloads
  // and installs it as the installer's source. Nothing installs silently.
  const canInstallNow = async () => {
    let can = null;
    try { can = await plugin.canInstall(); } catch (e) {}
    return !!(can && can.allowed);
  };
  const openInBrowser = async () => {
    try { await plugin.openUpdateUrl({ url: NATIVE_APK_URL }); return true; }
    catch (e) {
      // Old build without openUpdateUrl (or a bridge error): a same-page
      // anchor is the safest way to hand the URL to the browser; never
      // window.open (the WebView can drop it or crash on it).
      try {
        const a = document.createElement("a");
        a.href = NATIVE_APK_URL; a.target = "_blank"; a.rel = "noopener";
        document.body.appendChild(a); a.click(); a.remove();
        return true;
      } catch (e2) {
        alert("ব্রাউজার খোলা যায়নি। নিজে ডাউনলোড করুন:\n" + NATIVE_APK_URL);
        return false;
      }
    }
  };
  const offerBrowserUpdate = async () => {
    if (auto) return;
    const go = confirm("System installer খোলা যায়নি।\n\nব্রাউজার থেকে download করে install করবেন?");
    if (go) await openInBrowser();
  };
  if (nativeUpdate.apkReady) {
    // First tap: system installer. Second tap (installer was blocked or
    // closed): browser route, so the user always has a way forward.
    if (nativeUpdate.installTried || !(await canInstallNow())) { await offerBrowserUpdate(); return; }
    nativeUpdate.installTried = true;
    try {
      await plugin.install({ fileName: NATIVE_APK_FILE });
      const s = $("#updateSummary");
      if (s) s.textContent = "System installer খুলেছে — Install চাপুন। আটকে গেলে বন্ধ করে আবার এই বাটন চাপুন, তখন ব্রাউজার দিয়ে চেষ্টা হবে।";
    } catch (e) { await offerBrowserUpdate(); }
    return;
  }
  nativeUpdate.busy = true;
  nativeUpdate.paused = false;
  nativeUpdate.cancelled = false;
  const summaryEl = $("#updateSummary");
  let lastTotal = 0;
  let lastReceived = 0;
  const paint = (received, total, label) => {
    lastReceived = Number(received) || 0;
    if (Number(total) > 0) lastTotal = Number(total);
    paintUpdateProgress(lastReceived, lastTotal, label);
    const pct = lastTotal > 0 ? Math.round((lastReceived / lastTotal) * 100) : null;
    if (summaryEl) summaryEl.textContent = pct != null
      ? "ডাউনলোড হচ্ছে… " + pct + "% (" + fmtBytes(lastReceived) + " / " + fmtBytes(lastTotal) + ") — Pause করতে এই বাটন আবার চাপুন, × চাপলে বাতিল হবে।"
      : "ডাউনলোড হচ্ছে… " + fmtBytes(lastReceived) + " — Pause করতে এই বাটন আবার চাপুন, × চাপলে বাতিল হবে।";
  };
  paint(0, 0);
  // Single-button state machine: this button IS Download → Pause → Resume.
  if (btn) { btn.disabled = false; btn.textContent = "⏸ Pause"; }
  let handle = null;
  let pollTimer = null;
  try {
    handle = await plugin.addListener("progress", (p) => {
      if (nativeUpdate.cancelled || !p) return;
      paint(Number(p.received) || 0, Number(p.total) || 0);
    });
  } catch (e) {}
  // Belt and braces: some WebViews drop plugin events — poll the .part size
  // so the bar always moves while downloading.
  pollTimer = setInterval(async () => {
    if (!nativeUpdate.busy || nativeUpdate.cancelled) return;
    try {
      const st = await plugin.downloadState({ fileName: NATIVE_APK_FILE });
      paint(Number(st && st.received) || 0, Number(st && st.total) || 0);
    } catch (e) {}
  }, 600);
  try {
    const downloadResult = await plugin.download({ url: NATIVE_APK_URL, fileName: NATIVE_APK_FILE });
    if (downloadResult && downloadResult.paused) {
      // Paused by the user: keep the partial file; tapping the same button
      // ("Resume download") continues from exactly this byte (HTTP Range).
      nativeUpdate.paused = true;
      paint(Number(downloadResult.received) || 0, Number(downloadResult.total) || 0, "⏸ Pause হয়েছে");
      if (btn) { btn.disabled = false; btn.textContent = "▶ Resume download"; }
      if (summaryEl) summaryEl.textContent = "⏸ Pause হয়েছে" + (lastReceived ? " (" + fmtBytes(lastReceived) + " ডাউনলোড হয়েছে)" : "") + " — Resume চাপলে এখান থেকে শুরু হবে। × চাপলে বাতিল হবে।";
      return;
    }
    nativeUpdate.apkReady = true;
    paintUpdateProgress(Number(downloadResult && downloadResult.bytes) || lastReceived, lastTotal, "ডাউনলোড সম্পন্ন");
    if (btn) { btn.disabled = false; btn.textContent = "Install now"; }
    if (!nativeUpdate.cancelled) {
      nativeUpdate.installTried = true;
      try { await plugin.install({ fileName: NATIVE_APK_FILE }); }
      catch (e) { await offerBrowserUpdate(); }
    }
  } catch (e) {
    const msg = String((e && e.message) || e);
    const wasCancelled = nativeUpdate.cancelled || /cancel/i.test(msg);
    if (btn) { btn.disabled = false; btn.textContent = "▶ Resume download"; }
    paintUpdateProgress(lastReceived, lastTotal, wasCancelled ? "ডাউনলোড বাতিল হয়েছে" : "⏸ থেমে গেছে");
    if (summaryEl) summaryEl.textContent = wasCancelled
      ? "ডাউনলোড বাতিল হয়েছে" + (lastReceived ? " (" + fmtBytes(lastReceived) + " পর্যন্ত ডাউনলোড হয়েছিল)" : "") + " — Resume চাপলে সেখান থেকে শুরু হবে।"
      : "ডাউনলোড থেমে গেছে — Resume চাপলে যেখানে থেমেছিল সেখান থেকে শুরু হবে।";
    if (!auto && !wasCancelled) alert("Update download ব্যর্থ: " + msg + "\n\nআবার চাপলে যেখানে থেমেছিল সেখান থেকেই ডাউনলোড শুরু হবে।");
  } finally {
    nativeUpdate.busy = false;
    if (pollTimer) clearInterval(pollTimer);
    try { if (handle && handle.remove) handle.remove(); } catch (e) {}
  }
}

async function applyUpdateAndReload() {
  if (isNativeApp()) { await runNativeUpdate(false); return; }
  const btn = $("#reloadUpdateBtn");
  if (btn) { btn.disabled = true; btn.textContent = "Reloading…"; }
  // If the reload lands on the same stale bundle (cached service worker),
  // stop the popup from reappearing on every load.
  persistUpdateDismissed((($("#updateVersion") || {}).textContent || "").replace(/^v/, ""));
  hideUpdateToast();
  try {
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) await reg.update();
    }
  } catch (e) {}
  location.reload();
}

function startUpdateWatcher() {
  const badge = $("#appVersion");
  if (badge) badge.textContent = APP_VERSION;
  document.querySelectorAll(".channel-chip").forEach((chip) => { chip.textContent = APP_CHANNEL; });
  const releaseEl = $("#appReleaseDate");
  if (releaseEl) releaseEl.textContent = APP_RELEASE_DATE;
  const devVersion = $("#devVersion");
  if (devVersion) devVersion.textContent = APP_VERSION;
  const devRelease = $("#devReleaseDate");
  if (devRelease) devRelease.textContent = APP_RELEASE_DATE;
  refreshInstallButton();
  checkForUpdate();
  setInterval(checkForUpdate, UPDATE_CHECK_INTERVAL);
  window.addEventListener("focus", checkForUpdate);
  window.addEventListener("online", checkForUpdate);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") checkForUpdate();
  });
}

// ---------- Cross-platform: prevent double-tap zoom, handle orientation ----------
window.addEventListener("orientationchange", () => { setTimeout(() => window.scrollTo(0, 0), 100); });



// Bundled free-model catalogue (models-free.json, regenerated monthly by the
// "Update free model catalog" GitHub Action). Used only until the live sync
// cache is populated — so first install / offline users still see a fresh
// free model list.
async function loadBundledModelCatalog() {
  try {
    const res = await fetch("models-free.json", { cache: "no-store" });
    if (!res.ok) return false;
    const data = await res.json();
    const providers = (data && data.providers) || {};
    if (!providers || typeof providers !== "object") return false;
    BUNDLED_MODELS = providers;
    return true;
  } catch (e) { return false; }
}

// ---------- Init ----------
async function init() {
  // Chats live in IndexedDB (app data), which survives app updates and
  // "Clear cache" on Android. Ask the engine to mark this origin's storage
  // persistent so it is never evicted under storage pressure either.
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) {}
  // Skin first: the inline bootstrap already picked the saved theme before
  // paint; this re-applies validated values (and the accent palette).
  loadAppearance();
  applyAppearance();
  readRemoteModelsCache();
  loadSettings();
  loadApiKeys();
  // Load the bundled catalogue BEFORE the first render: otherwise the tiny
  // built-in template is rendered first and a saved model id that only exists
  // in models-free.json (e.g. openai/gpt-6.1-terra) is treated as retired and
  // silently replaced on every reload.
  await loadBundledModelCatalog();
  populateProviders();
  populateModels();
  wireEvents();
  wirePcHub();
  wireAppearance();
  await migrateConversationScope();
  state._profileId = await getProfileId();
  await loadEvolutions();
  // Central skills pack: refresh in the background when online (throttled
  // daily); offline chats keep using the last synced pack from storage.
  syncSkillsPack().catch(() => {});
  // Skills Marketplace catalog: bundled copy first, daily online sync after.
  loadSkillsCatalog().catch(() => {});
  await refreshAuth();
  // Keyless providers (FLM) refresh their public list in the background.
  KEYLESS_LIVE_PROVIDERS.forEach((pid) => { fetchProviderLiveModels(pid, { quiet: true }).catch(() => {}); });
  hideBrickLoader();
  const loader = $("#brickLoader");
  if (loader) loader.remove();
  startUpdateWatcher();
  // Native (APK) inference: discover downloaded GGUF models in the background
  // so the "Offline AI (native)" provider is ready before Settings is opened.
  if (nativeLlamaPlugin()) { refreshNativeModels().then(() => setTimeout(preloadSavedNativeModel, 800)).catch(() => {}); }
  // Restore the cached live list instantly, then refresh from the server.
  if (liveSyncSupported(allProviders()[state.provider])) fetchProviderLiveModels(state.provider);
}
init();

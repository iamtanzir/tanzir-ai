const APP_VERSION = "1.1.46";
const CACHE = "tanzir-ai-v57";
const ASSETS = ["./", "./index.html", "./styles.css?v=" + APP_VERSION, "./db.js?v=" + APP_VERSION, "./theme-boot.js?v=" + APP_VERSION, "./dist/app.bundle.js?v=" + APP_VERSION, "./dist/webllm.js", "./manifest.json", "./models-free.json", "./skills.json", "./skills-catalog.json", "./icon-192.png", "./icon-512.png", "./version.json",
  "./fonts/NotoSansBengali-VF.ttf",
  "./fonts/space-grotesk-latin-400-normal.woff2", "./fonts/space-grotesk-latin-500-normal.woff2", "./fonts/space-grotesk-latin-600-normal.woff2", "./fonts/space-grotesk-latin-700-normal.woff2",
  "./fonts/jetbrains-mono-latin-400-normal.woff2", "./fonts/jetbrains-mono-latin-500-normal.woff2", "./fonts/jetbrains-mono-latin-700-normal.woff2",
  "./fonts/orbitron-latin-600-normal.woff2", "./fonts/orbitron-latin-800-normal.woff2"];

self.addEventListener("install", (e) => {
  // Precache per asset: a single 404 (e.g. dist/webllm.js is deliberately not
  // shipped inside the native APK) must not abandon the whole offline cache.
  e.waitUntil(
    caches.open(CACHE).then((c) =>
      Promise.all(ASSETS.map((url) => c.add(url).catch(() => false)))
    )
  );
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener("message", (e) => {
  if (e.data === "SKIP_WAITING") self.skipWaiting();
});

// Network-first for same-origin assets, cache fallback when offline.
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // Never cache the cloud "Learn" API: responses are per-profile and must be
  // fresh (POST/DELETE already bypass this handler, but GET is cacheable).
  if (url.pathname.startsWith("/api/")) return;

  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE).then((c) => c.put(req, clone)).catch(() => {});
        }
        return res;
      })
      .catch(async () => {
        const cached = await caches.match(req);
        if (cached) return cached;
        if (req.headers.get("accept")?.includes("text/html")) {
          return (await caches.match(new Request("./index.html", { cache: "reload" }))) || Response.error();
        }
        return Response.error();
      })
  );
});

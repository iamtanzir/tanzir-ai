// Regression test for the Android-only Settings bug (15 Dec 2026):
// renderNativeHub used `ram` inside fitOf before `const ram` was
// initialised (temporal dead zone) -> ReferenceError on native only, which
// blocked the whole Settings modal. This runs the real function in a fake
// DOM so any future throw in the native hub path fails here, not on a phone.
import test from "node:test";
import assert from "node:assert/strict";
import { loadFromApp } from "./helpers/extract.mjs";

function fakeEl() {
  return {
    style: {},
    dataset: {},
    children: [],
    className: "",
    textContent: "",
    _html: "",
    set innerHTML(v) { this._html = v; },
    get innerHTML() { return this._html; },
    appendChild(c) { this.children.push(c); return c; },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    addEventListener() {},
  };
}

test("renderNativeHub renders on a native device without throwing", () => {
  const box = fakeEl();
  const els = {
    "#nativeHubList": box,
    "#nativeHubStatus": fakeEl(),
    "#nativeSearch": { value: "" },
  };
  const catalog = [
    { file: "qwen2.5-0.5b-q4_k_m.gguf", label: "Qwen2.5 0.5B", repo: "Qwen/small", bytes: 400 * 1024 * 1024, ramMb: 520, minRamMb: 1024, quant: "Q4_K_M" },
    { file: "llama-3.2-1b-q4_k_m.gguf", label: "Llama 3.2 1B", repo: "meta/llama", bytes: 800 * 1024 * 1024, ramMb: 1100, minRamMb: 4096, quant: "Q4_K_M" },
  ];
  const app = loadFromApp(["renderNativeHub"], {
    $: (sel) => els[sel] || null,
    document: { createElement: () => fakeEl() },
    nativeLlamaPlugin: () => ({ probe: true }),
    NATIVE_INFO: { totalRamMb: 4096, availMemMb: 2048, cores: 8, abi: "arm64-v8a" },
    nativeDeviceProfile: () => ({ label: "compact" }),
    NATIVE_HF_CATALOG: [],
    _hfCatalogLoading: false,
    nativeFileLabel: (f) => f,
    nativeModelOrg: () => "org",
    updateNativeStorage: () => {},
    nativeCatalogAll: () => catalog.slice(),
    nativeCatalogFor: (f) => catalog.find((m) => m.file === f) || null,
    NATIVE_MODELS: {},
    NATIVE_PARTIALS: {},
    NATIVE_LOAD_ERRORS: {},
    _nativeLoadedModel: "",
    _nativeLoadedModels: new Set(),
    _nativeDownloadName: "",
    escapeHtml: (s) => String(s),
    fmtBytes: (n) => n + " B",
    fmtNum: (n) => String(n),
    nativeSizeChip: () => "size",
  });
  assert.doesNotThrow(() => app.renderNativeHub());
  const html = box.children.map((c) => c.innerHTML).join("\n");
  // 4 GB phone: the 1B model (4 GB minimum) is locked, the 0.5B stays available.
  assert.match(html, /এই ফোনে চলবে না/);
  assert.match(html, /qwen2\.5-0\.5b-q4_k_m\.gguf/);
});

// Unit tests for app.js pure functions (vision routing, model filtering,
// content extraction, token estimate, URL normalisation). The functions are
// extracted from the real app.js source, so a rename/removal fails here.
import test from "node:test";
import assert from "node:assert/strict";
import { loadFromApp } from "./helpers/extract.mjs";

test("looksLikeChatModel keeps chat models", () => {
  const app = loadFromApp(["looksLikeChatModel"]);
  for (const id of [
    "llama-3.1-8b",
    "qwen2.5-vl-7b",
    "gpt-4o",
    "llava-vision",
    "deepseek-v4-flash",
    "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free",
  ]) assert.equal(app.looksLikeChatModel(id), true, id);
});

test("looksLikeChatModel drops non-chat products", () => {
  const app = loadFromApp(["looksLikeChatModel"]);
  for (const id of [
    "bge-m3",
    "e5-large",
    "text-embedding-3-small",
    "whisper-large-v3",
    "tts-1",
    "dall-e-3",
    "flux-schnell",
    "stable-diffusion-xl",
    "rerank-v1",
    "gpt-4o-audio-preview",
  ]) assert.equal(app.looksLikeChatModel(id), false, id);
});

test("liveModelVision reads modality fields before guessing from ids", () => {
  const app = loadFromApp(["VISION_ID_HINT", "liveModelVision"]);
  assert.equal(app.liveModelVision("x", { input_modalities: ["text", "image"] }, "m"), true);
  assert.equal(app.liveModelVision("x", { capabilities: ["vision"] }, "m"), true);
  assert.equal(app.liveModelVision("x", { architecture: { input_modalities: ["image"] } }, "m"), true);
  // Known text-only families stay false even when the id sounds visual.
  assert.equal(app.liveModelVision("x", {}, "bge-m3"), false);
  assert.equal(app.liveModelVision("x", {}, "whisper-large-v3"), false);
  // Well-known vision ids are recognised without API metadata.
  assert.equal(app.liveModelVision("x", {}, "gpt-4o"), true);
  // Unknown stays undefined (the UI then treats it as "try and see").
  assert.equal(app.liveModelVision("x", {}, "random-chat-model"), undefined);
});

test("providerSupportsImages: true / false / unknown", () => {
  const app = loadFromApp(["providerSupportsImages"]);
  assert.equal(app.providerSupportsImages({ supportsImages: true }), true);
  assert.equal(app.providerSupportsImages({ supportsImages: false }), false);
  assert.equal(app.providerSupportsImages({}), null);
  assert.equal(app.providerSupportsImages(null), false);
});

test("openAIContentText keeps text and marks images", () => {
  const app = loadFromApp(["openAIContentText"]);
  assert.equal(app.openAIContentText("hello"), "hello");
  assert.equal(app.openAIContentText([{ type: "text", text: "hi" }]), "hi");
  assert.equal(
    app.openAIContentText([
      { type: "text", text: "what is this?" },
      { type: "image_url", image_url: { url: "data:image/png;base64,AAAA" } },
    ]),
    "what is this?\n[Attached image]\n",
  );
  assert.equal(app.openAIContentText([null, "a", { type: "text", content: "b" }]), "ab");
  assert.equal(app.openAIContentText(null), "");
  assert.equal(app.openAIContentText(undefined), "");
});

test("estimateTokens counts text and image placeholders", () => {
  const app = loadFromApp(["openAIContentText", "estimateTokens"]);
  assert.equal(app.estimateTokens([]), 0);
  assert.equal(app.estimateTokens(null), 0);
  assert.equal(app.estimateTokens([{ content: "abcd" }]), 1);
  const withImage = [{ content: [{ type: "text", text: "abcd" }, { type: "image_url", image_url: { url: "data:x" } }] }];
  assert.equal(app.estimateTokens(withImage), Math.ceil((4 + "\n[Attached image]\n".length) / 4));
});

test("modelFallbackChain: selected model first, then free models, capped", () => {
  const app = loadFromApp(["modelFallbackChain"]);
  const models = [
    { id: "paid-a", free: false },
    { id: "free-b", free: true },
    { id: "free-c", free: true },
    { id: "free-d", free: true },
  ];
  const chain = (primary, list, max) => app.modelFallbackChain(primary, list, max).join(",");
  assert.equal(chain("free-c", models), "free-c,free-b,free-d");
  assert.equal(chain("free-c", models, 2), "free-c,free-b");
  assert.equal(chain("", models), "free-b,free-c,free-d");
  assert.equal(chain("paid-a", models), "paid-a,free-b,free-c");
  assert.equal(chain("solo", null), "solo");
});

test("isRetryableModelError: retries limits/server/network only", () => {
  const app = loadFromApp(["isRetryableModelError"]);
  const err = (props) => Object.assign(new Error("x"), props);
  assert.equal(app.isRetryableModelError(err({ status: 429 })), true);
  assert.equal(app.isRetryableModelError(err({ status: 500 })), true);
  assert.equal(app.isRetryableModelError(err({ status: 503 })), true);
  assert.equal(app.isRetryableModelError(err({ status: 400 })), false);
  assert.equal(app.isRetryableModelError(err({ status: 401 })), false);
  assert.equal(app.isRetryableModelError(err({ status: 404 })), false);
  assert.equal(app.isRetryableModelError(err({ name: "AbortError", status: 429 })), false);
  assert.equal(app.isRetryableModelError(null), false);
});

test("extractUrls finds, dedupes and caps links", () => {
  const app = loadFromApp(["extractUrls"]);
  assert.equal(
    app.extractUrls("দেখো https://a.example/x আর https://a.example/x, https://b.example/y\u0964 আর https://c.example/z").join(" "),
    "https://a.example/x https://b.example/y",
  );
  assert.equal(app.extractUrls("https://only.example/path?q=1.").join(" "), "https://only.example/path?q=1");
  assert.equal(app.extractUrls("no links here").length, 0);
  assert.equal(app.extractUrls("https://a.example https://b.example", 1).join(" "), "https://a.example");
});

test("fetchReadablePage reads through r.jina.ai and degrades to empty", async () => {
  const calls = [];
  const stub = async (url) => { calls.push(url); return { ok: true, text: async () => "x".repeat(50) }; };
  const app = loadFromApp(["fetchReadablePage"], { fetch: stub, setTimeout, clearTimeout, AbortController });
  assert.equal(await app.fetchReadablePage("https://example.com", 1000, 10), "x".repeat(10));
  assert.deepEqual(calls, ["https://r.jina.ai/https://example.com"]);

  const notOk = loadFromApp(["fetchReadablePage"], { fetch: async () => ({ ok: false, text: async () => "" }), setTimeout, clearTimeout, AbortController });
  assert.equal(await notOk.fetchReadablePage("https://example.com"), "");

  const throwing = loadFromApp(["fetchReadablePage"], { fetch: async () => { throw new TypeError("Failed to fetch"); }, setTimeout, clearTimeout, AbortController });
  assert.equal(await throwing.fetchReadablePage("https://example.com"), "");
});

test("runSafely isolates a failing panel render", () => {
  const app = loadFromApp(["runSafely"], { console: { warn() {}, log() {} } });
  assert.equal(app.runSafely(() => 42), 42);
  assert.equal(app.runSafely(() => { throw new Error("boom"); }, "panel"), undefined);
});

test("openModal shows the modal even when a render throws", () => {
  const modal = { style: {} };
  const app = loadFromApp(["runSafely", "openModal"], {
    console: { warn() {}, log() {} },
    $: (sel) => (sel === "#settingsModal" ? modal : null),
  });
  let secondRan = 0;
  const ok = app.openModal("settingsModal", [
    () => { throw new Error("boom"); },
    () => { secondRan++; },
  ]);
  assert.equal(ok, true);
  assert.equal(modal.style.display, "flex");
  assert.equal(secondRan, 1);
  // A missing modal is a no-op, not a crash.
  assert.equal(app.openModal("missingModal", [() => { throw new Error("never runs"); }]), false);
});

test("mdNormalizeBaseUrl strips slashes and chat path", () => {
  const app = loadFromApp(["mdNormalizeBaseUrl"]);
  assert.equal(app.mdNormalizeBaseUrl("  https://api.example.com/v1/chat/completions/ "), "https://api.example.com/v1");
  assert.equal(app.mdNormalizeBaseUrl("https://api.example.com/v1///"), "https://api.example.com/v1");
  assert.equal(app.mdNormalizeBaseUrl(""), "");
  assert.equal(app.mdNormalizeBaseUrl(null), "");
});

// Drop the WebGPU runtime from the Android asset bundle.
//
// `npx cap sync android` copies all of dist/ into the APK, including
// dist/webllm.js (~6 MB). The APK never loads it: offline AI runs llama.cpp
// natively (LlamaNativePlugin) and app.js refuses to import WebLLM when
// Capacitor reports a native platform. Removing the file is the single
// biggest size win available without touching the native engine.
//
// Run after every `cap sync android`; `npm run mobile:sync` does it for you,
// and the Android CI workflow calls it explicitly.
"use strict";
const fs = require("fs");
const path = require("path");

const target = path.join(__dirname, "..", "android", "app", "src", "main", "assets", "public", "webllm.js");
if (!fs.existsSync(target)) {
  console.log("native assets: webllm.js already absent");
  process.exit(0);
}
const mb = (fs.statSync(target).size / (1024 * 1024)).toFixed(2);
fs.unlinkSync(target);
console.log(`native assets: removed webllm.js (${mb} MB) — native llama.cpp is used instead`);

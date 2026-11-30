# Laya on-device (browser/mobile) — feasibility plan

Status: **planned, not implemented**. This document records what was verified
against the upstream repos on 30 Nov 2026.

## Short answer

Technically **yes**: Laya has an official TypeScript runtime (`laya-ts`) that runs
in the browser with `onnxruntime-web` (WebGPU, WASM fallback). The model files can
be downloaded once and kept in Cache Storage / IndexedDB, so no Python, no server
and no API key are needed afterwards.

The practical blocker is **size**: the smallest published ONNX checkpoints found
were about **300–650 MB**. That is far above the current ~100 MB offline-cache
target, and mobile RAM / WebGPU support varies.

## Verified facts

- `NandhaKishorM/laya/laya-ts/README.md` states:
  - "TypeScript inference for Laya ... on Node and the browser via split ONNX
    (`encoder.onnx` + `head.onnx`)."
  - Browser example: `Agent.load("https://example.com/models/laya")` where the
    directory serves `encoder.onnx`, `head.onnx`, `tokenizer.json`,
    `rl_agent_config.json`.
  - `onnxruntime-node` / `onnxruntime-web` are optional peer deps loaded lazily.
  - Export tool: `python laya-ts/scripts/export_onnx.py --model-dir <ckpt> --out-dir ./model`.
- Model sizes observed via Hugging Face API:
  - `convaiinnovations/laya`: `model.safetensors` 843 MB (repo 2.37 GB).
  - `convaiinnovations/laya-multilingual`: `model.safetensors` 644 MB (repo 678 MB).
  - `soyelmismo/laya-multilingual-onnx`: int8 `model.onnx` 326 MB + tokenizer 34 MB.
  - `gtang0115/laya-quantized`: wo4 315 MB + tokenizer 34 MB.
  - `nvkudva/laya-onnx-q8`: encoder q8 468 MB + head q8 53 MB (split, rename needed).
  - `inferenceprince/laya-onnx-int8`: 609 MB.
- `laya-ts` is **not published on npm** under that name as of this check; it must
  be vendored from the GitHub repo or installed from a git URL/subfolder.

## Why the current Python service is not enough

A mobile browser cannot execute Python, `torch` or `transformers`. The existing
`laya/laya_service.py` therefore stays a **desktop/local-server** option. The
browser path needs the ONNX runtime and converted weights.

## Proposed implementation (in order)

1. Vendor `laya-ts/src` (Apache-2.0) + add `onnxruntime-web` as a dependency.
   Compile/bundle it with the existing Rollup setup.
2. Add a **"Download Laya model"** action that fetches an int8 split ONNX bundle
   with progress and writes it to Cache Storage (`laya-model-v1`) under the file
   names `laya-ts` expects (`encoder.onnx`, `head.onnx`, `tokenizer.json`,
   `rl_agent_config.json`). Use `Cache API` for large binaries and IndexedDB only
   for metadata/version.
3. Expose a JS helper `layaDecide(text)` that loads from cache and calls
   `Agent.predict` with the standard questions (`task`, `needs_generation`,
   `injection`), returning the same shape as the Python service.
4. Wire it into the existing "Laya Decision (local)" provider: try the in-browser
   model first; if not downloaded, offer a download button instead of an error.
5. Keep the Python service as fallback for desktop users who already have it
   running at `127.0.0.1:8765`.
6. Raise the documented offline-cache budget from ~100 MB to ~350 MB, or make the
   model strictly opt-in/download-on-demand so default installs stay small.

## Risks / decisions needed

- A 300 MB+ first download on mobile data is expensive; show the size and require
  confirmation. Keep Wi-Fi-only hint if possible.
- WebGPU is not universal; WASM fallback is slower but works.
- A hard 100 MB cache limit would require a smaller substitute model (e.g. a
  compact Transformers.js classifier) rather than real Laya weights.
- Model/license files must be attributed (Apache-2.0) and the source version
  pinned.

## Acceptance criteria

- [ ] A fresh mobile browser can download the model once with visible progress.
- [ ] Second run works offline with zero network calls.
- [ ] `Agent.predict` returns task/generation/injection decisions in-browser.
- [ ] No API key, no server, no external request during a decision.
- [ ] Default app size and first load are unchanged; model is opt-in.

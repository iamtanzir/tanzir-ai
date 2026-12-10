# Offline vision + voice roadmap (mtmd & sherpa-onnx)

Design notes for reaching parity with the best offline apps, based on
public API surfaces of the libraries we already vendor (llama.cpp `mtmd`)
and architecture-level study of a competitor APK. Everything below is an
original implementation plan for Mr.Robot — no third-party code is copied.

## Status today

| Capability | Mr.Robot |
|---|---|
| Offline chat (GGUF, llama.cpp JNI) | ✅ multi-model residency, KV prefix reuse + snapshots |
| Words in photos (OCR) | ✅ ML Kit bundled OCR → text for any model |
| Full vision (describe photos) | ⏳ this plan |
| Offline voice chat (STT + TTS) | ⏳ this plan |
| CPU-variant backends | ⏳ needs dynamic loading + device tests |

## Vision with mtmd (llama.cpp multimodal)

The vendored llama.cpp already ships `tools/mtmd` (`mtmd_init_from_file`,
`mtmd_tokenize`, `mtmd_encode_chunk`, `mtmd_batch_encode`, …). LlamaPal's
shape — which we will mirror with original code — is:

1. **Projector as a downloadable add-on.** Vision GGUFs ship a separate
   `mmproj-*.gguf` projector file. The hub marks such models "Photos",
   downloads model + projector (size-checked against free space, SHA-256
   verified like model downloads), and stores both in the model folder.
2. **Load on demand, release when idle.** `nativeLoadVisionProjector(handle,
   mmprojPath)` calls `mtmd_init_from_file(mmproj, model, params)` after the
   text model loads; the projector is unloaded when the model is unloaded
   or after an idle timeout to free RAM (~hundreds of MB).
3. **Prompt chunking.** The chat template text is split at the image
   placeholder; `mtmd_tokenize` turns text/image chunks into token ids +
   an image embedding. Prefill decodes text chunks with our existing
   batch path and image chunks via `mtmd_encode_chunk` + decode — the
   sampler loop afterwards is unchanged.
4. **Encode-ahead.** While the user is still typing/confirming, the image
   can be encoded on the worker thread (`encodeImageAhead` equivalent), so
   Send doesn't pay the vision-encode latency.
5. **Token budgets.** Vision models cap image tokens (e.g. 256–1024);
   images are downscaled on-device (max edge ~1024px) before encoding.
6. **mrope check.** Some projectors/models need `--image-min-tokens` /
   mrope handling (`visionUsesMrope` equivalent) — handled inside mtmd
   params per model family in the catalog metadata.

Build integration: compile `tools/mtmd` core sources (mtmd.cpp, clip/model
files for the families we catalog: gemma4v, llava/qwen-vl class) into
`libmrrobot_llama`, or as a separate `libmtmd.so` linked by our JNI lib.
MTMD_VIDEO stays OFF (no ffmpeg dependency).

Verification gate before shipping: on-device/emulator run with a small
vision model (e.g. Gemma 3 4B + mmproj) — load projector, send a photo,
confirm streamed description, confirm text-only chats still work, and
confirm RAM returns after unload.

## Offline voice (sherpa-onnx)

Same pattern, separate components downloaded once (resumable, checksummed):

- **Ears (STT):** sherpa-onnx offline recognizer (Parakeet/Moonshine-class
  GGUF/ONNX models) behind a small JNI/audio-capture pipeline with Silero
  VAD endpointing.
- **Voice (TTS):** sherpa-onnx OfflineTts (Supertonic/Piper-class) with a
  PCM player; the existing sentence-chunked `speechSynthesis` path is
  replaced on Android when the component is installed.
- **Brain:** the already-downloaded chat model — voice mode is a UI shell
  (mic → STT → native chat → TTS) with per-component readiness rows like
  the reference apps ("A brain / Ears / A voice").

## GGML CPU all-variants

Enabling `GGML_CPU_ALL_VARIANTS` (requires `GGML_BACKEND_DL` +
shared-libs build) ships per-ISA ggml backends (`armv8.0 … armv9.2`) and
selects at runtime by CPU features. Deferred until we can verify backend
loading on physical devices across SoC tiers — a loading failure there
would break all offline chat, so it ships only with device evidence.

## Engine probe

A lightweight pre-load verdict follows the same shape: read free RAM,
cores, ABI and model size/quant, and warn/block before a load that cannot
fit (today: advisory chip + RAM guards). A timed micro-benchmark at first
load can later feed the speed badge shown on model cards.

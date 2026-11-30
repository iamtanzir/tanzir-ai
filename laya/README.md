# Laya Decision Engine (optional, local, keyless)

Adds [NandhaKishorM/laya](https://github.com/NandhaKishorM/laya) to Mr.Robot as a
**Layer-1 decision router / guardrail**. Laya is a non-autoregressive System-1
decision engine: typed answers, calibrated probabilities, a conformal prediction
set, abstain and out-of-distribution flags — no text generation, no API key.

It runs on your own machine at `http://127.0.0.1:8765` and exposes an
OpenAI-compatible `/v1/chat/completions` endpoint, so the app can select it like
any other provider.

## Install (one time)

```powershell
cd laya
uv venv .venv
uv pip install --python .venv/Scripts/python.exe laya
```

macOS/Linux: `uv pip install --python .venv/bin/python laya`.

Python 3.10+ is required. The first start downloads the fast multilingual
encoder from Hugging Face and warms it up (~30 s); after that each decision is
about 1 s on CPU and works offline.

## Run

```powershell
.venv/Scripts/python.exe laya_service.py
```

Then in Mr.Robot: **Provider → Laya Decision (local)** → Send. Health check:
`http://127.0.0.1:8765/health`.

## Optional settings

| Env var | Default | Meaning |
|---|---|---|
| `LAYA_PORT` | `8765` | local port |
| `LAYA_HOST` | `127.0.0.1` | bind address (keep loopback!) |
| `LAYA_TOKEN` | empty | if set, require `Authorization: Bearer <token>` |
| `LAYA_MODEL` | `convaiinnovations/laya-multilingual` | laya encoder name (100+ languages) |
| `LAYA_BACKBONE` | empty | use the vega engine instead, e.g. `4b`, `gemma-1b`, or a Hub repo id |

Example: `LAYA_TOKEN=mysecret LAYA_BACKBONE=4b .venv/Scripts/python.exe laya_service.py`

The app currently sends no Authorization header for this provider, so leave
`LAYA_TOKEN` unset unless you add a custom provider with that header.

## What it decides

For every message it returns three typed decisions:

- `task` — choice of `greeting`, `coding`, `wash_recipe`, `costing`, `hr_law`,
  `memory`, or `general`.
- `needs_generation` — probability that an open-ended LLM answer is needed.
- `injection` — probability of a prompt-injection / instruction-override attempt.

The reply includes `route`, `abstain`, `unbound`, the prediction set and the
suggested next layer. Gate on `route`, never on a raw confidence number.

This is a **decision layer**, not a chat model: it tells the system which local
engine or gateway to use; it does not write the final answer.

## Privacy

Binds to loopback only. No key, no analytics, no telemetry from this service.
Only the one-time public model download touches the network.

#!/usr/bin/env node
/*
 * Provider health probe — checks that the keyless built-in providers really
 * answer, instead of trusting a list that drifts when free gateways change.
 *
 * Usage:
 *   node scripts/probe-providers.mjs            # GET /models + CORS check
 *   node scripts/probe-providers.mjs --chat     # ... and a tiny chat request
 *   node scripts/probe-providers.mjs --json     # machine-readable output
 *   node scripts/probe-providers.mjs --timeout 30000
 *
 * Only providers with needsKey:false and a public endpoint are probed;
 * keyed providers and localhost/self-hosted ones are skipped. The script is
 * read-only and always exits 0 (it is a report, not a gate) unless the
 * provider table itself cannot be parsed.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const asJson = args.includes("--json");
const withChat = args.includes("--chat");
const timeoutArg = args.indexOf("--timeout");
const TIMEOUT_MS = timeoutArg >= 0 ? Number(args[timeoutArg + 1]) || 20000 : 20000;
const ORIGIN = "https://iamtanzir.github.io";

// Parse the shipped BUILTIN_PROVIDERS literal (same flat shape the claims
// guard counts), so the probe always matches the real catalog.
function readProviders() {
  const src = fs.readFileSync(path.join(root, "app.js"), "utf8");
  const block = src.match(/const BUILTIN_PROVIDERS\s*=\s*\{([\s\S]*?)\n\};/);
  if (!block) throw new Error("BUILTIN_PROVIDERS not found in app.js");
  const body = block[1];
  const starts = [...body.matchAll(/^ {2}([a-z0-9-]+):\s*\{/gm)];
  return starts.map((m, i) => {
    const chunk = body.slice(m.index + m[0].length, i + 1 < starts.length ? starts[i + 1].index : body.length);
    const str = (re) => { const hit = chunk.match(re); return hit ? hit[1] : ""; };
    return {
      id: m[1],
      type: str(/type:\s*"([^"]+)"/),
      endpoint: str(/endpoint:\s*"([^"]+)"/),
      needsKey: /needsKey\s*:\s*true/.test(chunk),
      firstModel: str(/models:\s*\[\s*\{\s*id:\s*"([^"]+)"/),
    };
  });
}

function modelsUrl(endpoint, type) {
  const ep = String(endpoint || "").replace(/\/+$/, "");
  if (type === "anthropic") return ep.replace(/\/messages\/?$/, "") + "/models";
  if (/\/chat\/completions\/?$/i.test(ep)) return ep.replace(/\/chat\/completions\/?$/i, "/models");
  return "";
}

function isLocal(endpoint) {
  return /localhost|127\.0\.0\.1|\[::1\]/i.test(String(endpoint || ""));
}

async function timedFetch(url, init) {
  const t0 = Date.now();
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
  const text = await res.text();
  return { res, text, ms: Date.now() - t0 };
}

async function probe(p) {
  const out = { id: p.id, models: null, cors: null, chat: null, error: "" };
  const url = modelsUrl(p.endpoint, p.type);
  try {
    if (url) {
      const { res, ms } = await timedFetch(url, { headers: { Origin: ORIGIN, "User-Agent": "Mozilla/5.0" } });
      out.models = { status: res.status, ms };
      out.cors = res.headers.get("access-control-allow-origin") || "none";
    } else {
      out.models = { status: "no /models route", ms: 0 };
    }
    if (withChat && p.firstModel) {
      const body = JSON.stringify({
        model: p.firstModel,
        max_tokens: 16,
        temperature: 0,
        messages: [{ role: "user", content: "Reply with exactly: ok" }],
      });
      const headers = { "Content-Type": "application/json", Origin: ORIGIN, "User-Agent": "Mozilla/5.0" };
      if (p.type === "anthropic") {
        headers["anthropic-version"] = "2023-06-01";
      } else {
        headers.Accept = "application/json";
      }
      const chatUrl = p.type === "anthropic" ? p.endpoint : p.endpoint;
      const { res, text, ms } = await timedFetch(chatUrl, { method: "POST", headers, body });
      out.chat = { status: res.status, ms, snippet: text.replace(/\s+/g, " ").slice(0, 120) };
    }
  } catch (e) {
    out.error = e && e.name === "TimeoutError" ? `timeout after ${TIMEOUT_MS}ms` : String((e && e.message) || e);
  }
  return out;
}

const providers = readProviders()
  .filter((p) => !p.needsKey && p.endpoint && !isLocal(p.endpoint) && (p.type === "openai" || p.type === "anthropic"));
if (!providers.length) {
  console.error("No keyless public providers found to probe.");
  process.exit(0);
}
const results = await Promise.all(providers.map(probe));
if (asJson) {
  console.log(JSON.stringify({ probedAt: new Date().toISOString(), withChat, results }, null, 2));
} else {
  console.log(`Probing ${results.length} keyless providers (chat: ${withChat ? "yes" : "no"}, timeout ${TIMEOUT_MS}ms)\n`);
  for (const r of results) {
    const models = r.models ? `${r.models.status}${r.models.ms ? ` ${r.models.ms}ms` : ""}` : "—";
    const chat = r.chat ? `${r.chat.status} ${r.chat.ms}ms${r.chat.snippet ? ` · ${r.chat.snippet}` : ""}` : (withChat ? "no model id" : "skipped");
    console.log(`${r.id.padEnd(12)} models=${String(models).padEnd(14)} cors=${String(r.cors || "none").padEnd(6)} chat=${chat}${r.error ? `  ERROR: ${r.error}` : ""}`);
  }
  console.log("\nNote: 401/403 on chat means a key is required (not keyless) — do not list it as free.");
}

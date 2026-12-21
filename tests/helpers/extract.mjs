// Test-only helper: pull named top-level declarations (functions or consts)
// out of app.js and run them in an isolated vm context.
//
// Why: app.js is one big browser module (DOM, localStorage, fetch at the top
// level), so it cannot be imported by Node tests. Extracting just the pure
// declarations by name lets us test their real shipped source without
// touching app.js itself. If one is renamed or removed the extraction throws,
// which is exactly the regression signal we want.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(here, "..", "..");
export const APP_JS = path.join(REPO_ROOT, "app.js");

const REGEX_AFTER_KEYWORDS = new Set([
  "return", "typeof", "case", "in", "of", "delete", "void", "throw",
  "else", "do", "yield", "await",
]);

// A `/` starts a regex literal (not division) at expression starts.
function isRegexStart(src, slashIndex) {
  let j = slashIndex - 1;
  while (j >= 0 && /\s/.test(src[j])) j--;
  if (j < 0) return true;
  if ("(,=:[!&|?{};+-*%<>~^".includes(src[j])) return true;
  let k = j;
  while (k >= 0 && /[A-Za-z]/.test(src[k])) k--;
  return REGEX_AFTER_KEYWORDS.has(src.slice(k + 1, j + 1));
}

function skipRegex(src, start) {
  let i = start + 1;
  let inClass = false;
  while (i < src.length) {
    const c = src[i];
    if (c === "\\") { i += 2; continue; }
    if (c === "\n") break; // not a regex after all — treat as division
    if (c === "[") inClass = true;
    else if (c === "]") inClass = false;
    else if (c === "/" && !inClass) { i++; break; }
    i++;
  }
  while (i < src.length && /[a-z]/i.test(src[i])) i++;
  return i;
}

// Extract one named declaration from app.js source:
//   function NAME(...) { ... }   -> balanced braces
//   const NAME = ...;            -> terminating semicolon at depth 0
export function extractDeclaration(src, name) {
  const fn = new RegExp(`^(?:async\\s+)?function ${name}\\(`, "m").exec(src);
  const cn = fn ? null : new RegExp(`^const ${name}\\s*=`, "m").exec(src);
  const m = fn || cn;
  if (!m) throw new Error(`declaration ${name} not found in app.js`);
  const isFunction = !!fn;
  const start = m.index;
  let i = start;
  let mode = "code";
  let depth = 0;
  let started = false;
  const stack = []; // saved { mode, depth } for template `${ ... }` sections
  while (i < src.length) {
    const c = src[i];
    const d = src[i + 1];
    if (mode === "code") {
      if (c === "/" && d === "/") { mode = "line"; i += 2; continue; }
      if (c === "/" && d === "*") { mode = "block"; i += 2; continue; }
      if (c === "'") { mode = "single"; i++; continue; }
      if (c === '"') { mode = "double"; i++; continue; }
      if (c === "`") { mode = "template"; i++; continue; }
      if (c === "/" && isRegexStart(src, i)) { i = skipRegex(src, i); continue; }
      if (c === "{") { depth++; started = true; i++; continue; }
      if (c === "}") {
        if (depth > 0) {
          depth--;
          i++;
          // End of the function body only when no template expression is open.
          if (isFunction && started && depth === 0 && !stack.length) return src.slice(start, i);
          continue;
        }
        if (stack.length) { const top = stack.pop(); depth = top.depth; mode = top.mode; i++; continue; }
        i++;
        continue;
      }
      if (!isFunction && c === ";" && depth === 0 && !stack.length) {
        return src.slice(start, i + 1);
      }
      i++;
      continue;
    }
    if (mode === "line") { if (c === "\n") mode = "code"; i++; continue; }
    if (mode === "block") {
      if (c === "*" && d === "/") { mode = "code"; i += 2; } else i++;
      continue;
    }
    if (mode === "single" || mode === "double") {
      const quote = mode === "single" ? "'" : '"';
      if (c === "\\") { i += 2; continue; }
      if (c === quote) mode = "code";
      i++;
      continue;
    }
    // template literal
    if (c === "\\") { i += 2; continue; }
    if (c === "`") { mode = "code"; i++; continue; }
    if (c === "$" && d === "{") { stack.push({ mode: "template", depth }); depth = 0; mode = "code"; i += 2; continue; }
    i++;
  }
  throw new Error(`unterminated declaration ${name} in app.js`);
}

// Load the named declarations into one vm context so they can reference each
// other (e.g. liveModelVision uses VISION_ID_HINT, estimateTokens uses
// openAIContentText).
export function loadFromApp(names, globals = {}) {
  const src = fs.readFileSync(APP_JS, "utf8");
  const code = names.map((n) => extractDeclaration(src, n)).join("\n\n");
  const context = vm.createContext({ console, ...globals });
  vm.runInContext(code, context, { filename: "app-declarations.js" });
  for (const n of names) {
    // Top-level `const` is lexical, not a property of the context object.
    if (!vm.runInContext(`typeof ${n} !== "undefined"`, context)) {
      throw new Error(`declaration ${n} did not load`);
    }
  }
  return context;
}

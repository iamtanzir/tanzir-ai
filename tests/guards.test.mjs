// Guard-script tests: the shipped tree must pass its own guards, and the
// claims guard must actually fail when public numbers drift (that is the
// whole point of it). Fixtures are built in a temp dir so nothing in the
// repo is touched.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { REPO_ROOT } from "./helpers/extract.mjs";

const node = process.execPath;

function runNode(args, cwd, env = process.env) {
  return spawnSync(node, args, { cwd, encoding: "utf8", env });
}

test("the shipped tree passes every guard", () => {
  for (const script of ["scripts/check-versions.js", "scripts/check-claims.js", "scripts/check-no-sparkle.mjs"]) {
    const r = runNode([script], REPO_ROOT);
    assert.equal(r.status, 0, `${script} failed:\n${r.stdout}\n${r.stderr}`);
  }
});

// One minimal repo-shaped fixture for the claims guard.
function makeClaimsFixture({ providers = 3, bannerCount = 3, readmeCount = 3, bannerUrl = true } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mrrobot-claims-"));
  fs.mkdirSync(path.join(dir, "scripts"));
  fs.mkdirSync(path.join(dir, "docs"));
  fs.copyFileSync(
    path.join(REPO_ROOT, "scripts", "check-claims.js"),
    path.join(dir, "scripts", "check-claims.js"),
  );
  const entries = Array.from({ length: providers }, (_, i) => `  p${i}: { id:"p${i}" },`).join("\n");
  fs.writeFileSync(path.join(dir, "app.js"), `const BUILTIN_PROVIDERS = {\n${entries}\n};\n`);
  fs.writeFileSync(
    path.join(dir, "README.md"),
    `${readmeCount} built-in providers, 305+ presets from the live catalog.\n`,
  );
  fs.writeFileSync(
    path.join(dir, "docs", "banner.svg"),
    `<svg>${bannerCount} built-in · ${bannerUrl ? "github.com/iamtanzir/tanzir-ai" : "tanzir-ai"} · Windows macOS Linux Android iOS</svg>`,
  );
  return dir;
}

function runClaims(dir) {
  // VERCEL would downgrade banner checks to warnings; tests want the strict path.
  const env = { ...process.env };
  delete env.VERCEL;
  return runNode([path.join("scripts", "check-claims.js")], dir, env);
}

function withFixture(options, fn) {
  const dir = makeClaimsFixture(options);
  try {
    fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test("claims guard passes when numbers match the code", () => {
  withFixture({}, (dir) => {
    const r = runClaims(dir);
    assert.equal(r.status, 0, r.stdout + r.stderr);
  });
});

test("claims guard fails when the banner count drifts", () => {
  withFixture({ bannerCount: 4 }, (dir) => {
    const r = runClaims(dir);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /banner claims 4 built-in but BUILTIN_PROVIDERS has 3/);
  });
});

test("claims guard fails when README prose drifts", () => {
  withFixture({ readmeCount: 4 }, (dir) => {
    const r = runClaims(dir);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /README must state "3 built-in providers"/);
  });
});

test("claims guard fails when the banner lacks the full repo URL", () => {
  withFixture({ bannerUrl: false }, (dir) => {
    const r = runClaims(dir);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /full repo URL github\.com\/iamtanzir\/tanzir-ai/);
  });
});

#!/usr/bin/env node
/*
 * One-command stable release version bump.
 *
 * Usage:
 *   node scripts/bump-version.js <new-version> ["Release date label"] [--force]
 *   npm run bump -- 1.1.18 "17 Nov 2026"
 *
 * Updates every machine-checked version reference, demotes the previous
 * "current stable" heading in README.md / CHANGELOG.md, inserts a fresh
 * release skeleton, bumps the service-worker cache tag, and runs
 * scripts/check-versions.js at the end so a mismatched release can never
 * ship. Only the actual release notes stay yours to write — see the final
 * printed checklist.
 *
 * A version number marks a shipped batch, not every fix. The cadence guard
 * below refuses to bump for a single commit or within 12 hours of the last
 * tag; use --force only for a genuine security/crash hotfix. Web-only fixes
 * that do not deserve a release use scripts/bump-cache.js instead.
 */
const fs = require("fs");
const path = require("path");
const child = require("child_process");

const root = path.resolve(__dirname, "..");
const [, , newVersion, dateLabel] = process.argv;

if (!newVersion || !/^\d+\.\d+\.\d+$/.test(newVersion)) {
  console.error("✖ Usage: node scripts/bump-version.js <x.y.z> [\"Release date label\"] [--force]");
  process.exit(1);
}

// --- Release cadence guard -------------------------------------------------
// Encrypted-DNS sets the standard for this account: work accumulates as normal
// commits and one tag marks a finished batch. Refuse the "one small fix = one
// new version" churn, and make --force a conscious decision.
const force = process.argv.includes("--force");
const MIN_GAP_HOURS = Number(process.env.RELEASE_MIN_GAP_HOURS || 12);
const git = (args) =>
  child.execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();

function releaseCadence() {
  try {
    const lastTag = git([
      "for-each-ref", "--sort=-creatordate", "--count=1",
      "--format=%(refname:short)", "refs/tags",
    ]);
    if (!lastTag) return null;
    const commits = Number(git(["rev-list", "--count", lastTag + "..HEAD"]));
    const taggedAt = Number(git(["log", "-1", "--format=%ct", lastTag])) * 1000;
    return {
      lastTag,
      commits,
      hours: (Date.now() - taggedAt) / 3600000,
      log: commits
        ? git(["log", "--oneline", lastTag + "..HEAD"]).split("\n").slice(0, 8).join("\n")
        : "",
    };
  } catch {
    return null; // not a git checkout (zip download / shallow build) — never block
  }
}

const cadence = releaseCadence();
if (cadence && !force) {
  const tooFewCommits = cadence.commits < 2;
  const tooSoon = cadence.hours < MIN_GAP_HOURS;
  if (tooFewCommits || tooSoon) {
    console.error("✖ Release cadence guard — this is version churn, not a release.");
    console.error(
      "   Last tag: " + cadence.lastTag + " (" + cadence.hours.toFixed(1) +
      "h ago), commits since: " + cadence.commits
    );
    if (cadence.log) {
      console.error("   Commits since " + cadence.lastTag + ":");
      console.error(cadence.log.split("\n").map((l) => "     " + l).join("\n"));
    }
    if (tooFewCommits) {
      console.error("   · Only " + cadence.commits + " commit since the last tag — batch more work instead of one version per fix.");
    }
    if (tooSoon) {
      console.error("   · Last release was " + cadence.hours.toFixed(1) + "h ago (minimum " + MIN_GAP_HOURS + "h) — let fixes accumulate.");
    }
    console.error("");
    console.error("   Keep the changes on main and fold them into the next release.");
    console.error("   Web-only fix? `node scripts/bump-cache.js` refreshes the cache with no version change.");
    console.error("   Genuine security/crash hotfix or one large release? Re-run with --force.");
    process.exit(1);
  }
}

// --- Churn guard -----------------------------------------------------------
// Even --force must not mint a release on top of recent ones: five tags went
// out in one day on 21 Dec 2026 by repeatedly forcing. An owner-approved
// release sets RELEASE_FORCE_OWNER=1 explicitly.
if (force && process.env.RELEASE_FORCE_OWNER !== "1") {
  try {
    const recent = git([
      "for-each-ref", "--sort=-creatordate", "--count=10",
      "--format=%(creatordate:unix) %(refname:short)", "refs/tags",
    ])
      .split("\n")
      .filter(Boolean)
      .map((line) => line.split(" "))
      .filter(([ts]) => Date.now() / 1000 - Number(ts) < 24 * 3600)
      .map(([, name]) => name);
    if (recent.length >= 1) {
      console.error("✖ Version churn guard — " + recent.length + " tag(s) in the last 24h: " + recent.join(", "));
      console.error("   Batch the work on the current version instead (same-version binary refresh is allowed).");
      console.error("   Owner explicitly asked for a release just now? Re-run with RELEASE_FORCE_OWNER=1.");
      process.exit(1);
    }
  } catch {
    // No git history / tags: never block a build for this.
  }
}

const pkgPath = path.join(root, "package.json");
const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
const oldVersion = pkg.version;
const oldEsc = oldVersion.replace(/\./g, "\\.");

if (newVersion === oldVersion) {
  console.error("✖ New version equals current version (" + oldVersion + ").");
  process.exit(1);
}

const releaseShort = dateLabel || new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const releaseLong = dateLabel || new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
const releaseIso = new Date().toISOString().slice(0, 10);

const read = (f) => fs.readFileSync(path.join(root, f), "utf8");
const write = (f, content) => fs.writeFileSync(path.join(root, f), content);
const replaceAllLiteral = (f, from, to) => write(f, read(f).split(from).join(to));
const replaceRegex = (f, regex, to) => write(f, read(f).replace(regex, to));

const updatedSwCache = () => {
  const m = read("sw.js").match(/const CACHE\s*=\s*"tanzir-ai-v(\d+)"/);
  return "tanzir-ai-v" + (Number(m[1]) + 1);
};
const newSwCache = updatedSwCache();

// --- 1. package.json / lock / manifest / app.js / sw.js / index.html / banner
replaceAllLiteral("package.json", oldVersion, newVersion);
replaceAllLiteral("package-lock.json", "\"version\": \"" + oldVersion + "\"", "\"version\": \"" + newVersion + "\"");
replaceAllLiteral("manifest.json", oldVersion, newVersion);
replaceAllLiteral("sw.js", 'const APP_VERSION = "' + oldVersion + '"', 'const APP_VERSION = "' + newVersion + '"');
replaceRegex("sw.js", /const CACHE\s*=\s*"tanzir-ai-v\d+"/, 'const CACHE = "' + newSwCache + '"');
replaceAllLiteral("app.js", 'const APP_VERSION = "' + oldVersion + '"', 'const APP_VERSION = "' + newVersion + '"');
replaceRegex("app.js", /const APP_RELEASE_DATE = "[^"]*"/, 'const APP_RELEASE_DATE = "' + releaseShort + '"');
replaceAllLiteral("desktop/src-tauri/tauri.conf.json", '"version": "' + oldVersion + '"', '"version": "' + newVersion + '"');
replaceRegex("desktop/src-tauri/Cargo.toml", /^version\s*=\s*"[^"]+"/m, 'version = "' + newVersion + '"');
replaceAllLiteral("index.html", oldVersion, newVersion);
replaceRegex("index.html", /<span id="appReleaseDate">[^<]*<\/span>/, '<span id="appReleaseDate">' + releaseShort + '</span>');
replaceRegex("index.html", /<span id="devReleaseDate">[^<]*<\/span>/, '<span id="devReleaseDate">' + releaseShort + '</span>');

// --- 2. README: intentionally untouched. It carries no version number —
// versions live in GitHub tags/releases and the badges there are dynamic.

// --- 3. version.json: fresh skeleton (update notes afterwards — they show in the popup)
{
  const skeleton = {
    version: newVersion,
    channel: "Stable",
    date: releaseIso,
    released: releaseShort,
    note: "Stable release v" + newVersion + " — বিস্তারিত CHANGELOG.md/version.json-এ দেখুন। Reload করুন।",
    notes: [
      "📝 এই release-এর বিস্তারিত এখানে লিখুন — নোটটি নতুন-ভার্সন পপ-আপে ব্যবহারকারীদের দেখানো হয়।",
      "🛠️ Service worker cache bump হয়েছে (" + newSwCache + ")।",
    ],
  };
  write("version.json", JSON.stringify(skeleton, null, 2) + "\n");
}

// --- 4. README changelog: removed on purpose. Version history lives in
// CHANGELOG.md and in GitHub tags/releases — never duplicate it in README.

// --- 5. CHANGELOG: demote old current-stable heading, insert fresh skeleton
{
  let changelog = read("CHANGELOG.md");
  const demoteRe = new RegExp("^## v" + oldEsc + " — (.*) \\(current stable\\)$", "m");
  changelog = changelog.replace(demoteRe, "## v" + oldVersion + " — $1");
  const marker = /^## v[0-9]/m;
  const insert =
    "## v" + newVersion + " — " + releaseLong + " (current stable)\n\n" +
    "- 📝 এই release-এর বিস্তারিত লিখুন (এই নোট CHANGELOG.md-এ থাকবে)।\n" +
    "- 🛠️ Service worker cache: `" + newSwCache + "`.\n\n";
  if (marker.test(changelog)) {
    changelog = changelog.replace(marker, insert + "$&");
  } else {
    changelog = changelog.trimEnd() + "\n\n" + insert;
  }
  write("CHANGELOG.md", changelog);
}

// --- 6. Verify everything still matches
try {
  child.execFileSync(process.execPath, [path.join(root, "scripts", "check-versions.js")], { stdio: "inherit" });
} catch (e) {
  process.exit(1);
}
console.log("\n✓ Bumped " + oldVersion + " → " + newVersion + " (" + releaseShort + "), SW cache " + newSwCache);
console.log("Next steps:");
console.log("  1. Fill in release notes in CHANGELOG.md (the 📝 placeholder). README carries no version — history lives in GitHub tags/releases.");
console.log("  2. Update version.json notes to describe this release (shows in the update popup).");
console.log("  3. npm run build && git add -A && git commit && git push");
console.log("  4. One version = one shipped batch: fix small things as plain commits, then bump once.");

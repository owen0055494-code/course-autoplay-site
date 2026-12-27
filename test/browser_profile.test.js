// Guard: every browser launch goes through tools/browser_profile.py (fixed profile folder).
// On Windows each Chromium start with a brand new profile logs a failed logon (event 4625); enough of them lock the account.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");

const ROOT = path.join(__dirname, "..");
const HELPER = "tools/browser_profile.py";
const SELF = "test/browser_profile.test.js";
const SKIP = [".git", "node_modules", "__pycache__", "tmp_shots", "vendor", "data", "fixtures"];
// matched against the whole file, so a call split across lines is still caught
const BANNED = [
  /\.\s*launch(?!\w)/g,                                   // temporary profile every time (call or alias)
  /["'`]launch["'`]/g,                                    // getattr(p.chromium, "launch") / p.chromium["launch"]
  /\b(launch_persistent_context|launchPersistentContext)\b/g,
  /\b(connect_over_cdp|connectOverCDP|launch_server|launchServer|new_browser)\b/g,
];
// starting a browser executable by hand: a process-spawning API in a file that also names a browser binary
const SPAWN = /\b(subprocess|Popen|child_process|os\s*\.\s*(system|startfile|popen|spawn\w*|exec\w*)|Start-Process)\b/;
const BROWSER = /chrome\.exe|chrome["'`]|chromium|msedge|firefox|ms-playwright/i;

function violations(rel, text) {
  if (rel === HELPER) return [];
  const hits = [];
  for (const re of BANNED) {
    for (const m of text.matchAll(re)) hits.push(`${rel}:${text.slice(0, m.index).split("\n").length}: ${m[0].replace(/\s+/g, " ")}`);
  }
  if (SPAWN.test(text) && BROWSER.test(text)) hits.push(`${rel}: starts a process and names a browser binary`);
  return hits;
}

function files(dir) {
  return fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((e) => {
    const rel = dir ? `${dir}/${e.name}` : e.name;
    if (e.isDirectory()) return SKIP.includes(e.name) ? [] : files(rel);
    return /\.(py|js|mjs|cjs|ts|ps1|bat|cmd|sh)$/i.test(e.name) && rel !== SELF ? [rel] : [];
  });
}

test("no script starts a browser except through tools/browser_profile.py", () => {
  const all = files("");
  assert.ok(all.includes("tools/check_site.py") && all.includes("test/switch_pc.test.js"), "scan reaches test/ and tools/");
  assert.deepEqual(all.flatMap((rel) => violations(rel, fs.readFileSync(path.join(ROOT, rel), "utf8"))), []);
});

test("the guard catches the ways around the helper", () => {
  for (const bad of [
    "b = p.chromium.launch()",
    "b = p.firefox\n    .launch\n    (headless=True)",
    "start = p.webkit.launch",
    "b = getattr(p.chromium, 'launch')()",
    "ctx = p.chromium.launch_persistent_context(d)",
    "b = p.chromium.connect_over_cdp(url)",
    "import subprocess\nexe = 'C:/x/chrome.exe'\nsubprocess.Popen(\n    [exe])",
    "const { spawn } = require('node:child_process'); spawn('msedge', []);",
  ]) assert.notDeepEqual(violations("tools/x.py", bad), [], bad);
  assert.deepEqual(violations("tools/x.py", "b = launch_fixed(p, 'x')\nctx = browser_profile.launch_fixed_context(p, 'y')"), []);
});

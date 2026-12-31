// npm run test:journeys   Runs every browser journey against the test site (npm run dev:test).
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import path from "node:path";
import { origin } from "./browser.mjs";

try { await fetch(origin + "/login"); } catch { console.error(`Start the test site first: npm run dev:test (${origin})`); process.exit(1); }
const helpers = new Set(["all.mjs", "browser.mjs", "accounts.mjs", "moving.mjs"]), only = process.argv.slice(2);
const files = readdirSync(import.meta.dirname).filter(name => name.endsWith(".mjs") && !helpers.has(name) && (!only.length || only.includes(name.slice(0, -4))));
// The transfer journey replaces the whole test database, so it goes last.
files.sort((a, b) => (a === "transfer.mjs") - (b === "transfer.mjs") || a.localeCompare(b));
let failed = 0;
for (const name of files) {
  const started = Date.now(), { status } = spawnSync(process.execPath, [path.join(import.meta.dirname, name)], { stdio: "inherit" });
  console.log(`${status === 0 ? "PASS" : "FAIL"} ${name} (${Math.round((Date.now() - started) / 1000)} s)`);
  if (status !== 0) failed++;
}
console.log(`${files.length - failed} of ${files.length} journeys passed.`);
process.exitCode = failed ? 1 : 0;

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { after, test } from "node:test";
import { root } from "../../tools/lib/database.mjs";

const base = path.join(root, ".local/test-storage/files-test"), from = path.join(base, "from"), to = path.join(base, "to");
rmSync(base, { recursive: true, force: true });
process.env.SERRIAN_ASSET_ROOT = path.join(to, "atlas-assets");
const { copyFiles } = await import("../../tools/lib/files.mjs");
after(() => rmSync(base, { recursive: true, force: true }));

function store(folder, contents, name) {
  const hash = createHash("sha256").update(contents).digest("hex"), file = path.join(folder, "objects", hash.slice(0, 2), name ?? hash);
  mkdirSync(path.dirname(file), { recursive: true }); writeFileSync(file, contents); return path.relative(folder, file);
}

test("stored files copy once, never overwrite, and damage is reported", async () => {
  const art = path.join(from, "atlas-assets");
  const good = store(art, "a painted harbor"), kept = store(art, "original text", "notes.txt");
  const damaged = store(art, "damaged", "f".repeat(64));
  mkdirSync(path.join(art, "staging/one"), { recursive: true }); writeFileSync(path.join(art, "staging/one/unfinished"), "x");
  mkdirSync(path.dirname(path.join(to, "atlas-assets", kept)), { recursive: true }); writeFileSync(path.join(to, "atlas-assets", kept), "made here");

  const [first] = await copyFiles(from);
  assert.deepEqual([first.copied, first.present, first.problems.length], [1, 0, 2]);
  assert.equal(readFileSync(path.join(to, "atlas-assets", good), "utf8"), "a painted harbor");
  assert.equal(readFileSync(path.join(to, "atlas-assets", kept), "utf8"), "made here");
  assert.equal(existsSync(path.join(to, "atlas-assets", damaged)), false);
  assert.equal(existsSync(path.join(to, "atlas-assets/staging")), false);
  const [second] = await copyFiles(from);
  assert.deepEqual([second.copied, second.present], [0, 1]);
});
test("the original server's own folder names work too", async () => {
  const server = path.join(base, "server"), file = store(path.join(server, "artwork"), "a painted lighthouse");
  mkdirSync(path.join(server, "terrain"), { recursive: true });
  const [report] = await copyFiles(server);
  assert.deepEqual([report.folder, report.copied, report.problems.length], ["atlas-assets", 1, 0]);
  assert.equal(readFileSync(path.join(to, "atlas-assets", file), "utf8"), "a painted lighthouse");
});
test("a wrong folder is refused", async () => { await assert.rejects(copyFiles(base), /No atlas-assets/); });

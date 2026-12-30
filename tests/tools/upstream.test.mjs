// Bringing in later work from the original site, rehearsed on two small made-up repositories.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { after, test } from "node:test";
import { root } from "../../tools/lib/database.mjs";
import { openSource, repository, review, snapshotTree, take, VENDOR } from "../../tools/lib/upstream.mjs";

mkdirSync(path.join(root, ".local/tmp"), { recursive: true });
const work = mkdtempSync(path.join(root, ".local/tmp/upstream-test-"));
after(() => rmSync(work, { recursive: true, force: true }));
function make(name) {
  const folder = path.join(work, name);
  mkdirSync(folder);
  const git = repository(folder);
  git.text("init", "--quiet", "--initial-branch=main");
  for (const [key, value] of [["user.name", "Test"], ["user.email", "test@example.test"], ["core.autocrlf", "false"]]) git.text("config", key, value);
  const write = (file, text) => { mkdirSync(path.dirname(path.join(folder, file)), { recursive: true }); writeFileSync(path.join(folder, file), text); };
  const commit = message => { git.text("add", "-A"); git.text("commit", "--quiet", "-m", message); return git.text("rev-parse", "HEAD"); };
  return { ...git, write, commit, read: file => readFileSync(path.join(folder, file), "utf8") };
}
const original = make("original"), project = make("project");
const body = Array.from({ length: 20 }, (_, i) => "line " + i).join("\n") + "\n";
original.write("page.txt", body); original.write("rules.txt", "percentile\n"); original.write("drizzle/0000_a.sql", "select 1;\n"); original.write("artifacts/shot.txt", "large capture\n");
const first = original.commit("Start");
const source = openSource(path.join(work, "copy"), original.folder);

// This project starts from an exact import, then restyles one line and adds a file.
project.write("seed", ""); project.commit("seed");
const tree = snapshotTree(project, source, first);
project.text("update-ref", "refs/heads/" + VENDOR, project.text("commit-tree", tree, "-m", "Import\n\nmain at " + first));
project.text("reset", "--hard", "--quiet", VENDOR);
project.write("page.txt", body.replace("line 2\n", "line 2 restyled\n")); project.write("ours.txt", "new\n"); project.commit("Restyle");

test("an import holds the original's files and leaves out review captures", () => {
  assert.deepEqual(project.lines("ls-tree", "-r", "--name-only", VENDOR), ["drizzle/0000_a.sql", "page.txt", "rules.txt"]);
});
test("the private copy can't push", () => assert.equal(source.works("push", "origin", "main"), false));
test("nothing new is reported plainly", () => {
  assert.equal(review(project, source).commits.length, 0);
  assert.equal(take(project, source).branch, null);
});
test("later work arrives on its own branch and keeps this project's changes", () => {
  original.write("page.txt", body.replace("line 17", "line 17 fixed")); original.write("drizzle/0001_b.sql", "select 2;\n"); original.write("artifacts/more.txt", "x\n");
  original.commit("Fix a rule");
  const fresh = openSource(source.folder), main = project.text("rev-parse", "main"), seen = review(project, fresh);
  assert.deepEqual([seen.migrations, seen.both, seen.changed.sort()], [["drizzle/0001_b.sql"], ["page.txt"], ["drizzle/0001_b.sql", "page.txt"]]);
  const result = take(project, fresh);
  assert.deepEqual(result.conflicts, []);
  assert.match(project.read("page.txt"), /line 2 restyled[^]*line 17 fixed/);
  assert.equal(project.read("ours.txt"), "new\n");
  assert.equal(project.text("rev-parse", "main"), main);
  project.text("switch", "--quiet", "main"); project.text("merge", "--quiet", "--ff-only", result.branch);
});
test("a line both projects changed waits for a decision", () => {
  original.write("page.txt", original.read("page.txt").replace("line 2\n", "line 2 reworded\n")); original.commit("Reword");
  const result = take(project, openSource(source.folder));
  assert.deepEqual(result.conflicts, ["page.txt"]);
  project.text("merge", "--abort"); project.text("switch", "--quiet", "main");
  assert.match(project.read("page.txt"), /line 2 restyled/);
});
test("unsaved work and rewritten migrations stop an import", () => {
  project.write("ours.txt", "unsaved\n");
  assert.throws(() => take(project, source), /Commit or put away/);
  project.text("checkout", "--", "ours.txt");
  original.write("drizzle/0000_a.sql", "drop table x;\n"); original.commit("Rewrite history");
  assert.throws(() => take(project, openSource(source.folder)), /changed migrations/);
});

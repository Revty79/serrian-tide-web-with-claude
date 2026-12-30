// Brings later work from the original site into this project without touching the original repository.
//
// The branch vendor/functional holds the original's files exactly, one commit per import. Merging that branch gives
// Git the true starting point of every change, so only lines that both projects changed need a decision.
import { execFileSync } from "node:child_process";
import { closeSync, existsSync, mkdirSync, mkdtempSync, openSync, rmSync } from "node:fs";
import path from "node:path";

export const VENDOR = "vendor/functional";
export const SOURCE = "https://github.com/Revty79/serrian-tide-website.git";
// Review captures. They hold no code and would make every import very large.
export const LEFT_OUT = ["docs/screenshots", "docs/samples", "artifacts"];
const limit = 1 << 30;

export function repository(folder, environment = {}) {
  const run = (args, options = {}) => execFileSync("git", args, {
    cwd: folder, maxBuffer: limit, windowsHide: true, env: { ...process.env, ...environment }, stdio: ["pipe", "pipe", "pipe"], ...options });
  const text = (...args) => run(args, { encoding: "utf8" }).trim();
  const lines = (...args) => text(...args).split("\n").filter(Boolean);
  const works = (...args) => { try { run(args); return true; } catch { return false; } };
  return { folder, run, text, lines, works };
}

/** A private copy of the original repository. It can fetch, and has no address to push to. */
export function openSource(folder, address = SOURCE) {
  if (!existsSync(path.join(folder, ".git"))) {
    mkdirSync(path.dirname(folder), { recursive: true });
    execFileSync("git", ["clone", "--no-checkout", address, folder], { stdio: "inherit", windowsHide: true });
  }
  const source = repository(folder);
  source.text("remote", "set-url", "--push", "origin", "DISABLED");
  source.run(["fetch", "--quiet", "--no-tags", "origin", "main"]);
  return source;
}

/** The original commit that the last import came from. */
export function importedCommit(project) {
  const message = project.text("log", "-1", "--format=%B", VENDOR);
  const found = /\b[0-9a-f]{40}\b/.exec(message);
  if (!found) throw new Error(`The last commit on ${VENDOR} doesn't name the original commit it came from.`);
  return found[0];
}

export function review(project, source, target = "origin/main") {
  const from = importedCommit(project), to = source.text("rev-parse", target + "^{commit}");
  const paths = ["--", ".", ...LEFT_OUT.map(name => ":(exclude)" + name)];
  const changed = source.lines("diff", "--name-only", from, to, ...paths);
  const ours = new Set(project.lines("diff", "--name-only", VENDOR, "main"));
  return {
    from, to, changed,
    commits: source.lines("log", "--format=%h %cs %s", `${from}..${to}`),
    migrations: source.lines("diff", "--name-only", "--diff-filter=A", from, to, "--", "drizzle/*.sql"),
    // A migration that already ran must never change afterwards.
    rewritten: source.lines("diff", "--name-only", "--diff-filter=MD", from, to, "--", "drizzle/*.sql"),
    both: changed.filter(file => ours.has(file)),
    forward: source.works("merge-base", "--is-ancestor", from, to),
  };
}

/** The original's files as one Git tree in this repository, without its history or its review captures. */
export function snapshotTree(project, source, commit) {
  const work = mkdtempSync(path.join(project.text("rev-parse", "--absolute-git-dir"), "upstream-"));
  try {
    const staged = repository(source.folder, { GIT_INDEX_FILE: path.join(work, "index") });
    staged.text("read-tree", commit + "^{tree}");
    staged.text("rm", "-r", "--cached", "--quiet", "--ignore-unmatch", "--", ...LEFT_OUT);
    const tree = staged.text("write-tree");
    // Copy only what this repository doesn't have yet.
    const known = project.run(["cat-file", "--batch-check"], { input: source.run(["rev-list", "--objects", "--no-object-names", tree]) }).toString();
    const needed = known.split("\n").filter(line => line.endsWith(" missing")).map(line => line.split(" ")[0]);
    if (needed.length) {
      const name = source.run(["pack-objects", "--quiet", path.join(work, "pack")], { input: needed.join("\n") + "\n" }).toString().trim();
      const pack = openSync(path.join(work, `pack-${name}.pack`), "r");
      try { project.run(["index-pack", "--stdin", "--fix-thin"], { stdio: [pack, "pipe", "pipe"] }); } finally { closeSync(pack); }
    }
    return tree;
  } finally { rmSync(work, { recursive: true, force: true }); }
}

/** Record the snapshot, then merge it on a branch of its own. The main branch is not changed. */
export function take(project, source, target = "origin/main") {
  if (project.lines("status", "--porcelain").length) throw new Error("Commit or put away your own changes first.");
  if (project.text("branch", "--show-current") !== "main") throw new Error("Switch to the main branch first.");
  const found = review(project, source, target);
  if (found.rewritten.length) throw new Error("The original changed migrations that may already have run:\n  " + found.rewritten.join("\n  "));
  if (!found.forward) throw new Error("The original's history was rewritten since the last import. Compare the two by hand before going on.");
  if (found.from === found.to) return { ...found, branch: null, conflicts: [] };
  const short = found.to.slice(0, 8), branch = "upstream/" + short;
  if (project.works("rev-parse", "--verify", "--quiet", branch)) throw new Error(`The branch ${branch} already exists. Finish it or delete it first.`);
  const parent = project.text("rev-parse", VENDOR), tree = snapshotTree(project, source, found.to);
  const commit = project.text("commit-tree", tree, "-p", parent, "-m", `Import serrian-tide-website ${short}`,
    "-m", `Exact files from Revty79/serrian-tide-website main at\n${found.to}. Leaves out ${LEFT_OUT.join(", ")}.`);
  project.text("update-ref", "refs/heads/" + VENDOR, commit, parent);
  project.text("switch", "--quiet", "--create", branch);
  const clean = project.works("merge", "--no-edit", "-m", `Bring in serrian-tide-website ${short}`, VENDOR);
  return { ...found, branch, conflicts: clean ? [] : project.lines("diff", "--name-only", "--diff-filter=U") };
}

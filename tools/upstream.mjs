// npm run upstream              See what the original site has changed since the last import.
// npm run upstream -- take      Bring those changes in on a new branch.
import path from "node:path";
import { root } from "./lib/database.mjs";
import { openSource, repository, review, take, VENDOR } from "./lib/upstream.mjs";

const [action = "check", target] = process.argv.slice(2);
if (!["check", "take"].includes(action)) { console.error("Use: npm run upstream [-- take]"); process.exit(1); }
const show = (title, list, most = 15) => {
  if (!list.length) return;
  console.log(`\n${title} (${list.length})`);
  for (const item of list.slice(0, most)) console.log("  " + item);
  if (list.length > most) console.log(`  and ${list.length - most} more`);
};
try {
  const project = repository(root), source = openSource(path.join(root, ".reference/functional"));
  const found = action === "take" ? take(project, source, target) : review(project, source, target);
  console.log(`This project includes the original up to ${found.from.slice(0, 8)}. The original is at ${found.to.slice(0, 8)}.`);
  if (found.from === found.to) console.log("Nothing new to bring in.");
  else {
    show("New commits", found.commits);
    show("New migrations", found.migrations);
    show("Files both projects changed", found.both);
    show("Already-released migrations the original changed. Don't bring these in without checking", found.rewritten);
    console.log(`\n${found.changed.length} files differ.`);
    if (action === "check") console.log("To bring them in on a new branch: npm run upstream -- take");
    else {
      console.log(`\nMerged on the branch ${found.branch}. main is unchanged.`);
      show("Files that need your decision", found.conflicts, 100);
      if (found.conflicts.length) console.log("\nEdit those files, then: git add -A, git commit. To give up: git merge --abort, git switch main.");
      console.log("Then run: npm ci, npm run typecheck, npm run validate:unit, npm run test:platform.");
      console.log("When it all passes: git switch main, git merge " + found.branch + ", npm run backup, npm run db:migrate.");
    }
  }
} catch (error) {
  console.error(error.stderr?.toString() || error.message);
  console.error(action === "take" ? `If ${VENDOR} moved, git reflog ${VENDOR} shows where it was.` : "");
  process.exitCode = 1;
}

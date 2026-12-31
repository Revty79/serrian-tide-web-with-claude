// npm run original              What the main site has changed since its work was last brought here
// npm run original -- done      Remember that everything up to now has been looked at
//
// New features are studied there and built cleanly here. Nothing is ever merged or sent back: this keeps a
// private copy in .reference/functional that can fetch and has no address to push to.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { root } from "./lib/database.mjs";
import { repository } from "./lib/repository.mjs";

const folder = path.join(root, ".reference/functional"), record = path.join(root, "tools/original.json");
const show = (title, list, most = 20) => {
  if (list.length) console.log(`\n${title}\n${list.slice(0, most).map(item => "  " + item).join("\n")}${list.length > most ? `\n  and ${list.length - most} more` : ""}`);
};
try {
  if (!existsSync(path.join(folder, ".git"))) {
    mkdirSync(path.dirname(folder), { recursive: true });
    execFileSync("git", ["clone", "--no-checkout", "https://github.com/Revty79/serrian-tide-website.git", folder], { stdio: "inherit", windowsHide: true });
  }
  const original = repository(folder);
  original.text("remote", "set-url", "--push", "origin", "DISABLED");
  original.run(["fetch", "--quiet", "--no-tags", "origin", "main"]);
  const { commit: from } = JSON.parse(readFileSync(record, "utf8")), to = original.text("rev-parse", "origin/main");
  if (from === to) console.log("Nothing new on the main site.");
  else if (process.argv[2] === "done") {
    writeFileSync(record, JSON.stringify({ commit: to, date: original.text("log", "-1", "--format=%cs", to) }, null, 2) + "\n");
    console.log(`Remembered ${to.slice(0, 8)}. Commit tools/original.json.`);
  } else {
    const changed = original.lines("diff", "--name-only", from, to, "--", "src", "drizzle", "public", "docs", ":(exclude)drizzle/meta", ":(exclude)docs/screenshots", ":(exclude)docs/samples"), areas = {};
    for (const file of changed) { const area = file.startsWith("src/") ? file.split("/").slice(1, 3).join("/") : file.split("/")[0]; areas[area] = (areas[area] ?? 0) + 1; }
    show(`New since ${from.slice(0, 8)}`, original.lines("log", "--format=%h %cs %s", `${from}..${to}`));
    show("Database changes", changed.filter(file => file.startsWith("drizzle/")));
    show("Files changed in each area", Object.entries(areas).sort((a, b) => b[1] - a[1]).map(([area, count]) => `${String(count).padStart(4)}  ${area}`));
    console.log(`\nRead a change with: git -C .reference/functional show <commit>\nAfter building it here: npm run original -- done`);
  }
} catch (error) { console.error(error.stderr?.toString() || error.message); process.exitCode = 1; }

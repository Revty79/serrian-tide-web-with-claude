// Loads the official races, creatures, skills, spells and items that ship with
// this repository. Uses the original importers, so results match the original site.
import { spawnSync } from "node:child_process";
import path from "node:path";
import { assertAllowed, databaseNameOf, root } from "./database.mjs";

export function importOfficialContent(connectionString, { quiet = true } = {}) {
  assertAllowed(databaseNameOf(connectionString));
  for (const script of ["import-ststandalone-skills.mjs", "import-ststandalone-canon.mjs"]) {
    const run = spawnSync(process.execPath, [path.join(root, "scripts", script)], {
      cwd: root, encoding: "utf8",
      env: { ...process.env, DATABASE_URL: connectionString, STSTANDALONE_DATA_DIR: path.join(root, "data/canon/source") },
    });
    if (run.status !== 0) throw new Error(`${script} failed:\n${run.stderr || run.stdout}`);
    if (!quiet) console.log(run.stdout.split("\n").filter(line => line && !line.startsWith("◇")).join("\n"));
  }
}

// npm run check:original -- <script name> [NAME=value ...] [arguments]
// Runs one of the original site's own isolated checks against this project. Those scripts create their own
// PostgreSQL server, website copy and accounts. No settings or database from this project are passed on.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { root } from "./lib/database.mjs";

const [name, ...rest] = process.argv.slice(2);
const script = name && path.join(root, "scripts", path.basename(name));
if (!script || !existsSync(script)) { console.error("Name a script from the scripts folder."); process.exit(1); }
if (!/disposable|-journey|atlas-v2-.*browser|simulator/i.test(name) || /DATABASE_URL is required/.test(readFileSync(script, "utf8"))) {
  console.error("That script needs a database of its own to be prepared first, so it can't be started from here."); process.exit(1);
}
const temporary = path.join(root, ".local/tmp");
mkdirSync(temporary, { recursive: true });
const environment = { ...process.env, TEMP: temporary, TMP: temporary, TMPDIR: temporary };
for (const key of Object.keys(environment)) if (/^(DATABASE_URL|BETTER_AUTH_|SERRIAN_|PG)/.test(key)) delete environment[key];
const options = rest.filter(value => /^SERRIAN_[A-Z_]+=/.test(value));
for (const value of options) environment[value.slice(0, value.indexOf("="))] = value.slice(value.indexOf("=") + 1);
const hooks = new URL("./lib/upstream-hooks.mjs", import.meta.url).href;
const child = spawn(process.execPath, ["--conditions=react-server", "--import", hooks, "--import", "tsx",
  ...(readFileSync(script, "utf8").includes("node:test") ? ["--test"] : []), script, ...rest.filter(value => !options.includes(value))],
  { cwd: root, env: environment, stdio: "inherit" });
child.once("exit", code => { process.exitCode = code ?? 1; });

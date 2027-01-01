// npm run doctor                    Check everything the site needs
// npm run setup                     First installation: settings, database, build
// npm run build                     Build the new version beside the running one
// npm run site -- start|stop|status Run the site in the background
// npm run update [-- <name>]        Back up, build, migrate, switch over, and go back if it fails
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { databaseNameOf, loadEnvironment, root } from "./lib/database.mjs";
import { startOwnPostgres } from "./lib/own-postgres.mjs";
import { build, examine, health, port, readState, startSite, stopSite, update } from "./lib/site.mjs";

const [command, ...rest] = process.argv.slice(2), address = () => `http://localhost:${port()}`;
const marks = { ok: "ok       ", attention: "attention", problem: "PROBLEM  " };
async function report() {
  const found = await examine();
  for (const { name, state, detail, advice } of found) console.log(`${marks[state]}  ${name.padEnd(17)} ${detail}${advice ? `\n${" ".repeat(29)}${advice}` : ""}`);
  return found;
}
const commands = {
  async doctor() { await startOwnPostgres(loadEnvironment()).catch(error => console.error(error.message)); if ((await report()).some(item => item.state === "problem")) process.exitCode = 1; },
  async build() { loadEnvironment(); console.log(`Built in ${build()}. Restart the site to use it.`); },
  async start() { loadEnvironment(); const { already } = await startSite(); console.log(`Serrian Tide is ${already ? "already " : ""}running: ${address()}`); },
  async stop() { loadEnvironment(); console.log(await stopSite() ? "Serrian Tide has stopped." : "Serrian Tide wasn't running."); },
  async status() {
    loadEnvironment();
    const state = await health(), own = readState();
    console.log(state.answers ? `${state.ok ? "Running" : "Running with a problem"}: ${address()}${own ? `, since ${new Date(own.startedAt).toLocaleString()}` : ""}` : "Not running.");
    if (!state.ok) process.exitCode = 1;
  },
  async update() {
    loadEnvironment();
    const done = await update(rest[0]);
    if (done.changed) console.log(`Updated from ${done.before.slice(0, 8)} to ${done.after.slice(0, 8)}. Backup: ${done.backup}.`);
  },
  async setup() {
    const file = path.join(root, ".env.local"), at = rest.indexOf("--database");
    if (!existsSync(file)) {
      const url = at >= 0 ? rest[at + 1] : "";
      if (!/^postgres(ql)?:\/\//.test(url ?? "")) throw new Error("Give the database login: node tools/site.mjs setup --database postgresql://ROLE:PASSWORD@127.0.0.1:5432/serrian_tide_claude\nThe role needs permission to create databases.");
      const text = readFileSync(path.join(root, ".env.example"), "utf8")
        .replace(/^DATABASE_URL=.*$/m, () => "DATABASE_URL=" + url)
        .replace(/^BETTER_AUTH_SECRET=.*$/m, "BETTER_AUTH_SECRET=" + randomBytes(32).toString("base64url"));
      writeFileSync(file, text, { flag: "wx", mode: 0o600 });
      console.log("Wrote .env.local with a new secret. Keep that file private.");
    }
    const base = loadEnvironment(), { databaseExists, createDatabase, openWritable } = await import("./lib/database.mjs"), { updateDatabase } = await import("./lib/migrations.mjs");
    const name = databaseNameOf(base);
    if (!await databaseExists(base, name)) { await createDatabase(base, name); console.log("Created the database " + name); }
    const pool = await openWritable(base);
    try { await updateDatabase(pool); console.log("The database is up to date."); } finally { await pool.end(); }
    build();
    console.log("");
    await report();
    console.log(`\nStart the site with npm run site -- start, then open ${address()}, register your account, and run npm run owner -- <username>.`);
  },
};
try {
  if (!Object.hasOwn(commands, command ?? "")) throw new Error(`Use one of: ${Object.keys(commands).join(", ")}.`);
  await commands[command]();
} catch (error) {
  console.error(error.message);
  if (error.cause) console.error("Reason: " + error.cause.message);
  process.exitCode = 1;
}

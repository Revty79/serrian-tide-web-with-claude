// Building, starting, checking and updating the website. Works the same on Windows and Ubuntu.
//
// Two build folders take turns. A new version is built beside the one that is running, and the switch
// is one small file, so going back to the version before is immediate.
import { execFileSync, spawn } from "node:child_process";
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, renameSync, rmSync, statfsSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { allowCopies, describeAddress, loadEnvironment, openWritable, postgresTool, root } from "./database.mjs";
import { backupRoot, listBackups } from "./backup.mjs";
import { FOLDERS, folderPath } from "./files.mjs";
import { inspectDatabase } from "./migrations.mjs";
import { repository } from "./repository.mjs";

const local = path.join(root, ".local"), choice = path.join(local, "current-build"), stopRequest = path.join(local, "site.stop");
export const stateFile = path.join(local, "site.json"), logFile = path.join(local, "site.log");
const slots = [".next-a", ".next-b"];
const complete = folder => existsSync(path.join(root, folder, "BUILD_ID"));
export const port = () => Number(process.env.PORT ?? 3200);

/** The finished build that npm start uses, or null when nothing is built. */
export function currentBuild() {
  if (!existsSync(choice)) { const [only, second] = slots.filter(complete); return only && !second ? only : null; } // A container has one build.
  const chosen = readFileSync(choice, "utf8").trim();
  return slots.includes(chosen) && complete(chosen) ? chosen : null;
}
export function switchBuild(folder) {
  if (!complete(folder)) throw new Error(`${folder} isn't a finished build.`);
  mkdirSync(local, { recursive: true });
  writeFileSync(choice + ".new", folder + "\n");
  renameSync(choice + ".new", choice);
}
const next = path.join(root, "node_modules/next/dist/bin/next");

/** Build into the folder that isn't in use. The running site keeps its own files until the switch. */
export function build() {
  const folder = slots.find(slot => slot !== currentBuild());
  mkdirSync(local, { recursive: true }); // A new installation doesn't have it yet.
  rmSync(path.join(root, folder), { recursive: true, force: true });
  // Compile, then check types in a second program: one program for both needs more memory than Node allows by default.
  const environment = { ...process.env, SERRIAN_NEXT_DIR: folder, SERRIAN_BUILD_SEQUENTIAL_CHECKS: "1", NEXT_TELEMETRY_DISABLED: "1" };
  const phase = (title, program, ...options) => {
    console.log("\n" + title);
    try { execFileSync(process.execPath, [program, ...options], { cwd: root, stdio: "inherit", windowsHide: true, env: environment }); }
    catch { rmSync(path.join(root, folder, "BUILD_ID"), { force: true }); throw new Error(`The build stopped while ${title.toLowerCase()}. The version in use hasn't changed.`); }
  };
  // Next.js edits these files while it builds. Put them back afterwards so updates stay clean.
  const settings = ["tsconfig.json", "next-env.d.ts"].map(name => path.join(root, name)).filter(file => existsSync(file)).map(file => [file, readFileSync(file)]);
  const types = path.join(root, ".local/tsconfig.build.json");
  try {
    phase("Compiling", next, "build");
    phase("Describing the pages", next, "typegen");
    writeFileSync(types, JSON.stringify({ extends: "../tsconfig.json", compilerOptions: { incremental: false },
      include: ["../next-env.d.ts", "../next.config.ts", "../src/**/*.ts", "../src/**/*.tsx", `../${folder}/types/**/*.ts`], exclude: ["../node_modules", "../src/**/*.test.ts", "../src/**/*.test.tsx"] }));
    phase("Checking types", path.join(root, "node_modules/typescript/bin/tsc"), "--project", types, "--noEmit");
  } finally { for (const [file, before] of settings) writeFileSync(file, before); }
  switchBuild(folder);
  return folder;
}

export const readState = () => { try { return JSON.parse(readFileSync(stateFile, "utf8")); } catch { return null; } };
export async function health(at = port()) {
  try {
    const response = await fetch(`http://127.0.0.1:${at}/api/health`, { signal: AbortSignal.timeout(5000) });
    return { answers: true, ok: response.ok, ...await response.json() };
  } catch { return { answers: false, ok: false }; }
}

/** End one of our own processes and everything it started. */
export function endProcess(child) {
  if (child.exitCode !== null || !child.pid) return;
  if (process.platform === "win32") { try { execFileSync("taskkill", ["/pid", String(child.pid), "/t", "/f"], { stdio: "ignore", windowsHide: true }); } catch { /* It has already ended. */ } }
  else child.kill("SIGTERM");
}
/** The running site checks for this request itself, so no other program is ever stopped by mistake. */
export function watchForStop(end) {
  rmSync(stopRequest, { force: true });
  const timer = setInterval(() => { if (existsSync(stopRequest)) { clearInterval(timer); unlinkSync(stopRequest); end(); } }, 500);
  timer.unref();
}

export async function startSite() {
  if ((await health()).answers) return { already: true };
  if (!currentBuild()) throw new Error("Nothing is built yet. Run npm run build.");
  mkdirSync(local, { recursive: true });
  const log = openSync(logFile, "a");
  const child = spawn(process.execPath, [path.join(root, "tools/serve.mjs"), "start"], { cwd: root, detached: true, windowsHide: true, stdio: ["ignore", log, log] });
  closeSync(log);
  let ended = false;
  child.once("exit", () => { ended = true; });
  child.unref();
  for (let tries = 0; tries < 120 && !ended; tries++) { const state = await health(); if (state.ok) return { already: false, state }; await wait(500); }
  if (!ended) await stopSite();
  throw new Error(`The site didn't become healthy. The end of ${path.relative(root, logFile)}:\n` + readFileSync(logFile, "utf8").split("\n").slice(-15).join("\n"));
}
export async function stopSite() {
  if (!readState()) {
    if ((await health()).answers) throw new Error("The site is running, but wasn't started by these tools. Stop it where it was started, for example with Ctrl+C.");
    return false;
  }
  writeFileSync(stopRequest, "");
  for (let tries = 0; tries < 60; tries++) { if (!readState() && !(await health()).answers) return true; await wait(500); }
  rmSync(stopRequest, { force: true });
  // A state file without a running site is left over from a power cut or a crash.
  if (!(await health()).answers) { rmSync(stateFile, { force: true }); return false; }
  throw new Error("The site didn't stop within 30 seconds.");
}

/** Every condition a working site needs, each with what to do about it. */
export async function examine() {
  const found = [];
  const note = (name, state, detail, advice = "") => found.push({ name, state, detail, advice });
  const check = async (name, advice, run) => { try { const [state, detail, help = advice] = await run(); note(name, state, detail, state === "ok" ? "" : help); } catch (error) { note(name, "problem", error.message.split("\n")[0], advice); } };
  await check("Node.js", "Install Node.js 24 or later.", () => [Number(process.versions.node.split(".")[0]) >= 24 ? "ok" : "problem", process.version]);
  await check("Settings", "Copy .env.example to .env.local and fill it in, or run npm run setup.", () => {
    loadEnvironment();
    const secret = process.env.BETTER_AUTH_SECRET ?? "", address = new URL(process.env.BETTER_AUTH_URL ?? "");
    if (secret.length < 32 || secret.startsWith("replace-with")) return ["problem", "BETTER_AUTH_SECRET is missing or too short", "Set it to a random value of at least 32 characters."];
    if (address.hostname === "localhost" && Number(address.port || 80) !== port()) return ["problem", `BETTER_AUTH_URL is ${address.origin} but the port is ${port()}`, "Make PORT and BETTER_AUTH_URL match."];
    return ["ok", address.origin];
  });
  await check("PostgreSQL tools", "Install PostgreSQL 18, or set SERRIAN_POSTGRES_BIN to its bin folder. Backups and copying need them.", () => {
    return ["ok", execFileSync(postgresTool("pg_dump"), ["--version"], { encoding: "utf8", windowsHide: true }).trim()];
  });
  await check("Database", "Start PostgreSQL and check DATABASE_URL.", async () => {
    const pool = await openWritable(loadEnvironment());
    try {
      const { rows: [{ version, copies }] } = await pool.query("select current_setting('server_version') as version, (select rolcreatedb or rolsuper from pg_roles where rolname=current_user) as copies");
      if (!copies) note("Database login", "problem", "may not create databases", `Backups, updates and the Migration Center work on separate copies. ${allowCopies(loadEnvironment())}`);
      const { problems, pending, twoParts } = await inspectDatabase(pool);
      const name = `${describeAddress(loadEnvironment())}, PostgreSQL ${version}`;
      if (twoParts) return ["attention", `${name}, older layout`, "Run npm run backup, then npm run db:migrate."];
      if (problems.length) return ["problem", problems[0], "This database doesn't belong to this release. Don't migrate it."];
      if (pending.length) return ["attention", `${name}, ${pending.length} changes waiting`, "Run npm run backup, then npm run db:migrate."];
      const { rows: [{ owner, people }] } = await pool.query(`select (select count(*)::int from website_owner) as owner, (select count(*)::int from public."user") as people`);
      note("Website Owner", owner ? "ok" : "attention", owner ? "chosen" : people ? "not chosen" : "no accounts yet", owner ? "" : "Register your account, then run npm run owner -- <username>.");
      return ["ok", name];
    } finally { await pool.end(); }
  });
  await check("Files", "Give this account permission to write to the folder.", () => {
    for (const store of FOLDERS) { const folder = folderPath(store), probe = path.join(folder, ".write-check"); mkdirSync(folder, { recursive: true }); writeFileSync(probe, ""); unlinkSync(probe); }
    const { bavail, bsize } = statfsSync(folderPath(FOLDERS[0])), free = bavail * bsize / 1e9;
    return [free > 5 ? "ok" : "attention", `${free.toFixed(0)} GB free`, "Less than 5 GB is left on this disk."];
  });
  await check("Temporary space", "Free some space, or set TEMP and TMP to a folder on a larger disk.", async () => {
    const { tmpdir } = await import("node:os"), { bavail, bsize } = statfsSync(tmpdir()), free = bavail * bsize / 1e9;
    return [free > 5 ? "ok" : "attention", `${free.toFixed(1)} GB free on the disk used for temporary files`];
  });
  await check("Backups", "Run npm run backup.", () => { const [last] = listBackups(); return [last ? "ok" : "attention", last ?? `none in ${path.relative(root, backupRoot())}`]; });
  await check("Build", "Run npm run build.", () => { const folder = currentBuild(); return [folder ? "ok" : "attention", folder ? readFileSync(path.join(root, folder, "BUILD_ID"), "utf8").trim() : "not built"]; });
  await check("Website", "See .local/site.log, or start it with npm run site -- start.", async () => { const state = await health(); return [state.ok ? "ok" : state.answers ? "problem" : "attention", state.ok ? `running on port ${port()}` : state.answers ? "running, but reports a problem" : "not running"]; });
  return found;
}

const git = () => repository(root);
const install = () => execFileSync(process.execPath, [npmProgram(), "ci", "--no-audit", "--no-fund"], { cwd: root, stdio: "inherit", windowsHide: true });
function npmProgram() {
  const places = [process.env.npm_execpath, path.join(path.dirname(process.execPath), "node_modules/npm/bin/npm-cli.js"), path.join(path.dirname(process.execPath), "../lib/node_modules/npm/bin/npm-cli.js")];
  const found = places.find(place => place?.endsWith("npm-cli.js") && existsSync(place));
  if (!found) throw new Error("npm wasn't found. Run this through npm, for example npm run update.");
  return found;
}

/**
 * Update to another commit. The site keeps running while the new version is built. If the new version
 * doesn't come up healthy, the code, build and database all go back to what they were.
 */
export async function update(target, log = console.log) {
  // Imported here because this process keeps running its own, older copy of the tools.
  const { createBackup, restoreBackup } = await import("./backup.mjs");
  const project = git();
  if (project.lines("status", "--porcelain").length) throw new Error("This folder has changes that aren't committed. Commit them, or put them away with git stash.");
  const before = project.text("rev-parse", "HEAD"), wasRunning = (await health()).answers, oldBuild = currentBuild();
  if (wasRunning && !readState()) throw new Error("The site is running, but wasn't started by these tools. Stop it first, for example with Ctrl+C.");
  if (!target) {
    if (!project.works("rev-parse", "--abbrev-ref", "@{upstream}")) throw new Error("This copy isn't linked to a shared repository. Name the branch or commit to update to: npm run update -- <name>");
    project.run(["fetch", "--quiet"]);
    target = "@{upstream}";
  }
  const after = project.text("rev-parse", target + "^{commit}");
  if (after === before && oldBuild) { log("This is already the newest version."); return { changed: false }; }
  if (!project.works("merge-base", "--is-ancestor", before, after)) throw new Error(`${target} doesn't contain the version you're running, so updating to it could drop work. Merge first.`);
  const packages = after !== before && project.lines("diff", "--name-only", before, after, "--", "package-lock.json").length > 0;

  log("Backing up");
  const backup = await createBackup({ log: message => log("  " + message) });
  let migrated = false, stopped = false;
  const goBack = async () => {
    if (readState()) await stopSite();
    project.text("reset", "--hard", "--quiet", before);
    if (packages) install();
    if (oldBuild) switchBuild(oldBuild);
    if (migrated) await restoreBackup(backup.name, { replace: true, log: message => log("  " + message) });
    if (wasRunning) await startSite();
  };
  try {
    project.text("merge", "--ff-only", "--quiet", after);
    if (packages) { if (wasRunning) { log("Stopping the site while its packages change"); await stopSite(); stopped = true; } install(); }
    log("Building the new version");
    build();
    if (wasRunning && !stopped) { log("Stopping the old version"); await stopSite(); }
    // Run the new release's own migration tool, not the copy this process loaded.
    migrated = true;
    execFileSync(process.execPath, [path.join(root, "tools/migrate.mjs")], { cwd: root, stdio: "inherit", windowsHide: true });
    log("Starting the new version");
    await startSite();
    if (!wasRunning) await stopSite();
  } catch (error) {
    log(`The update didn't work: ${error.message}\nGoing back to the version before.`);
    await goBack();
    throw new Error(`Nothing has changed: the site is back on ${before.slice(0, 8)}. The backup ${backup.name} is kept.`, { cause: error });
  }
  return { changed: true, before, after, backup: backup.name };
}

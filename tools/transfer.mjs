// npm run transfer -- <command> [options]
//   rehearse   Restore the source into a scratch copy, upgrade it and report. The website is not touched.
//   replace    First full copy. Asks for confirmation, then switches the website to the copy.
//   update     Bring over records that are new or changed since the last transfer.
//   compare    Check that every source record matches this website.
//   files      Copy uploaded artwork, terrain and height data: --from <the original site's storage folder>
//   check      List stored files that the database expects but this computer does not have.
//   settle     Decide a conflict: --run <id> --position <n> --keep ours|theirs
//   undo       Reverse the most recent transfer.
//   history    List past transfers.
// Options for replace: --owner <username> makes a copied administrator the Website Owner;
//   --leave-behind confirms that accounts made only on this site stay in the recovery copy.
// Source: --file <backup.dump>, or --live to read SERRIAN_SOURCE_DATABASE_URL.
// The newest .dump in .local/import is used when neither is given.
import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync, renameSync } from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline/promises";
import { loadEnvironment, openWritable } from "./lib/database.mjs";
import { checkFiles, copyFiles } from "./lib/files.mjs";
import {
  TransferRefused, compareDatabases, describePlan, importFolder, localAccounts, planUpdate, prepareSource, replaceAll, settleConflict, undo, updateFrom,
} from "./lib/transfer.mjs";

const [command, ...options] = process.argv.slice(2);
const option = name => { const i = options.indexOf("--" + name); return i < 0 ? undefined : options[i + 1]; };
const flag = name => options.includes("--" + name);
const progressFile = option("progress");
const steps = [];

/** The website reads this file to show progress. Written whole, then moved into place. */
function publish(state) {
  if (!progressFile) return;
  mkdirSync(path.dirname(progressFile), { recursive: true });
  writeFileSync(progressFile + ".part", JSON.stringify({ command, steps, pid: process.pid, updated: new Date().toISOString(), ...state }));
  renameSync(progressFile + ".part", progressFile);
}
function log(step) {
  steps.push(step);
  if (!progressFile) console.log("• " + step);
  publish({ state: "running" });
}
function newestBackup() {
  const files = existsSync(importFolder) ? readdirSync(importFolder).filter(name => name.endsWith(".dump")) : [];
  if (!files.length) throw new TransferRefused(`No backup was found in ${importFolder}. Add one, or use --file or --live.`);
  return files.map(name => path.join(importFolder, name)).sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0];
}
function chosenSource() {
  if (!flag("live")) return { file: option("file") ?? newestBackup() };
  if (!process.env.SERRIAN_SOURCE_DATABASE_URL) throw new TransferRefused("Set SERRIAN_SOURCE_DATABASE_URL in .env.local to read a running database.");
  return { live: process.env.SERRIAN_SOURCE_DATABASE_URL };
}
async function confirm(expected, question) {
  if (option("confirm") === expected) return;
  if (!process.stdin.isTTY) throw new TransferRefused(`Confirmation is required: --confirm "${expected}"`);
  const prompt = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await prompt.question(`${question}\nType ${expected} to continue: `);
  prompt.close();
  if (answer !== expected) throw new TransferRefused("Canceled. Nothing was changed.");
}
const table = groups => { if (!progressFile) console.table(groups); };

try {
  loadEnvironment();
  publish({ state: "running" });
  let report;
  if (["rehearse", "replace", "update", "compare"].includes(command)) {
    const source = await prepareSource(chosenSource(), log);
    const shape = { origin: source.origin, headline: source.headline, groups: source.groups, orphans: source.orphans, credentials: source.credentials, people: source.people, upgrade: source.upgrade, migrations: source.migrations, sha256: source.sha256 };
    if (command === "rehearse") {
      const [from, to] = [await openWritable(source.url, { testOnly: true }), await openWritable(loadEnvironment())];
      try {
        const planned = await planUpdate(from, to);
        report = { ...shape, update: describePlan(planned), conflicts: planned.conflicts.slice(0, 200) };
        const { rows } = await to.query("select exists(select 1 from platform.transfer_run where status='completed') as done");
        report.firstTime = !rows[0].done;
        report.localAccounts = (await localAccounts(from, to)).map(account => account.username ?? account.email);
        report.administrators = (await from.query(`select u.username from public."user" u join public.user_role r on r.user_id=u.id where r.role='admin' and u.username is not null order by u.created_at`)).rows.map(row => row.username);
      } finally { await from.end(); await to.end(); }
      if (!progressFile) { console.table(source.headline); table(report.update.groups); console.log({ orphans: source.orphans, credentials: source.credentials, people: source.people, upgrade: source.upgrade }); }
    } else if (command === "compare") {
      const [from, to] = [await openWritable(source.url, { testOnly: true }), await openWritable(loadEnvironment())];
      try { report = await compareDatabases(from, to); } finally { await from.end(); await to.end(); }
      if (!progressFile) { console.log(`Checked ${report.records} records in ${report.tables} tables.`); console.table(report.differences); }
      if (report.differences.length) process.exitCode = 2;
    } else if (command === "replace") {
      if (!progressFile) console.table(source.headline);
      await confirm("COPY EVERYTHING", `This makes the website an exact copy of ${source.origin}. The current state is kept for undo.`);
      report = await replaceAll(source, { actor: option("actor"), owner: option("owner"), leaveBehind: flag("leave-behind"), log });
    } else {
      await confirm("UPDATE", `Bring new and changed records from ${source.origin}. Records edited on this website are kept.`);
      report = await updateFrom(source, { actor: option("actor"), log });
      table(report.groups);
    }
  } else if (command === "undo") {
    const pool = await openWritable(loadEnvironment());
    let id = option("run");
    try { id ??= (await pool.query("select id from platform.transfer_run where status='completed' order by started_at desc limit 1")).rows[0]?.id; } finally { await pool.end(); }
    if (!id) throw new TransferRefused("There is no transfer to undo.");
    await confirm("UNDO", "Changes made on this website since that transfer move to a recovery copy.");
    report = await undo(id, { log });
  } else if (command === "settle") {
    await settleConflict(option("run"), Number(option("position")), option("keep"));
  } else if (command === "files") {
    if (!option("from")) throw new TransferRefused("Add --from with the original site's storage folder.");
    report = { files: await copyFiles(option("from"), log) };
    if (!progressFile) { console.table(report.files.map(({ problems, ...entry }) => ({ ...entry, problems: problems.length }))); for (const entry of report.files) entry.problems.slice(0, 20).forEach(p => console.log(`${entry.folder}/${p}`)); }
  } else if (command === "check") {
    const pool = await openWritable(loadEnvironment());
    try { report = { stored: await checkFiles(pool) }; } finally { await pool.end(); }
    table(report.stored);
  } else if (command === "history") {
    const pool = await openWritable(loadEnvironment());
    try { console.table((await pool.query("select id, mode, source, status, started_at from platform.transfer_run order by started_at desc limit 20")).rows); } finally { await pool.end(); }
  } else {
    console.log("Commands: rehearse, replace, update, compare, files, check, undo, history. See docs/MIGRATION-GUIDE.md.");
  }
  if (report && ["replace", "update"].includes(command)) {
    const pool = await openWritable(loadEnvironment());
    try { report.stored = await checkFiles(pool); } finally { await pool.end(); }
  }
  if (report) {
    publish({ state: "done", report });
    if (!progressFile) console.log(command === "compare" ? (report.differences.length ? "Differences found." : "Everything matches.") : "Done.", report.id ? `Transfer ${report.id}` : "");
  }
} catch (error) {
  const message = error instanceof TransferRefused ? error.message : `Stopped: ${error.message}`;
  publish({ state: "failed", message });
  if (!progressFile) console.error(message);
  process.exitCode = 1;
}

// npm run transfer -- <command> [options]
//   rehearse   Move the source into a scratch copy, check it and report. The website is not touched.
//   replace    First full copy. Asks for confirmation, then switches the website to the copy.
//   update     Bring over records that are new or changed since the last transfer.
//   choose     Bring only some records: --choices <file.json>, such as {"races": true, "campaign": ["[\"3\"]"]}.
//   review     Show what those choices would bring, without changing anything.
//   compare    Check that every source record matches this website.
//   fetch      Save a backup of the running original (SERRIAN_SOURCE_DATABASE_URL) in .local/import. Changes nothing else.
//   files      Copy uploaded artwork: --from <the original site's storage folder>
//   check      List stored files that the database expects but this computer does not have.
//   remove     Delete a backup from .local/import, with what was read from it: --file <backup.dump>
//   settle     Decide a conflict: --run <id> --position <n> --keep ours|theirs
//   undo       Reverse the most recent transfer.
//   history    List past transfers.
// Options for replace: --owner <username> makes a copied administrator the Website Owner;
//   --leave-behind confirms that accounts made only on this site stay in the recovery copy.
// Source: --file <backup.dump>, or --live to read SERRIAN_SOURCE_DATABASE_URL.
// The newest .dump in .local/import is used when neither is given.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync, renameSync } from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline/promises";
import { loadEnvironment, openWritable } from "./lib/database.mjs";
import { listChoices, markPresent, reviewChoices } from "./lib/choose.mjs";
import { checkFiles, copyFiles } from "./lib/files.mjs";
import {
  TransferRefused, bringChosen, checkFile, compareDatabases, describePlan, fetchBackup, hasTransferred, importFolder, localAccounts, madeHere, planCopy, prepareSource, preparedCopy, removeBackup, replaceAll, settleConflict, undo, updateFrom,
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
function runningSource() {
  if (!process.env.SERRIAN_SOURCE_DATABASE_URL) throw new TransferRefused("Set SERRIAN_SOURCE_DATABASE_URL in .env.local to read a running database.");
  return process.env.SERRIAN_SOURCE_DATABASE_URL;
}
const chosenSource = () => flag("live") ? { live: runningSource() } : { file: option("file") ?? newestBackup() };
async function confirm(expected, question) {
  if (option("confirm") === expected) return;
  if (!process.stdin.isTTY) throw new TransferRefused(`Confirmation is required: --confirm "${expected}"`);
  const prompt = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await prompt.question(`${question}\nType ${expected} to continue: `);
  prompt.close();
  if (answer !== expected) throw new TransferRefused("Canceled. Nothing was changed.");
}
const readChoices = () => {
  if (!option("choices")) throw new TransferRefused("Add --choices with a file that lists what to bring.");
  return JSON.parse(readFileSync(option("choices"), "utf8"));
};
const inCopy = async (url, work) => { const pool = await openWritable(url, { testOnly: true }), client = await pool.connect(); try { return await work(client); } finally { client.release(); await pool.end(); } };
const table = groups => { if (!progressFile) console.table(groups); };

try {
  loadEnvironment();
  publish({ state: "running" });
  let report;
  if (command === "review") {
    // The check already restored this backup, so an answer takes a second instead of a minute.
    const from = chosenSource(), copy = (from.file && await preparedCopy(from.file)) || await prepareSource(from, log), picks = readChoices();
    report = { review: await inCopy(copy.url, client => reviewChoices(client, picks)) };
    table(report.review.map(({ label, total, chosen, along }) => ({ label, total, chosen, along })));
  } else if (["rehearse", "replace", "update", "compare", "choose"].includes(command)) {
    const source = await prepareSource(chosenSource(), log);
    const shape = { origin: source.origin, headline: source.headline, groups: source.groups, orphans: source.orphans, credentials: source.credentials, people: source.people, notUsed: source.notUsed, sha256: source.sha256 };
    if (command === "rehearse") {
      const to = await openWritable(loadEnvironment());
      let from;
      try {
        // Copying a database needs it to be idle, so this comes before opening it.
        const planned = await planCopy(source, to, { actor: option("actor") });
        from = await openWritable(source.url, { testOnly: true });
        report = { ...shape, update: describePlan(planned), conflicts: planned.conflicts.slice(0, 200) };
        report.firstTime = !await hasTransferred(to);
        report.madeHere = await madeHere(to);
        report.localAccounts = (await localAccounts(from, to)).map(account => account.username ?? account.email);
        report.administrators = (await from.query(`select u.username from public."user" u join public.user_role r on r.user_id=u.id where r.role='admin' and u.username is not null order by u.created_at`)).rows.map(row => row.username);
        const areas = await inCopy(source.url, listChoices);
        mkdirSync(path.dirname(checkFile), { recursive: true });
        writeFileSync(checkFile, JSON.stringify({ source: flag("live") ? "live" : path.basename(source.file), sha256: source.sha256, report, areas: report.firstTime ? areas : await markPresent(to, areas) }));
      } finally { await from?.end(); await to.end(); }
      if (!progressFile) { console.table(source.headline); table(report.update.groups); console.log({ orphans: source.orphans, credentials: source.credentials, people: source.people, notUsed: source.notUsed }); }
    } else if (command === "compare") {
      const [from, to] = [await openWritable(source.url, { testOnly: true }), await openWritable(loadEnvironment())];
      try { report = await compareDatabases(from, to); } finally { await from.end(); await to.end(); }
      if (!progressFile) { console.log(`Checked ${report.records} records in ${report.tables} tables.`); console.table(report.differences); }
      if (report.differences.length) process.exitCode = 2;
    } else if (command === "replace") {
      if (!progressFile) console.table(source.headline);
      await confirm("COPY EVERYTHING", `This makes the website an exact copy of ${source.origin}. The current state is kept for undo.`);
      report = await replaceAll(source, { actor: option("actor"), owner: option("owner"), leaveBehind: flag("leave-behind"), log });
    } else if (command === "choose") {
      const picks = readChoices();
      await confirm("BRING THESE", `Bring the records you chose from ${source.origin}, and what they need.`);
      report = await bringChosen(source, picks, { actor: option("actor"), leaveBehind: flag("leave-behind"), log });
      if (!progressFile) console.table(report.headline ?? {});
    } else {
      await confirm("UPDATE", `Bring new and changed records from ${source.origin}. Records edited on this website are kept.`);
      report = await updateFrom(source, { actor: option("actor"), log });
      table(report.groups);
    }
  } else if (command === "undo") {
    const pool = await openWritable(loadEnvironment());
    let id = option("run");
    try { id ??= (await pool.query("select id from transfer_run where status='completed' order by started_at desc limit 1")).rows[0]?.id; } finally { await pool.end(); }
    if (!id) throw new TransferRefused("There is no transfer to undo.");
    await confirm("UNDO", "Changes made on this website since that transfer move to a recovery copy.");
    report = await undo(id, { log });
  } else if (command === "settle") {
    await settleConflict(option("run"), Number(option("position")), option("keep"));
  } else if (command === "remove") {
    if (!option("file")) throw new TransferRefused("Add --file with the backup to remove.");
    await removeBackup(option("file"));
    console.log("Removed.");
  } else if (command === "fetch") {
    console.log("Saved as " + path.basename((await fetchBackup(runningSource(), log)).file));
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
    try { console.table((await pool.query("select id, mode, source, status, started_at from transfer_run order by started_at desc limit 20")).rows); } finally { await pool.end(); }
  } else {
    console.log("Commands: rehearse, review, choose, replace, update, compare, fetch, remove, files, check, undo, history. See docs/MIGRATION-GUIDE.md.");
  }
  // The last check compared the backup with a site that has now changed.
  if (["replace", "update", "choose", "undo"].includes(command)) rmSync(checkFile, { force: true });
  if (report && ["replace", "update", "choose"].includes(command)) {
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

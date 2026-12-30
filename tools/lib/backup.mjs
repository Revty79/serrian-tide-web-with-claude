// Complete backups of this site: the database and every uploaded file.
//
// Each backup is a folder with database.dump and manifest.json. Uploaded files
// never change once stored, so all backups share one files folder and each
// backup only adds what is new. The manifest is written last: a folder without
// one is an interrupted backup and is never offered for restoring.
import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, linkSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { TEST_PREFIX, createDatabase, databaseNameOf, dropTestDatabase, loadEnvironment, openWritable, root, withDatabase, workName } from "./database.mjs";
import { digest, folderPath, FOLDERS, walk } from "./files.mjs";
import { applyTracks, inspectTracks } from "./migrations.mjs";
import { describeTables, tableName } from "./records.mjs";
import { backupDatabase, describeDatabase, exclusively, hashFile, restoreDatabase, stamp, swapIntoPlace, TransferRefused } from "./transfer.mjs";

export const backupRoot = () => path.resolve(root, process.env.SERRIAN_BACKUP_ROOT?.trim() || ".local/backups");
const slashes = value => value.replaceAll("\\", "/");

function copyOnce(from, to) {
  mkdirSync(path.dirname(to), { recursive: true });
  const partial = `${to}.${randomUUID()}.partial`;
  try { copyFileSync(from, partial); linkSync(partial, to); }
  catch (error) { if (error.code !== "EEXIST") throw error; }
  finally { if (existsSync(partial)) unlinkSync(partial); }
}

/** How many records every table holds, as seen by this connection. */
async function countRecords(client) {
  const counts = {};
  for (const schema of ["public", "platform"]) for (const table of await describeTables(client, schema)) {
    counts[`${schema}.${table.name}`] = (await client.query(`select count(*)::int as n from ${tableName(table)}`)).rows[0].n;
  }
  return counts;
}

export async function createBackup({ log = () => {} } = {}) {
  const base = loadEnvironment(), name = `site-${stamp()}`, folder = path.join(backupRoot(), name);
  mkdirSync(folder, { recursive: true });
  log("Copying the database");
  const pool = await openWritable(base);
  let counts, migrations, database;
  try {
    const client = await pool.connect();
    try {
      // The counts and the copy come from the same instant, even while people use the site.
      await client.query("begin isolation level repeatable read read only");
      const { rows: [{ id }] } = await client.query("select pg_export_snapshot() as id");
      database = await backupDatabase(base, path.join(folder, "database.dump"), { snapshot: id });
      counts = await countRecords(client);
      await client.query("commit");
    } finally { client.release(); }
    migrations = Object.fromEntries((await inspectTracks(pool)).map(track => [track.name, track.applied]));
  } finally { await pool.end(); }
  // Files are read after the database, so every file the database mentions is included.
  const files = {};
  let added = 0, bytes = 0;
  for (const store of FOLDERS) {
    const origin = folderPath(store);
    files[store.name] = [];
    if (!existsSync(origin)) continue;
    log(`Copying ${store.label}`);
    for (const file of walk(origin)) {
      const relative = slashes(path.relative(origin, file)), size = statSync(file).size, kept = path.join(backupRoot(), "files", store.name, relative);
      if (!existsSync(kept)) { copyOnce(file, kept); added++; }
      if (statSync(kept).size !== size) throw new Error(`${store.name}/${relative} did not copy exactly.`);
      files[store.name].push([relative, size]); bytes += size;
    }
  }
  let commit = null;
  try { commit = execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim(); } catch { /* A deployed copy may not have Git. */ }
  const manifest = { format: "serrian-tide-backup", version: 1, name, createdAt: new Date().toISOString(), database: { name: databaseNameOf(base), bytes: database.bytes, sha256: database.sha256 }, commit, migrations, counts, files };
  const temporary = path.join(folder, "manifest.partial");
  writeFileSync(temporary, JSON.stringify(manifest));
  renameSync(temporary, path.join(folder, "manifest.json"));
  return { name, folder, bytes: database.bytes + bytes, files: Object.values(files).flat().length, added };
}

export function listBackups() {
  const base = backupRoot();
  if (!existsSync(base)) return [];
  return readdirSync(base).filter(name => /^site-\d{14}$/.test(name) && existsSync(path.join(base, name, "manifest.json"))).sort().reverse();
}
export function readManifest(name) {
  if (!/^site-\d{14}$/.test(name)) throw new TransferRefused("Choose a backup from the list.");
  const file = path.join(backupRoot(), name, "manifest.json");
  if (!existsSync(file)) throw new TransferRefused(`Backup ${name} was not found or never finished.`);
  const manifest = JSON.parse(readFileSync(file, "utf8"));
  if (manifest.format !== "serrian-tide-backup" || manifest.version !== 1) throw new TransferRefused("This backup was made by a different version.");
  return manifest;
}

/** Nothing is assumed: the dump's checksum and every file are looked at. `full` also rereads every file. */
export async function verifyBackup(name, { full = false } = {}) {
  const manifest = readManifest(name), problems = [];
  const dump = path.join(backupRoot(), name, "database.dump");
  if (!existsSync(dump)) problems.push("The database copy is missing.");
  else if (await hashFile(dump) !== manifest.database.sha256) problems.push("The database copy is damaged.");
  for (const [folder, files] of Object.entries(manifest.files)) for (const [relative, bytes] of files) {
    const kept = path.join(backupRoot(), "files", folder, relative), named = /^([a-f0-9]{64})(\.i16)?$/.exec(path.basename(relative))?.[1];
    if (!existsSync(kept) || statSync(kept).size !== bytes) problems.push(`${folder}/${relative} is missing or incomplete.`);
    else if (full && named && await digest(kept) !== named) problems.push(`${folder}/${relative} is damaged.`);
  }
  return { manifest, problems };
}

/**
 * Restores into a scratch copy and compares it with the manifest. Only `replace`
 * then moves the site onto it, and the database it replaces is kept.
 */
export async function restoreBackup(name, { replace = false, log = () => {} } = {}) {
  const base = loadEnvironment();
  log("Checking the backup");
  const { manifest, problems } = await verifyBackup(name);
  if (problems.length) throw new TransferRefused(`This backup can’t be restored:\n  ${problems.slice(0, 10).join("\n  ")}`);
  return exclusively(base, async maintenance => {
    const scratch = `${TEST_PREFIX}restore_${stamp()}`, url = withDatabase(base, scratch);
    let result;
    await createDatabase(base, scratch);
    try {
      log("Restoring a separate copy");
      await restoreDatabase(path.join(backupRoot(), name, "database.dump"), url);
      const pool = await openWritable(url, { testOnly: true });
      try {
        const client = await pool.connect();
        let counts;
        try { counts = await countRecords(client); } finally { client.release(); }
        const { orphans } = await describeDatabase(pool), different = Object.keys({ ...counts, ...manifest.counts }).filter(table => counts[table] !== manifest.counts[table]);
        if (different.length || orphans.length) throw new Error(`The restored copy doesn’t match its manifest: ${different.join(", ") || "broken references"}.`);
        const behind = (await inspectTracks(pool)).reduce((sum, track) => sum + track.pending.length, 0);
        if (behind) { log(`Bringing the copy up to this release (${behind} steps)`); await applyTracks(pool); }
        result = { name, records: Object.values(counts).reduce((sum, count) => sum + count, 0), upgraded: behind, files: Object.values(manifest.files).flat().length };
      } finally { await pool.end(); }
      if (!replace) return { ...result, replaced: false };
      log("Putting back missing files");
      let restored = 0;
      for (const store of FOLDERS) for (const [relative] of manifest.files[store.name] ?? []) {
        const target = path.join(folderPath(store), relative);
        if (!existsSync(target)) { copyOnce(path.join(backupRoot(), "files", store.name, relative), target); restored++; }
      }
      const previous = workName(base, "previous", stamp(17));
      log("Switching the website to the restored copy");
      await swapIntoPlace(maintenance, databaseNameOf(base), scratch, previous);
      return { ...result, replaced: true, previous, restored };
    } finally { await dropTestDatabase(base, scratch); }
  });
}

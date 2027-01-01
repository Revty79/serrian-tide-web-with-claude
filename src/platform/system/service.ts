import "server-only";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { opendir, readdir, readFile, stat, statfs } from "node:fs/promises";
import path from "node:path";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { Refused } from "../authority/core";

const root = process.cwd();
const FOLDERS = [["Artwork", "SERRIAN_ASSET_ROOT", "atlas-assets"], ["Shop files", "SERRIAN_STORE_ROOT", "store-files"]] as const;
const backupRoot = () => path.resolve(/* turbopackIgnore: true */ root, process.env.SERRIAN_BACKUP_ROOT?.trim() || ".local/backups");

async function changes() {
  const journal = JSON.parse(await readFile(path.join(/* turbopackIgnore: true */ root, "drizzle/meta/_journal.json"), "utf8")) as { entries: unknown[] };
  const { rows: [row] } = await db.execute<{ n: number }>(sql`select count(*)::int as n from drizzle.__drizzle_migrations`);
  return { applied: row.n, total: journal.entries.length };
}

/** What a monitoring service may see: whether the site works, and nothing about it. */
export async function health() {
  try {
    const { applied, total } = await Promise.race([changes(), new Promise<never>((_, reject) => setTimeout(() => reject(new Error("The database did not answer in time.")), 5000).unref())]);
    return { ok: applied === total, reason: applied === total ? "ready" : "update-needed" };
  } catch (error) { console.error("Health check:", error); return { ok: false, reason: "database-unavailable" }; }
}

async function measure(folder: string): Promise<{ files: number; bytes: number }> {
  let files = 0, bytes = 0;
  if (!existsSync(folder)) return { files, bytes };
  for await (const entry of await opendir(folder, { recursive: true })) if (entry.isFile()) { files++; bytes += (await stat(path.join(/* turbopackIgnore: true */ entry.parentPath, entry.name)).catch(() => ({ size: 0 }))).size; }
  return { files, bytes };
}

export async function systemReport() {
  const backups = backupRoot();
  const [applied, { rows: [database] }, storage, disk, names] = await Promise.all([
    changes(),
    db.execute<{ name: string; bytes: string; version: string; connections: number }>(sql`select current_database() as name, pg_database_size(current_database())::text as bytes, current_setting('server_version') as version, (select count(*)::int from pg_stat_activity where datname = current_database()) as connections`),
    Promise.all(FOLDERS.map(async ([label, setting, name]) => ({ label, ...await measure(path.resolve(/* turbopackIgnore: true */ root, process.env[setting]?.trim() || path.join("storage", name))) }))),
    statfs(root), existsSync(backups) ? readdir(backups) : [],
  ]);
  const finished = (await Promise.all(names.filter(name => /^site-\d{14}$/.test(name)).sort().reverse().slice(0, 10).map(async name => {
    try {
      const manifest = JSON.parse(await readFile(path.join(/* turbopackIgnore: true */ backups, name, "manifest.json"), "utf8")) as { createdAt: string; database: { bytes: number }; files: Record<string, unknown[]> };
      return { name, createdAt: manifest.createdAt, bytes: manifest.database.bytes, files: Object.values(manifest.files).flat().length };
    } catch { return null; }
  }))).filter(entry => entry !== null);
  return { changes: applied, database: { ...database, bytes: Number(database.bytes) }, storage, disk: { free: disk.bavail * disk.bsize, total: disk.blocks * disk.bsize }, backups: finished, node: process.version, uptime: process.uptime() };
}

let running: Promise<string> | null = null;
/** Runs the same command as npm run backup, in its own process. */
export function backUpNow() {
  if (running) throw new Refused("A backup is already running.");
  running = new Promise<string>((resolve, reject) => {
    const child = spawn(process.execPath, [path.join(/* turbopackIgnore: true */ root, "tools", "backup.mjs"), "create"], { cwd: root, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
    let output = "", problem = "";
    child.stdout.on("data", chunk => { output += chunk; }); child.stderr.on("data", chunk => { problem += chunk; });
    child.once("error", reject);
    child.once("exit", code => code === 0 ? resolve(/Backup (site-\d{14}) is complete/.exec(output)?.[1] ?? "") : reject(new Error(problem || "The backup failed.")));
  }).finally(() => { running = null; });
  return running;
}
/** Before the site's own records change. `what` is what stays as it was when there is no backup. */
export async function backUpBefore(what: string, backUp: () => Promise<string> = backUpNow) {
  try { return await backUp(); } catch (error) {
    if (error instanceof Refused) throw error;
    console.error(error);
    throw new Refused(`The backup didn’t work, so no ${what} was changed. Try Back up now, further down this page, and see what it says.`);
  }
}

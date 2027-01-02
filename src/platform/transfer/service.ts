import "server-only";
import { spawn } from "node:child_process";
import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, open, readdir, readFile, rename, stat, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { transferConflict, transferRun } from "@/db/transfer-schema";
import { type Member, Refused } from "../authority/core";
import { recordEvent } from "../authority/history";
import type { ChoiceArea, Picks, TransferCheck, TransferCommand, TransferJob, TransferStatus } from "./model";

const root = process.cwd();
const workFolder = path.resolve(/* turbopackIgnore: true */ root, process.env.SERRIAN_TRANSFER_ROOT || ".local"); // The same rule as tools/lib/transfer.mjs.
const importFolder = path.join(/* turbopackIgnore: true */ workFolder, "import");
const jobFolder = path.join(/* turbopackIgnore: true */ workFolder, "transfer");
const currentFile = path.join(/* turbopackIgnore: true */ jobFolder, "current.json");
const checkFile = path.join(/* turbopackIgnore: true */ jobFolder, "check.json");
const picksRule = z.record(z.string().regex(/^[a-z_]{1,40}$/), z.union([z.literal(true), z.array(z.string().max(200)).max(50_000)]));
type Stored = TransferJob & { tokenHash: string };
const hash = (value: string) => createHash("sha256").update(value).digest("hex");

export async function listBackups() {
  await mkdir(importFolder, { recursive: true });
  const names = (await readdir(importFolder)).filter(name => name.endsWith(".dump"));
  const files = await Promise.all(names.map(async name => { const info = await stat(path.join(/* turbopackIgnore: true */ importFolder, name)); return { name, bytes: info.size, modified: info.mtime.toISOString() }; }));
  return files.sort((a, b) => b.modified.localeCompare(a.modified));
}
export const liveSourceName = () => {
  try { return process.env.SERRIAN_SOURCE_DATABASE_URL ? decodeURIComponent(new URL(process.env.SERRIAN_SOURCE_DATABASE_URL).pathname.slice(1)) : null; } catch { return null; }
};

function backupPath(name: string) {
  if (!/^[\w][\w .()-]{0,150}\.dump$/.test(name)) throw new Refused("Use a backup file whose name ends in .dump.");
  return path.join(/* turbopackIgnore: true */ importFolder, name);
}

/** Written to a temporary name first, so an interrupted upload never looks complete. */
export async function receiveBackup(name: string, body: ReadableStream<Uint8Array>) {
  const target = backupPath(name), partial = `${target}.${randomUUID()}.partial`;
  if (existsSync(target)) throw new Refused("A backup with this name is already here. Rename the file and try again.");
  await mkdir(importFolder, { recursive: true });
  const file = await open(partial, "wx");
  let size = 0, checked = false;
  try {
    let head = Buffer.alloc(0);
    for (const reader = body.getReader(); ;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!checked) {
        head = Buffer.concat([head, value.subarray(0, 5)]);
        if (head.length >= 5) { if (head.subarray(0, 5).toString("latin1") !== "PGDMP") throw new Refused("This isn’t a PostgreSQL backup made with pg_dump -Fc."); checked = true; }
      }
      await file.write(value); size += value.length;
    }
    if (!checked) throw new Refused("This isn’t a PostgreSQL backup made with pg_dump -Fc.");
    await file.close();
    await rename(partial, target);
  } catch (error) {
    await file.close().catch(() => {});
    await unlink(partial).catch(() => {});
    throw error;
  }
  return { name, bytes: size };
}

const alive = (pid: number) => { try { process.kill(pid, 0); return true; } catch { return false; } };
async function readJson<T>(file: string): Promise<T | null> { try { return JSON.parse(await readFile(file, "utf8")) as T; } catch { return null; } }

export async function currentTransfer(): Promise<{ job: Stored; status: TransferStatus } | null> {
  const job = await readJson<Stored>(currentFile);
  if (!job) return null;
  const progress = await readJson<TransferStatus & { pid?: number }>(path.join(/* turbopackIgnore: true */ jobFolder, job.id + ".json"));
  if (!progress) {
    const waiting = Date.now() - Date.parse(job.startedAt) < 20_000;
    return { job, status: waiting ? { state: "running", steps: [] } : { state: "failed", steps: [], message: "The transfer didn’t start. Check that the tools folder and PostgreSQL programs are installed." } };
  }
  const { pid, ...status } = progress;
  if (status.state === "running" && pid && !alive(pid)) return { job, status: { ...status, state: "failed", message: "The transfer stopped before finishing. Your site was not switched. You can run it again." } };
  return { job, status };
}

const CONFIRMATIONS: Partial<Record<TransferCommand, string>> = { replace: "COPY EVERYTHING", choose: "BRING THESE", update: "UPDATE", undo: "UNDO" };

/**
 * Runs in its own process: a transfer continues if this page closes, and the
 * website can be moved to the new database while it reports progress.
 */
export async function startTransfer(actorId: string, command: TransferCommand, options: { source?: string; owner?: string; leaveBehind?: boolean; run?: string; folder?: string; confirmation?: string; picks?: Picks }) {
  const running = await currentTransfer();
  if (running?.status.state === "running") throw new Refused("Another transfer is still running.");
  const wanted = CONFIRMATIONS[command];
  if (wanted && options.confirmation !== wanted) throw new Refused(`Type ${wanted} to confirm.`);
  const args = [path.join(/* turbopackIgnore: true */ root, "tools", "transfer.mjs"), command];
  if (["rehearse", "review", "choose", "replace", "update", "compare"].includes(command)) {
    if (options.source === "live") { if (!liveSourceName()) throw new Refused("No live source is set up."); args.push("--live"); }
    else { const file = backupPath(options.source ?? ""); if (!existsSync(file)) throw new Refused("Choose a backup first."); args.push("--file", file); }
  }
  if (command === "replace" && !options.owner && (await lastCheck())?.report.administrators?.length) throw new Refused("Choose your account on the original site. It becomes the Website Owner.");
  if (command === "files") {
    if (!options.folder || !path.isAbsolute(options.folder)) throw new Refused("Enter the full path of the original site’s storage folder.");
    args.push("--from", options.folder);
  }
  if (command === "undo") args.push("--run", String(options.run));
  if (wanted) args.push("--confirm", wanted);
  if (options.owner) args.push("--owner", options.owner);
  if (options.leaveBehind) args.push("--leave-behind");
  const id = randomUUID(), token = randomBytes(24).toString("base64url");
  await mkdir(jobFolder, { recursive: true });
  if (command === "review" || command === "choose") {
    const picks = picksRule.safeParse(options.picks), file = path.join(/* turbopackIgnore: true */ jobFolder, id + "-choices.json");
    if (!picks.success || !Object.values(picks.data).some(value => value === true || value.length)) throw new Refused("Tick something to bring first.");
    await writeFile(file, JSON.stringify(picks.data));
    args.push("--choices", file);
  }
  args.push("--actor", actorId, "--progress", path.join(/* turbopackIgnore: true */ jobFolder, id + ".json"));
  const job: Stored = { id, command, source: options.source ?? options.folder ?? "", startedAt: new Date().toISOString(), tokenHash: hash(token) };
  await writeFile(currentFile, JSON.stringify(job));
  const child = spawn(process.execPath, args, { cwd: root, detached: true, windowsHide: true, stdio: "ignore", env: process.env });
  child.on("error", error => console.error("The transfer could not start:", error.message));
  child.unref();
  return { id, token };
}

const readCheck = () => readJson<TransferCheck & { areas: ChoiceArea[] }>(checkFile);
export async function lastCheck(): Promise<TransferCheck | null> {
  const check = await readCheck();
  return check && { source: check.source, report: check.report };
}
/** The names in the backup that was checked last, for choosing from. */
export const transferRecords = async () => (await readCheck())?.areas ?? null;

/** The person who started a transfer can still see its result after a full copy signs everyone out. */
export async function transferForToken(token: string) {
  const current = await currentTransfer();
  if (!current || !token) return null;
  const given = Buffer.from(hash(token)), expected = Buffer.from(current.job.tokenHash);
  return given.length === expected.length && timingSafeEqual(given, expected) ? current : null;
}

export async function transferHistory() {
  const runs = await db.select().from(transferRun).orderBy(desc(transferRun.startedAt)).limit(20);
  const latest = runs.find(run => run.status === "completed");
  const conflicts = latest ? await db.select().from(transferConflict).where(eq(transferConflict.runId, latest.id)).orderBy(transferConflict.position).limit(200) : [];
  return { runs, latest: latest?.id ?? null, conflicts };
}

export async function settleTransferConflict(runId: string, position: number, choice: "ours" | "theirs") {
  const [conflict] = await db.select().from(transferConflict).where(and(eq(transferConflict.runId, runId), eq(transferConflict.position, position)));
  if (!conflict) throw new Refused("That record no longer needs a decision.");
  await finish(["settle", "--run", runId, "--position", String(position), "--keep", choice], "The decision wasn’t saved.");
}

/** A short command of the same tool, which the page waits for. */
const finish = (args: string[], otherwise: string) => new Promise<void>((resolve, reject) => {
  const child = spawn(process.execPath, [path.join(/* turbopackIgnore: true */ root, "tools", "transfer.mjs"), ...args], { cwd: root, windowsHide: true, stdio: ["ignore", "ignore", "pipe"], env: process.env });
  let problem = "";
  child.stderr.on("data", chunk => { problem = (problem + chunk).slice(-500); });
  child.once("error", reject);
  child.once("exit", code => code === 0 ? resolve() : reject(new Refused(problem.trim() || otherwise)));
});

/** Delete a backup someone added, with everything that was read from it. What was brought over stays. */
export async function removeBackup(member: Member, name: string) {
  if (!member.permissions.has("transfer.run")) throw new Refused("Only the Website Owner can remove a backup.");
  if ((await currentTransfer())?.status.state === "running") throw new Refused("A transfer is still running. Remove the backup when it is finished.");
  if (!(await listBackups()).some(file => file.name === name)) throw new Refused("That backup isn’t here any more.");
  await finish(["remove", "--file", name], "The backup wasn’t removed.");
  await db.transaction(tx => recordEvent(tx, { actorId: member.id, action: "transfer.backup-removed", subject: name }));
}

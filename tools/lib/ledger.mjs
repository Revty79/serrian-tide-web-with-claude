import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { root } from "./database.mjs";

const sha = bytes => createHash("sha256").update(bytes).digest("hex");

export function readJournal(folder = path.join(root, "drizzle")) {
  const { entries } = JSON.parse(readFileSync(path.join(folder, "meta/_journal.json"), "utf8"));
  return entries.map(entry => ({ ...entry, hashes: acceptedHashes(readFileSync(path.join(folder, entry.tag + ".sql")), entry.tag) }));
}

/**
 * Older migrations were checked out with either Windows or Unix line endings,
 * so the same SQL can be recorded under different checksums. Two migrations
 * also have one reviewed historical form each.
 */
export function acceptedHashes(raw, tag) {
  const lf = Buffer.from(raw.toString("utf8").replaceAll("\r\n", "\n"));
  const crlf = Buffer.from(lf.toString("utf8").replaceAll("\n", "\r\n"));
  const hashes = [sha(raw), sha(lf), sha(crlf)];
  if (tag === "0172_world_continuity_unit_updates" && lf.at(-1) === 10) {
    hashes.push(sha(Buffer.concat([lf.subarray(0, -1), Buffer.from("\r\n")])));
  }
  if (tag === "0174_artwork_library") {
    hashes.push(sha(readFileSync(path.join(root, "ops/historical-migrations/0174_artwork_library.initial-dev.sql"))));
  }
  return [...new Set(hashes)];
}

export async function readLedger(pool, table = "__drizzle_migrations") {
  const { rows } = await pool.query("select to_regclass($1) is not null as present", [`drizzle.${table}`]);
  if (!rows[0].present) return [];
  return (await pool.query(`select hash, created_at::text as created_at from drizzle."${table}" order by created_at, id`)).rows;
}

export function compareLedger(journal, ledger) {
  const problems = [];
  if (ledger.length > journal.length) {
    problems.push(`The database has ${ledger.length} migrations and this release only knows ${journal.length}. It is newer than this code.`);
  }
  for (const [index, row] of ledger.entries()) {
    const entry = journal[index];
    if (!entry) break;
    if (String(entry.when) !== row.created_at) problems.push(`Position ${index} should be ${entry.tag}, but the recorded time is ${row.created_at}.`);
    else if (!entry.hashes.includes(row.hash)) problems.push(`${entry.tag} was applied with different contents (checksum ${row.hash.slice(0, 12)}).`);
  }
  return {
    total: journal.length, applied: ledger.length, problems,
    pending: journal.slice(ledger.length).map(entry => entry.tag),
  };
}

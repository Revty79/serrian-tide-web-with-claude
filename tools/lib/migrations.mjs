// The database has one history: the numbered files in drizzle/. The first one is the whole database as it stood
// when this project became one site. Later changes add a file; a file that has run anywhere never changes.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { root } from "./database.mjs";

const folder = path.join(root, "drizzle");
const files = () => JSON.parse(readFileSync(path.join(folder, "meta/_journal.json"), "utf8")).entries
  .map(entry => ({ ...entry, hash: createHash("sha256").update(readFileSync(path.join(folder, entry.tag + ".sql"))).digest("hex") }));
const exists = async (pool, name) => (await pool.query("select to_regclass($1) is not null as yes", [name])).rows[0].yes;

/** What has run, what is waiting, and anything that doesn't belong to this release. */
export async function inspectDatabase(pool) {
  const known = files(), problems = [];
  const ran = await exists(pool, "drizzle.__drizzle_migrations")
    ? (await pool.query("select hash, created_at::text as time from drizzle.__drizzle_migrations order by created_at, id")).rows : [];
  if (ran.length > known.length) problems.push(`The database has ${ran.length} changes and this release knows ${known.length}. It is newer than this code.`);
  ran.slice(0, known.length).forEach((row, index) => {
    if (row.time !== String(known[index].when)) problems.push(`Change ${index + 1} should be ${known[index].tag}, but something else ran there.`);
    else if (row.hash !== known[index].hash) problems.push(`${known[index].tag} ran with different contents.`);
  });
  return {
    total: known.length, applied: ran.length, problems, pending: known.slice(ran.length).map(entry => entry.tag),
    // Until December 2026 this site kept its own tables in a second part named "platform".
    twoParts: await exists(pool, "drizzle.__platform_migrations"),
  };
}

export async function updateDatabase(pool) {
  const before = await inspectDatabase(pool);
  if (before.problems.length) throw new Error(`This database doesn't match this release:\n  ${before.problems.join("\n  ")}`);
  await migrate(drizzle(pool), { migrationsFolder: folder });
  const after = await inspectDatabase(pool);
  if (after.pending.length || after.problems.length) throw new Error("The database was changed, but its history is incomplete.");
  return after;
}

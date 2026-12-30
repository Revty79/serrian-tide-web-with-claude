import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import path from "node:path";
import { root } from "./database.mjs";
import { compareLedger, readJournal, readLedger } from "./ledger.mjs";

/** The original site's history first, then this project's additions. */
export const TRACKS = [
  { name: "Serrian Tide", folder: path.join(root, "drizzle"), table: "__drizzle_migrations" },
  { name: "Platform", folder: path.join(root, "drizzle-platform"), table: "__platform_migrations" },
];

export async function inspectTracks(pool) {
  const result = [];
  for (const track of TRACKS) {
    result.push({ ...track, ...compareLedger(readJournal(track.folder), await readLedger(pool, track.table)) });
  }
  return result;
}

export async function applyTracks(pool) {
  for (const track of await inspectTracks(pool)) {
    if (track.problems.length) throw new Error(`${track.name} history does not match this release:\n  ${track.problems.join("\n  ")}`);
  }
  for (const track of TRACKS) await migrate(drizzle(pool), { migrationsFolder: track.folder, migrationsTable: track.table });
  const after = await inspectTracks(pool);
  if (after.some(track => track.pending.length || track.problems.length)) {
    throw new Error("Migrations ran but the recorded history is incomplete.");
  }
  return after;
}

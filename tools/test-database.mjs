// node tools/test-database.mjs <suffix>   recreate serrian_tide_claude_test_<suffix>
// The first run builds a migrated template with official content. Later runs copy it.
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  TEST_PREFIX, assertAllowed, createDatabase, databaseExists, dropTestDatabase,
  loadEnvironment, openWritable, root, withDatabase, withMaintenance,
} from "./lib/database.mjs";
import { importOfficialContent } from "./lib/content.mjs";
import { compareLedger, readJournal, readLedger } from "./lib/ledger.mjs";

export const TEMPLATE = TEST_PREFIX + "template";

export async function ensureTemplate(base = loadEnvironment()) {
  const url = withDatabase(base, TEMPLATE);
  if (await databaseExists(base, TEMPLATE)) {
    const pool = await openWritable(url, { testOnly: true });
    const state = compareLedger(readJournal(), await readLedger(pool));
    await pool.end();
    if (!state.pending.length && !state.problems.length) return TEMPLATE;
    await dropTestDatabase(base, TEMPLATE);
  }
  await createDatabase(base, TEMPLATE);
  const pool = await openWritable(url, { testOnly: true });
  await migrate(drizzle(pool), { migrationsFolder: path.join(root, "drizzle") });
  await pool.end();
  importOfficialContent(url);
  return TEMPLATE;
}

export async function createTestDatabase(suffix, base = loadEnvironment()) {
  const name = TEST_PREFIX + suffix;
  assertAllowed(name, { testOnly: true });
  await ensureTemplate(base);
  await dropTestDatabase(base, name);
  await withMaintenance(base, client => client.query(`create database "${name}" template "${TEMPLATE}"`));
  return withDatabase(base, name);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await createTestDatabase(process.argv[2] ?? "journey");
  console.log("Ready: " + TEST_PREFIX + (process.argv[2] ?? "journey"));
}

// node tools/test-database.mjs <suffix>   recreate serrian_tide_claude_test_<suffix>
// The first run builds a template with official content. Later runs copy it.
import { pathToFileURL } from "node:url";
import {
  TEST_PREFIX, assertAllowed, createDatabase, databaseExists, dropTestDatabase,
  loadEnvironment, openWritable, withDatabase, withMaintenance,
} from "./lib/database.mjs";
import { importOfficialContent } from "./lib/content.mjs";
import { inspectDatabase, updateDatabase } from "./lib/migrations.mjs";

export const TEMPLATE = TEST_PREFIX + "template";

export async function ensureTemplate(base = loadEnvironment()) {
  const url = withDatabase(base, TEMPLATE);
  if (await databaseExists(base, TEMPLATE)) {
    const pool = await openWritable(url, { testOnly: true });
    const state = await inspectDatabase(pool);
    await pool.end();
    if (!state.pending.length && !state.problems.length) return TEMPLATE;
    await dropTestDatabase(base, TEMPLATE);
  }
  await createDatabase(base, TEMPLATE);
  try {
    const pool = await openWritable(url, { testOnly: true });
    try { await updateDatabase(pool); } finally { await pool.end(); }
    importOfficialContent(url);
  } catch (error) { await dropTestDatabase(base, TEMPLATE); throw error; }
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

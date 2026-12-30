// node tools/test-database.mjs <suffix>   recreate serrian_tide_claude_test_<suffix>
// The first run builds a migrated template with official content. Later runs copy it.
import { pathToFileURL } from "node:url";
import {
  TEST_PREFIX, assertAllowed, createDatabase, databaseExists, dropTestDatabase,
  loadEnvironment, openWritable, withDatabase, withMaintenance,
} from "./lib/database.mjs";
import { importOfficialContent } from "./lib/content.mjs";
import { applyTracks, inspectTracks } from "./lib/migrations.mjs";

export const TEMPLATE = TEST_PREFIX + "template";

export async function ensureTemplate(base = loadEnvironment()) {
  const url = withDatabase(base, TEMPLATE);
  if (await databaseExists(base, TEMPLATE)) {
    const pool = await openWritable(url, { testOnly: true });
    const tracks = await inspectTracks(pool);
    await pool.end();
    if (tracks.every(track => !track.pending.length && !track.problems.length)) return TEMPLATE;
    await dropTestDatabase(base, TEMPLATE);
  }
  await createDatabase(base, TEMPLATE);
  const pool = await openWritable(url, { testOnly: true });
  await applyTracks(pool);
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

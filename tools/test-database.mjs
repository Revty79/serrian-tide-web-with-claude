// node tools/test-database.mjs <suffix>   recreate serrian_tide_claude_test_<suffix>
// The first run builds a template with official content. Later runs copy it, until a migration or that content changes.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  TEST_PREFIX, assertAllowed, createDatabase, databaseExists, dropTestDatabase,
  loadEnvironment, openWritable, root, withDatabase, withMaintenance,
} from "./lib/database.mjs";
import { importOfficialContent } from "./lib/content.mjs";
import { inspectDatabase, updateDatabase } from "./lib/migrations.mjs";
import { reserveLocalIds } from "./lib/transfer.mjs";

export const TEMPLATE = TEST_PREFIX + "template";

/** Changes with anything the official content is made from. */
export function contentStamp() {
  const hash = createHash("sha256").update("own records count from a million");
  for (const folder of ["data", "tools/content"]) {
    const files = readdirSync(path.join(root, folder), { recursive: true, withFileTypes: true }).filter(entry => entry.isFile()).map(entry => path.join(entry.parentPath, entry.name));
    for (const file of files.sort()) hash.update(path.relative(root, file).replaceAll("\\", "/")).update(readFileSync(file));
  }
  return hash.digest("hex");
}

export async function ensureTemplate(base = loadEnvironment()) {
  const url = withDatabase(base, TEMPLATE), stamp = contentStamp();
  if (await databaseExists(base, TEMPLATE)) {
    const pool = await openWritable(url, { testOnly: true });
    const state = await inspectDatabase(pool);
    const { rows: [built] } = await pool.query("select shobj_description(oid, 'pg_database') as stamp from pg_database where datname = current_database()");
    await pool.end();
    if (!state.pending.length && !state.problems.length && built.stamp === stamp) return TEMPLATE;
    await dropTestDatabase(base, TEMPLATE);
  }
  await createDatabase(base, TEMPLATE);
  try {
    const pool = await openWritable(url, { testOnly: true });
    try { await updateDatabase(pool); } finally { await pool.end(); }
    importOfficialContent(url);
    // A site that took over another one counts its own new records from a million. The tests count like it, so a limit on IDs shows up here.
    const own = await openWritable(url, { testOnly: true });
    try { await reserveLocalIds(own, (await own.query("select tablename as name from pg_tables where schemaname='public'")).rows); } finally { await own.end(); }
    await withMaintenance(base, client => client.query(`comment on database "${TEMPLATE}" is '${stamp}'`));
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

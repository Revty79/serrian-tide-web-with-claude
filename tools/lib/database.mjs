// Every tool in this folder goes through here. The connected database name is
// read back from the server before any statement that could change data.
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import pg from "pg";

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const APPLICATION_DATABASE = "serrian_tide_claude";
export const TEST_PREFIX = "serrian_tide_claude_test_";

export function loadEnvironment() {
  dotenv.config({ path: path.join(root, ".env.local"), quiet: true });
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is missing. Copy .env.example to .env.local and fill it in.");
  }
  return process.env.DATABASE_URL;
}

export const isTestName = name => new RegExp(`^${TEST_PREFIX}[a-z0-9_]{1,30}$`).test(name);
export const isAllowedName = name => name === APPLICATION_DATABASE || isTestName(name);

export function databaseNameOf(connectionString) {
  return decodeURIComponent(new URL(connectionString).pathname.slice(1));
}

/** The database and its server. One computer can have the same name on two PostgreSQL servers. */
export function describeAddress(connectionString) {
  const url = new URL(connectionString);
  return `${databaseNameOf(connectionString)} (${url.hostname}, port ${url.port || "5432"})`;
}

export function withDatabase(connectionString, name) {
  const url = new URL(connectionString);
  url.pathname = "/" + encodeURIComponent(name);
  return url.toString();
}

/** Refuse anything except this application's own database and its disposable copies. */
export function assertAllowed(name, { testOnly = false } = {}) {
  if (testOnly ? !isTestName(name) : !isAllowedName(name)) {
    throw new Error(`Refusing to change database "${name}". ` + (testOnly
      ? `Only disposable databases named ${TEST_PREFIX}* are allowed here.`
      : `Only ${APPLICATION_DATABASE} and ${TEST_PREFIX}* are allowed.`));
  }
}

/** Connect for writing. The server, not the URL, confirms which database this is. */
export async function openWritable(connectionString, options = {}) {
  assertAllowed(databaseNameOf(connectionString), options);
  const pool = new pg.Pool({ connectionString, max: 4, options: "-c timezone=UTC" });
  try {
    const { rows } = await pool.query("select current_database() as name");
    assertAllowed(rows[0].name, options);
    return pool;
  } catch (error) {
    await pool.end();
    throw error;
  }
}

/** Connect to any database without the ability to write to it. */
export async function openReadOnly(connectionString) {
  const pool = new pg.Pool({ connectionString, max: 2, options: "-c default_transaction_read_only=on -c timezone=UTC" });
  const { rows } = await pool.query("show default_transaction_read_only");
  if (rows[0].default_transaction_read_only !== "on") {
    await pool.end();
    throw new Error("The source connection did not become read-only. Nothing was read.");
  }
  return pool;
}

/** Create or drop databases through the maintenance database of the same server. */
export async function withMaintenance(connectionString, run) {
  const client = new pg.Client({ connectionString: withDatabase(connectionString, "postgres") });
  await client.connect();
  try { return await run(client); } finally { await client.end(); }
}

export async function databaseExists(connectionString, name) {
  return withMaintenance(connectionString, async client =>
    (await client.query("select 1 from pg_database where datname = $1", [name])).rowCount === 1);
}

/** What to do when the login can't make the separate copies that transfers, backups and updates work on. */
export const allowCopies = connectionString => `In pgAdmin, open Login/Group Roles, right-click ${decodeURIComponent(new URL(connectionString).username)} and choose Properties. Under Privileges, turn on “Create databases?” and save.`;

export async function createDatabase(connectionString, name, template = "template0") {
  assertAllowed(name);
  await withMaintenance(connectionString, client =>
    client.query(`create database ${pg.escapeIdentifier(name)} template ${pg.escapeIdentifier(template)} encoding 'UTF8'`)).catch(error => {
    if (error.code !== "42501") throw error;
    throw new Error(`The site works on a separate copy first, and its database login isn’t allowed to make one. ${allowCopies(connectionString)} Then try again. Nothing was changed.`);
  });
}

/** An ordinary login can't close another login's connection, and a database in use can't be switched. */
export async function assertNobodyElse(client, names) {
  const { rows } = await client.query(`select distinct datname, coalesce(nullif(application_name, ''), 'Another program') as program from pg_stat_activity
    where datname = any($1) and usesysid is not null and not pg_has_role(usesysid, 'usage')`, [names]);
  if (rows.length) throw new Error(`${[...new Set(rows.map(row => row.program))].join(", ")} is connected to ${rows[0].datname} with another login. Close that connection and try again. In pgAdmin, right-click the database and choose Disconnect from database. The website was not changed.`);
}
export async function closeConnections(client, names) {
  await assertNobodyElse(client, names);
  await client.query(`select pg_terminate_backend(pid) from pg_stat_activity
    where datname = any($1) and pid <> pg_backend_pid() and usesysid is not null and pg_has_role(usesysid, 'usage')`, [names]);
}

/**
 * Names for scratch and recovery copies. A test site's copies say so in their name, so a test that tidies up
 * can never remove the recovery copy of the real website.
 */
export const workName = (connectionString, kind, time) =>
  TEST_PREFIX + (databaseNameOf(connectionString) === APPLICATION_DATABASE ? "" : "t_") + kind + (time ? "_" + time : "");

export async function dropTestDatabase(connectionString, name) {
  assertAllowed(name, { testOnly: true });
  const drop = `drop database if exists ${pg.escapeIdentifier(name)}`;
  await withMaintenance(connectionString, client => client.query(drop + " with (force)").catch(async error => {
    if (error.code !== "42501") throw error;
    // An ordinary login may not force PostgreSQL's own housekeeping out. A plain drop asks it to leave.
    await closeConnections(client, [name]);
    await client.query(drop);
  }));
}

export function postgresTool(name) {
  const suffix = process.platform === "win32" ? ".exe" : "";
  const folder = process.env.SERRIAN_POSTGRES_BIN ??
    (process.platform === "win32" ? "C:/Program Files/PostgreSQL/18/bin" : "");
  const file = folder ? path.join(folder, name + suffix) : name;
  if (folder && !existsSync(file)) throw new Error(`${name} was not found in ${folder}. Set SERRIAN_POSTGRES_BIN.`);
  return file;
}

/** Connection settings for pg_dump and pg_restore. The password never appears in arguments. */
export function toolConnection(connectionString) {
  const url = new URL(connectionString);
  const env = { ...process.env, PGPASSWORD: decodeURIComponent(url.password) };
  delete env.DATABASE_URL;
  return {
    args: ["-h", url.hostname, "-p", url.port || "5432", "-U", decodeURIComponent(url.username), "-w"],
    database: databaseNameOf(connectionString),
    env,
  };
}

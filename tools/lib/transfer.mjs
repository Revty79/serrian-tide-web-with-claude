// Brings the original site's data into serrian_tide_claude.
//
// The original database is only ever read, by pg_dump. All work happens on a
// restored copy. The live application database changes in a single step at the
// end, and the previous state is kept for undo.
import { spawn } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { createReadStream, existsSync, mkdirSync, openSync, readSync, closeSync, statSync } from "node:fs";
import path from "node:path";
import pg from "pg";
import {
  APPLICATION_DATABASE, TEST_PREFIX, assertAllowed, createDatabase, databaseNameOf, dropTestDatabase,
  loadEnvironment, openReadOnly, openWritable, postgresTool, root, toolConnection, workName, withDatabase, withMaintenance,
} from "./database.mjs";
import { AREAS, SETTINGS, keepOnly, readShape } from "./choose.mjs";
import { TRACKS, applyTracks, inspectTracks } from "./migrations.mjs";
import {
  HEADLINE, NEVER_COPIED, columnList, packSql, unpackSql, describeReferences, describeTables, findOrphans,
  groupOf, keySql, readChecksums, steady, summarize, tableName,
} from "./records.mjs";

const quote = pg.escapeIdentifier;
const [SITE_TRACK] = TRACKS;
/** A test site keeps its backups and progress apart from the real one. */
const workFolder = path.resolve(root, process.env.SERRIAN_TRANSFER_ROOT || ".local");
export const importFolder = path.join(workFolder, "import");
/** The backup that was checked last: its report and everything people can choose from. */
export const checkFile = path.join(workFolder, "transfer/check.json");
export const backupFolder = path.join(root, ".local/backups");
/** New records created here start above this, so they never clash with ones still being created on the original site. */
export const FIRST_LOCAL_ID = 1_000_000;
/** The time as digits. Copies made within the same second need the milliseconds as well. */
export const stamp = (digits = 14) => new Date().toISOString().replace(/\D/g, "").slice(0, digits);

export class TransferRefused extends Error {}

function run(tool, args, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(postgresTool(tool), args, { env, windowsHide: true, stdio: ["ignore", "ignore", "pipe"] });
    let errors = "";
    child.stderr.on("data", chunk => { errors = (errors + chunk).slice(-4000); });
    child.once("error", reject);
    child.once("exit", code => code === 0 ? resolve() : reject(new Error(`${tool} failed: ${errors.trim() || "exit " + code}`)));
  });
}

export async function backupDatabase(connectionString, file, { snapshot } = {}) {
  mkdirSync(path.dirname(file), { recursive: true });
  const { args, database, env } = toolConnection(connectionString);
  await run("pg_dump", [...args, "-Fc", ...(snapshot ? [`--snapshot=${snapshot}`] : []), "-f", file, database], env);
  return { file, bytes: statSync(file).size, sha256: await hashFile(file) };
}

export async function restoreDatabase(file, connectionString) {
  assertAllowed(databaseNameOf(connectionString), { testOnly: true });
  const { args, database, env } = toolConnection(connectionString);
  await run("pg_restore", [...args, "--no-owner", "--no-privileges", "--exit-on-error", "-d", database, file], env);
}

export async function hashFile(file) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest("hex");
}

function assertBackupFile(file) {
  const resolved = path.resolve(file);
  if (!existsSync(resolved)) throw new TransferRefused(`The backup file was not found: ${resolved}`);
  const bytes = Buffer.alloc(5), handle = openSync(resolved, "r");
  try { readSync(handle, bytes, 0, 5, 0); } finally { closeSync(handle); }
  if (bytes.toString() !== "PGDMP") throw new TransferRefused("This is not a pg_dump custom-format backup. Create it with pg_dump -Fc.");
  return resolved;
}

const withClient = async (pool, work) => {
  const client = await pool.connect();
  try { return await work(await steady(client)); } finally { client.release(); }
};

/** Restore the source into a scratch copy, then bring that copy up to this release. */
export async function prepareSource({ file, live, scratch }, log = () => {}) {
  const base = loadEnvironment();
  let origin;
  if (live) {
    if (databaseNameOf(live) === APPLICATION_DATABASE) throw new TransferRefused("The source and destination are the same database.");
    const check = await openReadOnly(live);
    try {
      const { rows } = await check.query("select current_database() as name, to_regclass('public.skill') is not null as valid");
      if (!rows[0].valid) throw new TransferRefused(`"${rows[0].name}" does not look like a Serrian Tide database.`);
      origin = rows[0].name;
    } finally { await check.end(); }
    log(`Copying ${origin} (reading only)`);
    file = path.join(importFolder, `${origin}-${stamp()}.dump`);
    await backupDatabase(live, file);
  } else {
    file = assertBackupFile(file);
    origin = path.basename(file);
  }
  const name = scratch ? TEST_PREFIX + scratch : workName(base, "source"), url = withDatabase(base, name);
  log("Restoring the copy into a scratch database");
  await dropTestDatabase(base, name);
  await createDatabase(base, name);
  await restoreDatabase(file, url);

  const pool = await openWritable(url, { testOnly: true });
  try {
    if (!(await pool.query("select to_regclass('public.skill') is not null as valid")).rows[0].valid) {
      throw new TransferRefused("This backup does not contain a Serrian Tide database.");
    }
    const [site] = await inspectTracks(pool);
    if (site.problems.length) {
      throw new TransferRefused(`The source has a migration history this release does not recognize:\n  ${site.problems.join("\n  ")}\n` +
        "If the original site was updated recently, run npm run upstream first to bring in its new code.");
    }
    log(`Source has ${site.applied} of ${site.total} migrations`);
    const before = await withClient(pool, async client => {
      const tables = new Map();
      for (const table of await describeTables(client)) tables.set(table.name, { table, checksums: await readChecksums(client, table) });
      return tables;
    });
    let upgrade = { applied: [], changedTables: [] };
    if (site.pending.length) {
      log(`Applying ${site.pending.length} newer migrations to the copy`);
      const { drizzle } = await import("drizzle-orm/node-postgres");
      const { migrate } = await import("drizzle-orm/node-postgres/migrator");
      await migrate(drizzle(pool), { migrationsFolder: SITE_TRACK.folder, migrationsTable: SITE_TRACK.table });
      // The original columns of every original record must read exactly as before.
      const changedTables = await withClient(pool, async client => {
        const now = new Map((await describeTables(client)).map(table => [table.name, table])), changed = [];
        for (const [tableNameBefore, { table, checksums }] of before) {
          const current = now.get(tableNameBefore);
          if (!current) { changed.push({ table: tableNameBefore, lost: checksums.size, altered: 0 }); continue; }
          const kept = table.columns.filter(column => current.columns.includes(column));
          const after = await readChecksums(client, { ...current, key: table.key, columns: table.key.length ? current.columns : kept }, kept);
          let lost = 0, altered = 0;
          for (const [key, checksum] of checksums) {
            if (!after.has(key)) lost++;
            else if (kept.length !== table.columns.length || after.get(key) !== checksum) altered++;
          }
          if (lost || altered) changed.push({ table: tableNameBefore, lost, altered });
        }
        return changed;
      });
      upgrade = { applied: site.pending, changedTables };
    }
    const summary = await describeDatabase(pool), sha256 = await hashFile(file);
    // Lets a later step recognize this copy and use it again.
    await pool.query(`comment on database ${quote(name)} is ${pg.escapeLiteral(sha256)}`);
    return { origin, file, sha256, name, url, migrations: site.applied, upgrade, ...summary };
  } finally { await pool.end(); }
}

/** The scratch copy from an earlier check, if it still holds this same backup. */
export async function preparedCopy(file) {
  const base = loadEnvironment(), name = workName(base, "source"), sha256 = await hashFile(assertBackupFile(file));
  const found = await withMaintenance(base, async client => (await client.query("select shobj_description(oid, 'pg_database') as note from pg_database where datname=$1", [name])).rows[0]);
  return found?.note === sha256 ? { name, url: withDatabase(base, name) } : null;
}

/** Counts, broken references and whether each password meets every condition sign-in checks. */
export async function describeDatabase(pool) {
  return withClient(pool, async client => {
    const counts = {}, groups = {};
    for (const table of await describeTables(client)) {
      const { rows } = await client.query(`select count(*)::int as count from ${tableName(table)}`);
      counts[table.name] = rows[0].count;
      if (!NEVER_COPIED.has(table.name)) groups[groupOf(table.name)] = (groups[groupOf(table.name)] ?? 0) + rows[0].count;
    }
    const orphans = await findOrphans(client, await describeReferences(client));
    const { rows: [credentials] } = await client.query(`select count(*)::int as total,
      count(*) filter (where password ~ '^[0-9a-f]{32}:[0-9a-f]{128}$' and issuer='local:credential' and account_id=user_id)::int as compatible from public.account where provider_id='credential'`);
    const { rows: [people] } = await client.query(`select count(*)::int as total,
      count(*) filter (where not exists (select 1 from public.account a where a.user_id=u.id and a.password is not null))::int as "withoutPassword",
      count(*) filter (where not exists (select 1 from public.user_role r where r.user_id=u.id))::int as "withoutRole" from public."user" u`);
    return { counts, groups, orphans, credentials, people, headline: Object.fromEntries(Object.entries(HEADLINE).map(([table, label]) => [label, counts[table] ?? 0])) };
  });
}

/** Every record on the source side must be identical in the destination. */
export async function compareDatabases(sourcePool, targetPool) {
  return withClient(sourcePool, source => withClient(targetPool, async target => {
    const targets = new Map((await describeTables(target)).map(table => [table.name, table]));
    const differences = [];
    let tables = 0, records = 0;
    for (const table of await describeTables(source)) {
      if (NEVER_COPIED.has(table.name)) continue;
      const other = targets.get(table.name);
      if (!other) { differences.push({ table: table.name, reason: "missing table" }); continue; }
      const [a, b] = [await readChecksums(source, table), await readChecksums(target, { ...other, key: table.key }, table.columns)];
      tables++; records += a.size;
      if (summarize(a) === summarize(b)) continue;
      const missing = [...a.keys()].filter(key => !b.has(key)), extra = [...b.keys()].filter(key => !a.has(key));
      const altered = [...a].filter(([key, sum]) => b.has(key) && b.get(key) !== sum).map(([key]) => key);
      differences.push({ table: table.name, missing: missing.length, extra: extra.length, altered: altered.length, examples: [...missing, ...altered].slice(0, 3) });
    }
    return { tables, records, differences };
  }));
}

/** New records made on this site must never reuse a number the original site may still hand out. */
export async function reserveLocalIds(client) {
  const { rows } = await client.query("select schemaname, sequencename, coalesce(last_value,0)::bigint as last from pg_sequences where schemaname='public'");
  let raised = 0;
  for (const row of rows) {
    if (Number(row.last) >= FIRST_LOCAL_ID) continue;
    await client.query("select setval(format('%I.%I',$1::text,$2::text)::regclass, $3, true)", [row.schemaname, row.sequencename, FIRST_LOCAL_ID]);
    raised++;
  }
  return raised;
}

async function rememberSource(client, sourceChecksums) {
  await client.query("delete from platform.transfer_record");
  for (const [table, checksums] of sourceChecksums) await rememberRecords(client, table, [...checksums]);
}
async function rememberRecords(client, table, entries) {
  for (let i = 0; i < entries.length; i += 5000) {
    const part = entries.slice(i, i + 5000);
    await client.query(`insert into platform.transfer_record (table_name, record_key, checksum)
      select $1, k, c from unnest($2::text[], $3::text[]) as x(k, c)
      on conflict (table_name, record_key) do update set checksum = excluded.checksum`, [table, part.map(e => e[0]), part.map(e => e[1])]);
  }
}

async function recordRun(client, run) {
  await client.query(`insert into platform.transfer_run (id, mode, source, status, actor_id, started_at, finished_at, recovery, report)
    values ($1,$2,$3,$4,$5,$6,now(),$7,$8)`, [run.id, run.mode, run.source, run.status, run.actor ?? null, run.started, run.recovery ?? null, JSON.stringify(run.report)]);
  for (const [position, c] of (run.conflicts ?? []).slice(0, 5000).entries()) {
    await client.query("insert into platform.transfer_conflict (run_id, position, table_name, record_key, kind, detail) values ($1,$2,$3,$4,$5,$6)",
      [run.id, position, c.table, c.key, c.kind, c.detail ?? ""]);
  }
}

/** Only one transfer at a time, across the website and the command line. */
export async function exclusively(base, work) {
  return withMaintenance(base, async client => {
    const { rows } = await client.query("select pg_try_advisory_lock(hashtext('serrian-tide-transfer')) as ok");
    if (!rows[0].ok) throw new TransferRefused("Another transfer is already running.");
    try { return await work(client); } finally { await client.query("select pg_advisory_unlock(hashtext('serrian-tide-transfer'))"); }
  });
}

/** Swap a finished database into place. Both renames happen together or not at all. */
export async function swapIntoPlace(client, live, incoming, previous) {
  assertAllowed(live);
  assertAllowed(incoming, { testOnly: true });
  assertAllowed(previous, { testOnly: true });
  const names = [live, incoming];
  // Block new connections during the swap, then move the old one aside.
  for (const name of names) await client.query(`alter database ${quote(name)} with allow_connections false`);
  try {
    await client.query("select pg_terminate_backend(pid) from pg_stat_activity where datname = any($1) and pid <> pg_backend_pid()", [names]);
    await client.query("begin");
    await client.query(`alter database ${quote(live)} rename to ${quote(previous)}`);
    await client.query(`alter database ${quote(incoming)} rename to ${quote(live)}`);
    await client.query("commit");
  } catch (error) {
    await client.query("rollback").catch(() => {});
    throw error;
  } finally {
    for (const name of [live, incoming, previous]) {
      await client.query(`alter database ${quote(name)} with allow_connections true`).catch(() => {});
    }
  }
}

/** Accounts registered on this site that the source does not have. */
export async function localAccounts(sourcePool, targetPool) {
  const ids = new Set((await sourcePool.query('select id from public."user"')).rows.map(row => row.id));
  return (await targetPool.query('select id, username, email from public."user" order by created_at')).rows.filter(row => !ids.has(row.id));
}

/** First full copy: this site's game data becomes an exact copy of the source. */
export async function replaceAll(source, { actor, owner, leaveBehind = false, log = () => {} } = {}) {
  const base = loadEnvironment(), started = new Date(), id = randomUUID();
  if (source.orphans.length) throw new TransferRefused("The source has records that point to missing records. Review the rehearsal report first.");
  return exclusively(base, async maintenance => {
    const sourcePool = await openWritable(source.url, { testOnly: true }), targetPool = await openWritable(base);
    let result, previous;
    try {
      const local = await localAccounts(sourcePool, targetPool);
      if (local.length && !leaveBehind) {
        throw new TransferRefused(`These accounts exist only on this site: ${local.map(a => a.username ?? a.email).join(", ")}. ` +
          "A full copy leaves them in the recovery copy. Confirm that, or use Update instead.");
      }
      const originals = await withClient(sourcePool, async client => {
        const all = new Map();
        for (const table of await describeTables(client)) if (!NEVER_COPIED.has(table.name)) all.set(table.name, await readChecksums(client, table));
        return all;
      });
      log("Adding accounts, store and community tables");
      await applyTracks(sourcePool);
      log("Carrying over this site's settings and store records");
      const carried = await carryPlatform(targetPool, sourcePool);
      await withClient(sourcePool, async client => {
        await client.query("begin");
        await client.query("delete from public.session; delete from public.verification");
        await reserveLocalIds(client);
        await rememberSource(client, originals);
        if (owner) await chooseOwner(client, owner);
        await client.query("commit");
      });
      log("Checking every record");
      const verified = await withClient(sourcePool, async client => {
        let records = 0; const differences = [];
        for (const table of await describeTables(client)) {
          if (NEVER_COPIED.has(table.name)) continue;
          const now = await readChecksums(client, table), then = originals.get(table.name);
          records += now.size;
          if (summarize(now) !== summarize(then)) differences.push(table.name);
        }
        return { records, differences, orphans: await findOrphans(client, await describeReferences(client)) };
      });
      if (verified.differences.length || verified.orphans.length) {
        throw new Error("The copy did not match the source. The website was not changed. Tables: " + verified.differences.join(", "));
      }
      previous = workName(base, "previous", stamp(17));
      result = { records: verified.records, headline: source.headline, groups: source.groups, carried, leftBehind: local.map(a => a.username ?? a.email), upgrade: source.upgrade, sha256: source.sha256 };
      await withClient(sourcePool, client => recordRun(client, { id, mode: "replace", source: source.origin, status: "completed", actor, started, recovery: previous, report: result }));
    } finally { await sourcePool.end(); await targetPool.end(); }
    log("Switching the website to the new copy");
    await swapIntoPlace(maintenance, databaseNameOf(base), source.name, previous);
    return { id, recovery: previous, ...result };
  });
}

/** The Owner's own account may be one that only existed here. They pick the copied account that takes its place. */
async function chooseOwner(client, username) {
  const { rows: [found] } = await client.query(`select u.id, exists(select 1 from public.user_role r where r.user_id=u.id and r.role='admin') as admin
    from public."user" u where u.username=lower($1)`, [username]);
  if (!found) throw new TransferRefused(`The original site has no account named ${username}.`);
  if (!found.admin) throw new TransferRefused(`${username} is not an administrator on the original site. Choose an administrator account as Website Owner.`);
  await client.query("insert into platform.website_owner (singleton, user_id) values (true, $1) on conflict (singleton) do update set user_id=excluded.user_id, assigned_at=now()", [found.id]);
}

/** Copy platform records whose accounts and references also exist in the new copy. */
async function carryPlatform(fromPool, toPool, samePerson = new Map()) {
  return withClient(fromPool, from => withClient(toPool, async to => {
    if (!(await from.query("select to_regclass('platform.setting') is not null as ok")).rows[0].ok) return { copied: 0, skipped: 0 };
    const tables = (await describeTables(from, "platform")).filter(t => !t.name.startsWith("transfer_"));
    const references = (await describeReferences(from, "platform"));
    await to.query("begin");
    const restore = await deferConstraints(to, "platform", references);
    let copied = 0, skipped = 0;
    for (const table of tables) {
      const seeded = (await to.query(`select count(*)::int as c from ${tableName(table)}`)).rows[0].c;
      if (seeded) await to.query(`delete from ${tableName(table)}`);
    }
    for (const table of tables) {
      const { rows } = await from.query({ text: `select ${packSql(table)} from ${tableName(table)} t`, rowMode: "array" });
      renamePeople(rows, table, references, samePerson);
      for (let i = 0; i < rows.length; i += 200) copied += await insertRows(to, table, rows.slice(i, i + 200).map(r => r[0]));
    }
    for (let removed = 1; removed;) {
      removed = 0;
      for (const ref of references) removed += await dropDangling(to, "platform", ref);
      skipped += removed;
    }
    await restore();
    for (const { sequencename } of (await to.query("select sequencename from pg_sequences where schemaname='platform'")).rows) {
      const { rows: [state] } = await from.query("select last_value from pg_sequences where schemaname='platform' and sequencename=$1", [sequencename]);
      if (state?.last_value) await to.query("select setval(format('platform.%I',$1::text)::regclass,$2,true)", [sequencename, state.last_value]);
    }
    await to.query("commit");
    return { copied: copied - skipped, skipped };
  }));
}

async function dropDangling(client, schema, ref) {
  const child = `${quote(schema)}.${quote(ref.child)}`, parent = `${quote(ref.parentSchema)}.${quote(ref.parent)}`;
  const match = ref.childColumns.map((name, i) => `p.${quote(ref.parentColumns[i])} = c.${quote(name)}`).join(" and ");
  return (await client.query(`delete from ${child} c where ${ref.childColumns.map(n => `c.${quote(n)} is not null`).join(" and ")} and not exists (select 1 from ${parent} p where ${match})`)).rowCount;
}

/**
 * Let related records arrive in any order inside this transaction. The returned
 * function checks every relationship and puts the original rules back.
 */
async function deferConstraints(client, schema, references) {
  const strict = references.filter(ref => !ref.deferrable), tables = [...new Set(references.map(ref => ref.child))];
  const all = (await describeTables(client, schema)).map(table => table.name);
  for (const table of all) await client.query(`alter table ${quote(schema)}.${quote(table)} disable trigger user`);
  for (const table of tables) {
    const changes = strict.filter(ref => ref.child === table).map(ref => `alter constraint ${quote(ref.name)} deferrable initially deferred`);
    if (changes.length) await client.query(`alter table ${quote(schema)}.${quote(table)} ${changes.join(", ")}`);
  }
  await client.query("set constraints all deferred");
  return async () => {
    await client.query("set constraints all immediate");
    for (const table of tables) {
      const changes = strict.filter(ref => ref.child === table).map(ref => `alter constraint ${quote(ref.name)} not deferrable`);
      if (changes.length) await client.query(`alter table ${quote(schema)}.${quote(table)} ${changes.join(", ")}`);
    }
    for (const table of all) await client.query(`alter table ${quote(schema)}.${quote(table)} enable trigger user`);
  };
}

/**
 * For a scratch copy only: take every link between tables off, so records can be removed in any order. The
 * returned function puts each one back exactly as it was, and PostgreSQL checks every record against it.
 */
async function liftLinks(client, schema) {
  const { rows: links } = await client.query(`select conname as name, conrelid::regclass::text as "table", pg_get_constraintdef(oid) as rule from pg_constraint
    where contype='f' and connamespace=$1::regnamespace order by conrelid::regclass::text, conname`, [schema]);
  const tables = (await describeTables(client, schema)).map(tableName);
  for (const table of tables) await client.query(`alter table ${table} disable trigger user`);
  for (const link of links) await client.query(`alter table ${link.table} drop constraint ${quote(link.name)}`);
  return async () => {
    for (const link of links) await client.query(`alter table ${link.table} add constraint ${quote(link.name)} ${link.rule}`);
    for (const table of tables) await client.query(`alter table ${table} enable trigger user`);
  };
}

async function insertRows(client, table, rows) {
  if (!rows.length) return 0;
  const { rowCount } = await client.query(`insert into ${tableName(table)} (${columnList(table.columns)}) overriding system value
    select ${unpackSql(table)} from json_array_elements($1::json) r on conflict do nothing`, [JSON.stringify(rows)]);
  return rowCount;
}

/** Stream only the wanted records, in pieces, without holding a table in memory. */
async function* recordsByKey(client, table, keys, size = 100) {
  await client.query("create temp table if not exists wanted (key text primary key) on commit drop");
  await client.query("truncate wanted");
  for (let i = 0; i < keys.length; i += 10000) await client.query("insert into wanted select unnest($1::text[])", [keys.slice(i, i + 10000)]);
  await client.query(`declare wanted_rows no scroll cursor for select w.key, ${packSql(table)} as row from ${tableName(table)} t join wanted w on w.key = ${keySql(table)}`);
  try {
    for (;;) {
      const { rows } = await client.query(`fetch ${size} from wanted_rows`);
      if (!rows.length) return;
      yield rows;
    }
  } finally { await client.query("close wanted_rows"); }
}

/**
 * Decide, for each record, who changed it since the last transfer.
 * Records edited here are never overwritten.
 */
export async function planUpdate(sourcePool, targetPool, { ignore = new Map() } = {}) {
  return withClient(sourcePool, source => withClient(targetPool, async target => {
    const remembered = new Map();
    for (const row of (await target.query("select table_name, record_key, checksum from platform.transfer_record")).rows) {
      if (!remembered.has(row.table_name)) remembered.set(row.table_name, new Map());
      remembered.get(row.table_name).set(row.record_key, row.checksum);
    }
    const targets = new Map((await describeTables(target)).map(table => [table.name, table]));
    const plan = [], conflicts = [];
    for (const table of await describeTables(source)) {
      if (NEVER_COPIED.has(table.name)) continue;
      const other = targets.get(table.name);
      if (!other) throw new TransferRefused(`This site has no ${table.name} table. Run npm run db:migrate first.`);
      const theirs = await readChecksums(source, table), ours = await readChecksums(target, other, table.columns), base = remembered.get(table.name) ?? new Map();
      const entry = { table, add: [], change: [], adopt: [], same: 0, keptOurs: 0, removedThere: 0, removedHere: 0, checksums: theirs };
      for (const [key, checksum] of theirs) {
        if (ignore.get(table.name)?.has(key)) continue;
        const mine = ours.get(key), last = base.get(key) === NOT_CHOSEN ? undefined : base.get(key);
        if (mine === undefined) {
          if (last === undefined) entry.add.push(key);
          else if (last === checksum) entry.removedHere++;
          else { entry.removedHere++; conflicts.push({ table: table.name, key, kind: "removed-here", detail: "Changed on the original site after it was removed here. It stays removed." }); }
        } else if (mine === checksum) { entry.same++; if (last !== checksum) entry.adopt.push(key); }
        else if (last === mine) entry.change.push(key);
        else if (last === checksum) entry.keptOurs++;
        else conflicts.push({ table: table.name, key, kind: last === undefined ? "different-record" : "both-changed",
          detail: last === undefined ? "Both sites have this record number with different contents. This site's record was kept." : "Edited on both sites. This site's version was kept." });
      }
      for (const [key, last] of base) if (last !== NOT_CHOSEN && !theirs.has(key) && ours.has(key)) entry.removedThere++;
      plan.push(entry);
    }
    return { plan, conflicts };
  }));
}

export function describePlan({ plan, conflicts }) {
  const groups = {};
  const total = { add: 0, change: 0, same: 0, keptOurs: 0, removedThere: 0, removedHere: 0, conflicts: conflicts.length };
  for (const entry of plan) {
    const group = groups[groupOf(entry.table.name)] ??= { add: 0, change: 0, same: 0, keptOurs: 0, removedThere: 0, removedHere: 0, conflicts: 0 };
    for (const [name, value] of Object.entries({ add: entry.add.length, change: entry.change.length, same: entry.same, keptOurs: entry.keptOurs, removedThere: entry.removedThere, removedHere: entry.removedHere })) {
      group[name] += value; total[name] += value;
    }
  }
  for (const conflict of conflicts) groups[groupOf(conflict.table)].conflicts++;
  return { groups, total };
}

/** Bring over what is new or changed on the original site since the last transfer. */
export async function updateFrom(source, { actor, picks, log = () => {} } = {}) {
  const base = loadEnvironment(), started = new Date(), id = randomUUID();
  return exclusively(base, async () => {
    const sourcePool = await openWritable(source.url, { testOnly: true }), targetPool = await openWritable(base);
    try {
      const narrowed = await narrowSource(sourcePool, targetPool, { picks, actor, log });
      log("Comparing both sites");
      const planned = await planUpdate(sourcePool, targetPool, narrowed), { plan, conflicts } = planned;
      const summary = describePlan(planned);
      log("Saving a backup of this site");
      const backup = await backupDatabase(base, path.join(backupFolder, `before-update-${stamp(17)}.dump`));
      const result = await withClient(sourcePool, from => withClient(targetPool, async to => {
        await from.query("begin");
        await to.query("begin");
        try {
          const references = await describeReferences(to), restore = await deferConstraints(to, "public", references);
          let added = 0, changed = 0; const inserted = new Map();
          for (const entry of plan) {
            if (entry.add.length) {
              const arrived = new Set();
              for await (const rows of recordsByKey(from, entry.table, entry.add)) {
                const { rows: done } = await to.query({ rowMode: "array", text: `insert into ${tableName(entry.table)} as t (${columnList(entry.table.columns)}) overriding system value
                  select ${unpackSql(entry.table)} from json_array_elements($1::json) r
                  on conflict do nothing returning ${keySql(entry.table)}`, values: [JSON.stringify(rows.map(r => r.row))] });
                for (const [key] of done) arrived.add(key);
              }
              for (const key of entry.add) if (!arrived.has(key)) conflicts.push({ table: entry.table.name, key, kind: "duplicate", detail: "A different record here already uses the same unique value, such as a username. It was not copied." });
              if (arrived.size) inserted.set(entry.table.name, { entry, keys: arrived });
              added += arrived.size;
            }
            if (entry.change.length) {
              const settable = entry.table.columns.filter(column => !entry.table.key.includes(column));
              for await (const rows of recordsByKey(from, entry.table, entry.change)) for (const { key, row } of rows) {
                await to.query("savepoint one_record");
                try {
                  await to.query(`update ${tableName(entry.table)} t set (${columnList(settable)}) = (select ${unpackSql(entry.table, settable)} from (select $1::json as r) sent)
                    where ${keySql(entry.table)} = $2`, [JSON.stringify(row), key]);
                  await to.query("release savepoint one_record");
                  changed++;
                } catch (error) {
                  if (error.code !== "23505") throw error;
                  await to.query("rollback to savepoint one_record");
                  entry.change = entry.change.filter(k => k !== key);
                  conflicts.push({ table: entry.table.name, key, kind: "duplicate", detail: "The updated value is already used by another record here." });
                }
              }
            }
          }
          // A new record is useless without the one it belongs to. Leave it out and say so.
          for (let removed = 1; removed;) {
            removed = 0;
            for (const ref of references) {
              const mine = inserted.get(ref.child);
              if (!mine?.keys.size) continue;
              const { table } = mine.entry, match = ref.childColumns.map((name, i) => `p.${quote(ref.parentColumns[i])} = t.${quote(name)}`).join(" and ");
              const { rows } = await to.query({ rowMode: "array", text: `delete from ${tableName(table)} t where ${keySql(table)} = any($1)
                and ${ref.childColumns.map(n => `t.${quote(n)} is not null`).join(" and ")}
                and not exists (select 1 from ${quote(ref.parentSchema)}.${quote(ref.parent)} p where ${match}) returning ${keySql(table)}`, values: [[...mine.keys]] });
              for (const [key] of rows) { mine.keys.delete(key); conflicts.push({ table: ref.child, key, kind: "missing-parent", detail: `Belongs to a ${ref.parent} record that was not copied.` }); }
              removed += rows.length; added -= rows.length;
            }
          }
          log("Checking every relationship");
          await restore();
          const orphans = await findOrphans(to, references);
          if (orphans.length) throw new Error(`Relationships are incomplete in: ${orphans.map(o => o.table).join(", ")}`);
          await reserveLocalIds(to);
          for (const entry of plan) {
            const arrived = inserted.get(entry.table.name)?.keys ?? new Set();
            await rememberRecords(to, entry.table.name, [...arrived, ...entry.change, ...entry.adopt].map(key => [key, entry.checksums.get(key)]));
          }
          if (narrowed.left) await rememberLeftOut(to, narrowed.left);
          // Confirm the copied records read back exactly as they were sent.
          let confirmed = 0;
          for (const entry of plan) {
            const keys = [...(inserted.get(entry.table.name)?.keys ?? []), ...entry.change];
            if (!keys.length) continue;
            const now = await readChecksums(to, entry.table);
            for (const key of keys) if (now.get(key) !== entry.checksums.get(key)) throw new Error(`${entry.table.name} ${key} did not copy exactly.`);
            confirmed += keys.length;
          }
          const report = { ...summary, ...(picks && { chosen: true }), added, changed, confirmed, conflicts: conflicts.length, headline: source.headline, upgrade: source.upgrade, sha256: source.sha256, backupSha256: backup.sha256 };
          await recordRun(to, { id, mode: "update", source: source.origin, status: "completed", actor, started, recovery: backup.file, report, conflicts });
          await to.query("commit");
          await from.query("rollback");
          return report;
        } catch (error) {
          await to.query("rollback");
          await from.query("rollback").catch(() => {});
          throw error;
        }
      }));
      return { id, recovery: backup.file, ...result };
    } finally { await sourcePool.end(); await targetPool.end(); }
  });
}

/* ---------- Choosing what to bring ---------- */

/** Remembered in place of a checksum, so an update doesn't bring a record someone left out. */
const NOT_CHOSEN = "not-chosen";
const PERSON_TABLES = ["user", "account", "user_role", "user_catalog_preferences", "user_password_recovery_code"];
const idKey = id => JSON.stringify([id]);

async function rememberLeftOut(client, left) {
  for (const [table, keys] of Object.entries(left)) if (keys.length) await client.query(`insert into platform.transfer_record (table_name, record_key, checksum)
    select $1, k, $3 from unnest($2::text[]) k on conflict do nothing`, [table, keys, NOT_CHOSEN]);
}

/** Give rows another account number wherever they name a person. */
function renamePeople(rows, table, references, samePerson) {
  if (!samePerson.size) return;
  const places = references.filter(ref => ref.child === table.name && ref.parentSchema === "public" && ref.parent === "user").map(ref => table.columns.indexOf(ref.childColumns[0]));
  for (const [row] of rows) for (const place of places) row[place] = samePerson.get(row[place]) ?? row[place];
}

/** The same username or email on both sites means the same person. */
async function matchPeople(sourcePool, targetPool) {
  const read = async pool => (await pool.query('select id, lower(username) as username, lower(email) as email from public."user"')).rows;
  const theirs = await read(sourcePool), same = new Map(), local = [];
  for (const person of await read(targetPool)) {
    const found = theirs.filter(other => other.id === person.id || (person.username && other.username === person.username) || other.email === person.email);
    if (found.length > 1) throw new TransferRefused(`The account ${person.username} matches two accounts on the original site: one by username, one by email. Change its email here first.`);
    if (found.length) same.set(person.id, found[0].id); else local.push(person.id);
  }
  return { same, local };
}
async function heirOf(targetPool, actor) {
  const { rows: [owner] } = await targetPool.query("select user_id from platform.website_owner");
  const heir = owner?.user_id ?? actor;
  if (!heir) throw new TransferRefused("Choose the Website Owner first: npm run owner -- <username>.");
  return heir;
}

/** Copy accounts that only exist here into the scratch copy, so records can belong to them. */
async function bringLocalPeople(from, to, ids, map = new Map()) {
  const arrived = new Map(), references = await describeReferences(from), tables = await describeTables(from);
  for (const name of PERSON_TABLES) {
    const table = tables.find(item => item.name === name), column = name === "user" ? "id" : "user_id";
    const { rows } = await from.query({ rowMode: "array", text: `select ${packSql(table)}, ${keySql(table)} from ${tableName(table)} t where t.${quote(column)} = any($1)`, values: [ids] });
    renamePeople(rows, table, references, map);
    await insertRows(to, table, rows.map(row => row[0]));
    arrived.set(name, new Set(rows.map(row => row[1])));
  }
  return arrived;
}

/** What people made here that a fresh start from their choices would leave in the recovery copy. */
export async function madeHere(targetPool) {
  const { rows: [made] } = await targetPool.query(`select (select count(*)::int from public.campaign) as "Campaigns", (select count(*)::int from public.world) as "Worlds",
    (select count(*)::int from public.campaign_character) as "Characters", ((select count(*) from public.skill where created_by_user_id is not null) + (select count(*) from public.races where created_by_user_id is not null)
      + (select count(*) from public.creatures where created_by_user_id is not null) + (select count(*) from public.items where created_by_user_id is not null) + (select count(*) from public.derived_ability where created_by_user_id is not null))::int as "library records"`);
  return Object.fromEntries(Object.entries(made).filter(([, count]) => count));
}
export const hasTransferred = async pool => (await pool.query("select exists(select 1 from platform.transfer_run where status='completed') as done")).rows[0].done;

/**
 * For an update: leave only the chosen records in the scratch copy. Without choices, leave out what someone
 * left out earlier. Returns nothing when every record takes part.
 */
export async function narrowSource(sourcePool, targetPool, { picks, actor, log = () => {} } = {}) {
  const { rows: skipped } = await targetPool.query("select table_name, record_key from platform.transfer_record where checksum=$1", [NOT_CHOSEN]);
  if (!picks && !skipped.length) return {};
  log("Finding what your choices need");
  const heir = await heirOf(targetPool, actor), wanted = {};
  if (picks) Object.assign(wanted, picks);
  else {
    const out = new Set(skipped.map(row => row.table_name + row.record_key));
    for (const { id } of AREAS) wanted[id] = (await sourcePool.query(`select jsonb_build_array(id::text)::text as key from public.${quote(id)}`)).rows.map(row => row.key).filter(key => !out.has(id + key));
  }
  return withClient(sourcePool, client => withClient(targetPool, async target => {
    await client.query("begin");
    let ignore = new Map();
    if (!(await client.query('select 1 from public."user" where id=$1', [heir])).rowCount) ignore = await bringLocalPeople(target, client, [heir]);
    if (wanted.user !== true) wanted.user = [...(wanted.user ?? []), idKey(heir)];
    const { left } = await keepOnly(client, wanted, heir, liftLinks);
    // The website's own settings aren't part of anyone's choice.
    for (const name of SETTINGS) await client.query(`delete from public.${quote(name)}`);
    await client.query("commit");
    return { ignore, left: picks ? left : undefined };
  }));
}

/** What an update would do, worked out on a spare copy so the checked one stays whole for choosing from. */
export async function planCopy(source, targetPool, { actor } = {}) {
  const base = loadEnvironment(), name = workName(base, "spare");
  const { rows: [{ skipped }] } = await targetPool.query("select exists(select 1 from platform.transfer_record where checksum=$1) as skipped", [NOT_CHOSEN]);
  if (!skipped) { const pool = await openWritable(source.url, { testOnly: true }); try { return await planUpdate(pool, targetPool); } finally { await pool.end(); } }
  await dropTestDatabase(base, name);
  await withMaintenance(base, client => client.query(`create database ${quote(name)} template ${quote(source.name)}`));
  const pool = await openWritable(withDatabase(base, name), { testOnly: true });
  try { return await planUpdate(pool, targetPool, await narrowSource(pool, targetPool, { actor })); }
  finally { await pool.end(); await dropTestDatabase(base, name); }
}

/**
 * The first time: this site becomes the chosen records and everything they need, in their original numbering.
 * Accounts, settings and Shop records from here stay. What was here before moves to a recovery copy.
 */
async function startFromChoices(source, picks, { actor, leaveBehind = false, log }) {
  const base = loadEnvironment(), started = new Date(), id = randomUUID();
  return exclusively(base, async maintenance => {
    const sourcePool = await openWritable(source.url, { testOnly: true }), targetPool = await openWritable(base);
    let result, previous;
    try {
      const made = await madeHere(targetPool);
      if (Object.keys(made).length && !leaveBehind) throw new TransferRefused(`This site already has ${Object.entries(made).map(([name, count]) => `${count} ${name}`).join(", ")}. Starting from the original's records leaves them in the recovery copy. Confirm that first.`);
      const { same, local } = await matchPeople(sourcePool, targetPool), heirHere = await heirOf(targetPool, actor), heir = same.get(heirHere) ?? heirHere;
      const people = [...new Set([...same.values(), ...local])];
      const wanted = { ...picks, user: picks.user === true ? true : [...(picks.user ?? []), ...people.map(idKey)] };

      log("Finding what your choices need");
      const { report, originals } = await withClient(sourcePool, client => withClient(targetPool, async target => {
        const shape = await readShape(client);
        // A library record may change hands. Everything else about it must read exactly as before.
        const steadyColumns = table => ["library", "always"].includes(shape.side.get(table.name))
          ? table.columns.filter(column => !shape.references.some(ref => ref.child === table.name && ref.parent === "user" && ref.childColumns.includes(column))) : table.columns;
        const before = new Map();
        for (const table of shape.tables) before.set(table.name, await readChecksums(client, table, steadyColumns(table)));
        await client.query("begin");
        const arrived = await bringLocalPeople(target, client, local);
        const { kept, left, removed, reassigned } = await keepOnly(client, wanted, heir, liftLinks);
        for (const name of SETTINGS) {
          const table = shape.tables.find(item => item.name === name);
          if (!table) continue;
          await client.query(`delete from ${tableName(table)}`);
          const { rows } = await target.query({ rowMode: "array", text: `select ${packSql(table)} from ${tableName(table)} t` });
          renamePeople(rows, table, shape.references, same);
          await insertRows(client, table, rows.map(row => row[0]));
        }
        await client.query("commit");
        log("Checking every record you chose");
        const all = new Map(); let records = 0;
        for (const table of shape.tables) {
          if (SETTINGS.has(table.name)) continue;
          const now = await readChecksums(client, table, steadyColumns(table)), then = before.get(table.name), mine = arrived.get(table.name) ?? new Set();
          for (const key of kept.get(table.name)) if (!mine.has(key) && now.get(key) !== then.get(key)) throw new Error(`${table.name} ${key} did not copy exactly. The website was not changed.`);
          if (now.size !== kept.get(table.name).size) throw new Error(`${table.name} has records nobody chose. The website was not changed.`);
          const exact = await readChecksums(client, table);
          for (const key of mine) exact.delete(key);
          all.set(table.name, exact); records += exact.size;
        }
        const headline = Object.fromEntries(AREAS.map(area => [area.label, [...kept.get(area.id)].filter(key => !arrived.get(area.id)?.has(key)).length]).filter(([, count]) => count));
        return { originals: all, report: { chosen: true, records, removed, reassigned, headline, left } };
      }));

      log("Adding this site's accounts, settings and Shop");
      await applyTracks(sourcePool);
      const carried = await carryPlatform(targetPool, sourcePool, same);
      await withClient(sourcePool, client => withClient(targetPool, async target => {
        await client.query("begin");
        await client.query("delete from public.session; delete from public.verification");
        await reserveLocalIds(client);
        await rememberSource(client, originals);
        await rememberLeftOut(client, report.left);
        // One person, two accounts: keep the original's records and this site's password, access and open sign-ins.
        for (const [here, there] of same) {
          const { rows: [{ password } = {}] } = await target.query("select password from public.account where user_id=$1 and provider_id='credential'", [here]);
          if (password) await client.query("update public.account set password=$2 where user_id=$1 and provider_id='credential'", [there, password]);
          await client.query("insert into public.user_role (user_id, role) select $1, unnest($2::text[])::public.serrian_role on conflict do nothing", [there, (await target.query("select role::text from public.user_role where user_id=$1", [here])).rows.map(row => row.role)]);
        }
        const sessions = (await describeTables(target)).find(table => table.name === "session");
        const { rows } = await target.query({ rowMode: "array", text: `select ${packSql(sessions)} from ${tableName(sessions)} t where expires_at > now()` });
        renamePeople(rows, sessions, await describeReferences(target), same);
        await insertRows(client, sessions, rows.map(row => row[0]));
        await client.query("commit");
      }));
      await withClient(sourcePool, async client => {
        const orphans = await findOrphans(client, await describeReferences(client)), tables = await describeTables(client);
        if (orphans.length) throw new Error(`Relationships are incomplete in: ${orphans.map(entry => entry.table).join(", ")}. The website was not changed.`);
        for (const [name, then] of originals) {
          if (name === "account") continue; // Passwords from this site were just put in.
          const now = await readChecksums(client, tables.find(table => table.name === name));
          for (const [key, checksum] of then) if (now.get(key) !== checksum) throw new Error(`${name} ${key} changed while finishing. The website was not changed.`);
        }
      });
      previous = workName(base, "previous", stamp(17));
      const { left, ...told } = report;
      result = { ...told, leftOut: Object.fromEntries(AREAS.map(area => [area.label, left[area.id].length]).filter(([, count]) => count)), carried, sameAccounts: same.size, upgrade: source.upgrade, sha256: source.sha256 };
      await withClient(sourcePool, client => recordRun(client, { id, mode: "replace", source: source.origin, status: "completed", actor: same.get(actor) ?? actor, started, recovery: previous, report: result }));
    } finally { await sourcePool.end(); await targetPool.end(); }
    log("Switching the website to your records");
    await swapIntoPlace(maintenance, databaseNameOf(base), source.name, previous);
    return { id, recovery: previous, ...result };
  });
}

/** Bring only what someone chose. The first time starts from it; afterwards it is added to what is here. */
export async function bringChosen(source, picks, options) {
  if (!AREAS.some(({ id }) => picks[id] === true || picks[id]?.length)) throw new TransferRefused("Choose something to bring first.");
  const pool = await openWritable(loadEnvironment());
  let before; try { before = await hasTransferred(pool); } finally { await pool.end(); }
  return before ? updateFrom(source, { ...options, picks }) : startFromChoices(source, picks, options);
}

/** Put the site back exactly as it was before a transfer. Current data is kept too. */
export async function undo(runId, { log = () => {} } = {}) {
  const base = loadEnvironment();
  return exclusively(base, async maintenance => {
    const pool = await openWritable(base);
    let run;
    try {
      const { rows } = await pool.query("select id, mode, recovery, status, (select id from platform.transfer_run where status='completed' order by started_at desc limit 1) as latest from platform.transfer_run where id=$1", [runId]);
      run = rows[0];
    } finally { await pool.end(); }
    if (!run) throw new TransferRefused("That transfer was not found.");
    if (run.latest !== run.id || run.status !== "completed") throw new TransferRefused("Only the most recent transfer can be undone.");
    let incoming = run.recovery;
    if (run.mode === "update") {
      log("Restoring the backup");
      incoming = workName(base, "restored", stamp(17));
      await createDatabase(base, incoming);
      await restoreDatabase(assertBackupFile(run.recovery), withDatabase(base, incoming));
    }
    const kept = workName(base, "undone", stamp(17));
    log("Switching the website back");
    await swapIntoPlace(maintenance, databaseNameOf(base), incoming, kept);
    return { kept };
  });
}

/**
 * Settle a conflict for good. Keeping ours stops it being reported again; taking
 * theirs lets the next update bring the original site's version over.
 */
export async function settleConflict(runId, position, choice) {
  if (!["ours", "theirs"].includes(choice)) throw new TransferRefused("Choose which version to keep.");
  const base = loadEnvironment(), pool = await openWritable(base);
  try {
    return await withClient(pool, async client => {
      const { rows: [conflict] } = await client.query("select * from platform.transfer_conflict where run_id=$1 and position=$2", [runId, position]);
      if (!conflict || !["both-changed", "different-record"].includes(conflict.kind)) throw new TransferRefused("This record does not need a decision.");
      const table = (await describeTables(client)).find(item => item.name === conflict.table_name);
      const mine = (await readChecksums(client, table)).get(conflict.record_key);
      if (!mine) throw new TransferRefused("This site's record was removed.");
      if (choice === "theirs") await rememberRecords(client, table.name, [[conflict.record_key, mine]]);
      else {
        const scratch = await openWritable(withDatabase(base, workName(base, "source")), { testOnly: true });
        try {
          const theirs = await withClient(scratch, async source => (await readChecksums(source, table)).get(conflict.record_key));
          if (!theirs) throw new TransferRefused("Prepare the original site's copy again, then choose.");
          await rememberRecords(client, table.name, [[conflict.record_key, theirs]]);
        } finally { await scratch.end(); }
      }
      await client.query("update platform.transfer_conflict set detail = $3 where run_id=$1 and position=$2",
        [runId, position, choice === "ours" ? "Settled: this site's version stays." : "Settled: the next update brings the original site's version."]);
    });
  } finally { await pool.end(); }
}

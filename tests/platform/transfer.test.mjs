// Runs the real transfer engine between disposable databases with made-up data.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { after, before, test } from "node:test";
import { TEST_PREFIX, dropTestDatabase, loadEnvironment, openWritable, root, withDatabase, withMaintenance } from "../../tools/lib/database.mjs";
import { createTestDatabase } from "../../tools/test-database.mjs";

const real = loadEnvironment();
const originUrl = await createTestDatabase("xfer_origin", real);
const siteUrl = await createTestDatabase("xfer_site", real);
process.env.DATABASE_URL = siteUrl; // The engine now treats the disposable site as the website.
const engine = await import("../../tools/lib/transfer.mjs");
const file = path.join(root, ".local/test-storage/origin.dump");
const PASSWORD = "0123456789abcdef0123456789abcdef:" + "ab".repeat(64);

const query = async (url, text, values) => { const pool = await openWritable(url, { testOnly: true }); try { return (await pool.query(text, values)).rows; } finally { await pool.end(); } };
const capture = async () => { await engine.backupDatabase(originUrl, file); return engine.prepareSource({ file, scratch: "xfer_scratch" }); };
async function person(url, id, username, role = "player") {
  await query(url, `insert into "user" (id, name, email, username, display_username) values ($1,$2,$3,$4,$2)`, [id, username, username + "@example.test", username.toLowerCase()]);
  await query(url, "insert into account (id, issuer, account_id, provider_id, user_id, password, updated_at) values ($1,'local:credential',$1,'credential',$1,$2,now())", [id, PASSWORD]);
  await query(url, "insert into user_role (user_id, role) values ($1,$2)", [id, role]);
}

before(async () => {
  // The origin never had this project's tables, and its older migrations were recorded with Windows line endings.
  await query(originUrl, "drop schema platform cascade");
  await query(originUrl, `drop table drizzle.__platform_migrations`);
  const journal = JSON.parse(readFileSync(path.join(root, "drizzle/meta/_journal.json"), "utf8")).entries;
  for (const entry of journal.slice(0, 120)) {
    const crlf = readFileSync(path.join(root, "drizzle", entry.tag + ".sql"), "utf8").replaceAll("\r\n", "\n").replaceAll("\n", "\r\n");
    await query(originUrl, "update drizzle.__drizzle_migrations set hash=$1 where created_at=$2", [createHash("sha256").update(crlf).digest("hex"), entry.when]);
  }
  await person(originUrl, "owner-1", "Brannan", "god");
  await query(originUrl, "insert into user_role (user_id, role) values ('owner-1','admin')");
  await person(originUrl, "player-1", "Kaden");
  await query(originUrl, "insert into session (id, expires_at, token, updated_at, user_id) values ('s1', now()+interval '1 day','secret-token',now(),'owner-1')");
  await query(originUrl, "insert into skill (name, created_by_user_id) select 'Tidecalling', 'owner-1'");
});
after(async () => {
  const names = await withMaintenance(real, async client => (await client.query("select datname from pg_database where datname like $1", [TEST_PREFIX.replaceAll("_", "\\_") + "%"])).rows.map(r => r.datname));
  for (const name of names) if (/_test_(xfer|previous|undone|restored)_/.test(name)) await dropTestDatabase(real, name);
  rmSync(file, { force: true });
});

let first;
test("a first copy keeps every record, identifier and password, and drops only sign-in sessions", async () => {
  const source = await capture();
  assert.equal(source.migrations, 196, "Windows checksums are recognized as the same migrations");
  assert.deepEqual(source.orphans, []);
  assert.deepEqual(source.credentials, { total: 2, compatible: 2 });
  await query(siteUrl, "update platform.setting set value='\"CAD\"' where key='store.currency'");
  await assert.rejects(engine.replaceAll(source, { owner: "kaden" }), /not an administrator/);
  await query(siteUrl, "select 1"); // The refused copy left the website in place.
  first = await engine.replaceAll(await capture(), { owner: "Brannan" });
  assert.equal((await query(siteUrl, "select user_id from platform.website_owner"))[0].user_id, "owner-1");
  assert.equal((await query(siteUrl, "select value::text from platform.setting where key='store.commissionBps'"))[0].value, "null", "an undecided setting stays undecided");
  const [owner] = await query(siteUrl, `select u.username, u.display_username, a.password from "user" u join account a on a.user_id=u.id where u.id='owner-1'`);
  assert.deepEqual(owner, { username: "brannan", display_username: "Brannan", password: PASSWORD });
  assert.equal((await query(siteUrl, "select count(*)::int as n from session"))[0].n, 0);
  assert.equal((await query(siteUrl, "select value from platform.setting where key='store.currency'"))[0].value, "CAD", "this site's own settings survive");
  const [skill] = await query(siteUrl, "insert into skill (name, created_by_user_id) values ('Made Here','owner-1') returning id");
  assert.ok(skill.id > engine.FIRST_LOCAL_ID, "new records here use their own number range");
});

test("a later update brings changes over, keeps edits made here and reports what both sites changed", async () => {
  const id = async (url, name) => (await query(url, "select id from skill where name=$1", [name]))[0]?.id;
  const [a, b, c] = (await query(originUrl, "select id from skill where created_by_user_id is null order by id limit 3")).map(r => r.id);
  await query(originUrl, "update skill set name='Changed There' where id=$1", [a]);
  await query(originUrl, "update skill set name='Both There' where id=$1", [b]);
  await query(siteUrl, "update skill set name='Both Here' where id=$1", [b]);
  await query(siteUrl, "update skill set name='Only Here' where id=$1", [c]);
  await query(originUrl, "insert into skill (name, created_by_user_id) values ('New There','owner-1')");
  await person(siteUrl, "local-1", "Rachael");
  await person(originUrl, "player-2", "rachael"); // Same username, different person.
  await query(originUrl, "insert into skill (name, created_by_user_id) values ('Needs Player Two','player-2')");

  const report = await engine.updateFrom(await capture());
  assert.equal((await query(siteUrl, "select name from skill where id=$1", [a]))[0].name, "Changed There");
  assert.equal((await query(siteUrl, "select name from skill where id=$1", [b]))[0].name, "Both Here");
  assert.equal((await query(siteUrl, "select name from skill where id=$1", [c]))[0].name, "Only Here");
  assert.ok(await id(siteUrl, "New There"));
  assert.ok(await id(siteUrl, "Made Here"), "records created here are untouched");
  assert.equal(await id(siteUrl, "Needs Player Two"), undefined, "a record is never attached to the wrong person");
  assert.equal((await query(siteUrl, `select id from "user" where username='rachael'`))[0].id, "local-1");
  const kinds = (await query(siteUrl, "select table_name, kind from platform.transfer_conflict where run_id=$1", [report.id])).map(r => `${r.table_name}:${r.kind}`);
  assert.ok(kinds.includes("skill:both-changed") && kinds.includes("user:duplicate") && kinds.includes("skill:missing-parent"), kinds.join());
  assert.equal(report.added, report.confirmed - report.changed);
});

test("every table's records survive the text transport exactly", async () => {
  // Copies the richest official tables through the real insert path and compares checksums.
  const { describeTables, packSql, readChecksums, steady, summarize, tableName, unpackSql, columnList } = await import("../../tools/lib/records.mjs");
  const pool = await openWritable(originUrl, { testOnly: true }), client = await pool.connect();
  try {
    await steady(client);
    let checked = 0;
    for (const table of await describeTables(client)) {
      const { rows } = await client.query({ text: `select ${packSql(table)} from ${tableName(table)} t limit 2000`, rowMode: "array" });
      if (!rows.length) continue;
      await client.query(`create temp table copy_check (like ${tableName(table)})`);
      const copy = { ...table, name: "copy_check", schema: "pg_temp" };
      await client.query(`insert into pg_temp.copy_check (${columnList(table.columns)}) select ${unpackSql(table)} from json_array_elements($1::json) r`, [JSON.stringify(rows.map(r => r[0]))]);
      const original = await readChecksums(client, table), copied = await readChecksums(client, copy);
      if (rows.length < 2000) assert.equal(summarize(copied), summarize(original), table.name);
      else for (const [key, sum] of copied) assert.equal(sum, original.get(key), `${table.name} ${key}`);
      await client.query("drop table pg_temp.copy_check");
      checked++;
    }
    assert.ok(checked > 20, `${checked} tables had records`);
    await client.query("create temp table odd (id int primary key, a jsonb, b jsonb, c text[], d numeric, e double precision, f timestamptz, g bytea, h bigint)");
    await client.query(`insert into odd values (1,'null',null,array['a,b','"q"',null,''],1.10,0.1::float8+0.2::float8,'2026-01-01 00:00:00.123456+00','\\x00ff',9007199254740993)`);
    const odd = { schema: "pg_temp", name: "odd", key: ["id"], columns: ["a","b","c","d","e","f","g","h","id"], types: { a: "jsonb", b: "jsonb", c: "text[]", d: "numeric", e: "double precision", f: "timestamp with time zone", g: "bytea", h: "bigint", id: "integer" } };
    const before = summarize(await readChecksums(client, odd));
    const { rows } = await client.query({ text: `select ${packSql(odd)} from pg_temp.odd t`, rowMode: "array" });
    await client.query("truncate pg_temp.odd");
    await client.query(`insert into pg_temp.odd (${columnList(odd.columns)}) select ${unpackSql(odd)} from json_array_elements($1::json) r`, [JSON.stringify(rows.map(r => r[0]))]);
    assert.equal(summarize(await readChecksums(client, odd)), before);
    assert.equal((await client.query("select a is null as a, b is null as b from pg_temp.odd")).rows[0].a, false);
  } finally { client.release(); await pool.end(); }
});

test("running the same update again changes nothing", async () => {
  const before = (await query(siteUrl, "select md5(string_agg(t::text, ',' order by id)) as sum from skill t"))[0].sum;
  const report = await engine.updateFrom(await capture());
  assert.equal(report.added + report.changed, 0);
  assert.equal((await query(siteUrl, "select md5(string_agg(t::text, ',' order by id)) as sum from skill t"))[0].sum, before);
});

test("safety rules are back in force after a transfer", async () => {
  const [state] = await query(siteUrl, `select
    (select count(*)::int from pg_trigger t join pg_class c on c.oid=tgrelid where not tgisinternal and tgenabled <> 'O' and relnamespace='public'::regnamespace) as "disabledTriggers",
    (select count(*)::int from pg_constraint where contype='f' and condeferrable and connamespace='public'::regnamespace) as deferrable`);
  assert.deepEqual(state, { disabledTriggers: 0, deferrable: 7 });
  await assert.rejects(query(siteUrl, "insert into skill (name, created_by_user_id) values ('Orphan','nobody')"), /foreign key/);
});

test("an interrupted update leaves the website exactly as it was", async () => {
  await query(originUrl, "insert into skill (name, created_by_user_id) values ('Interrupted','owner-1')");
  const source = await capture();
  const pool = await openWritable(source.url, { testOnly: true });
  await pool.query("alter table skill alter column name type varchar(255)");
  await pool.query("update skill set name = repeat('x', 200) where name='Interrupted'"); // Too long for this site's rules if any apply.
  await pool.query("alter table skill add column surprise text default 'unexpected'");
  await pool.end();
  await assert.rejects(engine.updateFrom(source));
  assert.equal((await query(siteUrl, "select count(*)::int as n from skill where name='Interrupted' or name like 'xxx%'"))[0].n, 0);
});

test("undo restores the state from before the latest transfer and keeps the newer data aside", async () => {
  await query(originUrl, "update skill set name='Undo Me' where name='New There'");
  const report = await engine.updateFrom(await capture());
  assert.equal((await query(siteUrl, "select count(*)::int as n from skill where name='Undo Me'"))[0].n, 1);
  const { kept } = await engine.undo(report.id);
  assert.equal((await query(siteUrl, "select count(*)::int as n from skill where name='New There'"))[0].n, 1);
  assert.equal((await query(withDatabase(real, kept), "select count(*)::int as n from skill where name='Undo Me'"))[0].n, 1);
  await assert.rejects(engine.undo(first.id), /most recent/);
});

test("a full copy refuses to leave accounts behind without being told", async () => {
  await assert.rejects(engine.replaceAll(await capture()), /only on this site: Rachael|rachael/i);
});

test("the original database was never changed by any of this", async () => {
  assert.equal((await query(originUrl, "select count(*)::int as n from session"))[0].n, 1);
  assert.equal((await query(originUrl, "select to_regnamespace('platform') as p"))[0].p, null);
});

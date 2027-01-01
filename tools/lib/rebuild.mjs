// Moves records into a fresh database that has exactly this release's tables.
//
// The original site, an older backup and this site can each have tables and columns the others don't. Records are
// copied by table and column name as exact text, and every one is read back and compared. Whatever has no place
// here is counted and reported, never dropped quietly.
import pg from "pg";
import { createDatabase, dropTestDatabase, openReadOnly, openWritable, withDatabase } from "./database.mjs";
import { inspectDatabase, updateDatabase } from "./migrations.mjs";
import { describeTables, insertRows, liftLinks, packSql, readChecksums, steady, summarize, tableName } from "./records.mjs";

const quote = pg.escapeIdentifier;
/** These describe artwork that ships in this site's own files. Its rows stay, and others are added to them. */
const SHIPPED = new Set(["sprite_bundled_asset", "atlas_pixel_bundled_artwork"]);
/** Tables whose contents have another place here. `write` says how many of the records it was given found theirs. */
const ELSEWHERE = {
  // How a Campaign turns a Fate roll into points. It only counts while the Campaign rolls for them.
  campaign_fate_policy: { into: "campaign", columns: ["fate_point_share", "fate_point_rounding"], read: "select campaign_id as id, policy from campaign_fate_policy",
    write: `update campaign c set fate_point_share=split_part(r.policy, '-', 1), fate_point_rounding=nullif(split_part(r.policy, '-', 2), '')
      from json_to_recordset($1::json) as r(id int, policy text) where c.id=r.id and c.fate_point_method='Rolled'` },
  // The number rolled. The points it gave are already on the Character.
  character_fate_roll: { into: "campaign_character_profile", columns: ["fate_roll"], read: "select character_id as id, face from character_fate_roll",
    write: "update campaign_character_profile p set fate_roll=r.face from json_to_recordset($1::json) as r(id int, face int) where p.character_id=r.id",
    without: { rolled_at: "true", policy: "policy is distinct from (select p.policy from campaign_fate_policy p join campaign_character c on c.campaign_id=p.campaign_id where c.id=t.character_id)" } },
  item_armor_layer: { into: "armor_profiles", columns: ["armor_layer"], read: "select item_id as id, layer from item_armor_layer",
    write: "update armor_profiles a set armor_layer=btrim(r.layer) from json_to_recordset($1::json) as r(id int, layer text) where a.item_id=r.id" },
};
/** What a copy made before a change still needs. The original site's own updates did the same to its records. */
const CATCH_UP = [
  // An adventure's pictures are kept once, beside its versions. The original site keeps them inside every version.
  { since: "tabletop_adventure_picture", having: "tabletop_adventure_revision", fills: ["tabletop_adventure_picture"], steps: [
    `insert into tabletop_adventure_picture (adventure, hash, artwork) select distinct r.adventure, p.key, p.value
      from tabletop_adventure_revision r, jsonb_each_text(r.document->'pictures') p where r.document ? 'pictures'`,
    "update tabletop_adventure_revision set document=document->'document' where document ? 'pictures'",
  ] },
  // Since December 2026 a Campaign lists its Creatures. Until then it had the official ones and its creator's.
  { since: "campaign_creature_selection", fills: ["campaign_creature_selection", "campaign_creature"], steps: [
    "insert into campaign_creature_selection (campaign_id) select id from campaign",
    `insert into campaign_creature (campaign_id, creature_id) select a.id, c.id from campaign a join creatures c on c.is_system_canon or c.created_by_user_id = a.created_by_user_id where c.archived_at is null`,
  ] },
];
export class CannotRebuild extends Error {}

const count = async (client, table, where = "true") => (await client.query(`select count(*)::int as n from ${tableName(table)} t where ${where}`)).rows[0].n;

/** The columns a record can't be saved without. */
async function requiredColumns(client, table) {
  return (await client.query(`select a.attname as name from pg_attribute a left join pg_attrdef d on d.adrelid=a.attrelid and d.adnum=a.attnum
    where a.attrelid=$1::regclass and a.attnum>0 and not a.attisdropped and a.attnotnull and d.adbin is null and a.attidentity=''`, [tableName(table)])).rows.map(row => row.name);
}
/** What a column holds when nobody has filled it in. */
async function untouched(client, table, column) {
  return (await client.query(`select pg_get_expr(d.adbin, d.adrelid) as value from pg_attrdef d join pg_attribute a on a.attrelid=d.adrelid and a.attnum=d.adnum
    where d.adrelid=$1::regclass and a.attname=$2 and a.attgenerated=''`, [tableName(table), column])).rows[0]?.value ?? "null";
}
/** Each numbered column and the counter behind it. */
async function counters(client, schema) {
  return (await client.query(`select t.relname||'.'||a.attname as place, format('%I.%I', n.nspname, s.relname) as counter from pg_class s
    join pg_depend d on d.objid=s.oid and d.classid='pg_class'::regclass and d.deptype in ('a','i') join pg_class t on t.oid=d.refobjid join pg_attribute a on a.attrelid=t.oid and a.attnum=d.refobjsubid
    join pg_namespace n on n.oid=s.relnamespace where s.relkind='S' and n.nspname=$1`, [schema])).rows;
}

async function copyTable(from, to, table, shared) {
  const shipped = SHIPPED.has(table.name);
  if (!shipped) await to.query(`delete from ${tableName(shared)}`);
  const theirs = { ...table, columns: shared.columns, key: shared.key };
  let read = 0, saved = 0;
  await from.query(`declare every_record no scroll cursor for select ${packSql(theirs)} from ${tableName(theirs)} t`);
  for (;;) {
    const { rows } = await from.query({ text: "fetch 100 from every_record", rowMode: "array" });
    if (!rows.length) break;
    read += rows.length; saved += await insertRows(to, shared, rows.map(row => row[0]));
  }
  await from.query("close every_record");
  const [before, after] = [await readChecksums(from, theirs), await readChecksums(to, shared)];
  if (shipped ? [...before.keys()].some(key => !after.has(key)) : read !== saved || summarize(before) !== summarize(after)) throw new Error(`${table.name} did not copy exactly.`);
  return read;
}

/** Fill `to`, a new database of this release, from any copy of the game. `from` is only read. */
export async function rebuild(from, to) {
  const arrived = [], left = [], moving = [];
  let records = 0;
  await from.query("begin isolation level repeatable read read only");
  await to.query("begin");
  const here = new Map((await describeTables(to)).map(table => [table.name, table])), restore = await liftLinks(to, "public");
  const places = new Map((await counters(to, "public")).map(entry => [entry.place, entry.counter]));
  for (const { schema } of (await from.query("select nspname as schema from pg_namespace where nspname in ('public','platform') order by nspname desc")).rows) {
    for (const table of await describeTables(from, schema)) {
      const mine = here.get(table.name), total = await count(from, table);
      if (!mine) {
        if (ELSEWHERE[table.name]) moving.push({ table, ...ELSEWHERE[table.name] });
        else if (total) left.push({ table: table.name, records: total });
        continue;
      }
      const columns = mine.columns.filter(name => table.columns.includes(name));
      for (const column of table.columns.filter(name => !columns.includes(name))) {
        const used = await count(from, table, `t.${quote(column)} is not null and t.${quote(column)} is distinct from (${await untouched(from, table, column)})`);
        if (used) left.push({ table: table.name, column, records: used });
      }
      arrived.push({ name: table.name, columns });
      const lacking = !total ? [] : (await requiredColumns(to, mine)).filter(name => !columns.includes(name));
      if (lacking.length) throw new CannotRebuild(`Every ${table.name.replaceAll("_", " ")} record here needs ${lacking.join(" and ")}, and this copy doesn't have that. It may be too old.`);
      records += await copyTable(from, to, table, { ...mine, columns, key: mine.key.every(name => columns.includes(name)) ? mine.key : [] });
    }
    for (const { place, counter } of await counters(from, schema)) if (places.has(place)) {
      const { rows: [state] } = await from.query(`select last_value::text as last, is_called as used from ${counter}`);
      if (state.used) await to.query(`select setval($1::regclass, greatest($2::bigint, (select last_value from ${places.get(place)})))`, [places.get(place), state.last]);
    }
  }
  const came = name => arrived.find(table => table.name === name);
  for (const { table, into, columns, read, write, without = {} } of moving) {
    const { rows } = await from.query(read), { rowCount: placed } = await to.query(write, [JSON.stringify(rows)]);
    if (placed < rows.length) left.push({ table: table.name, records: rows.length - placed });
    for (const [column, where] of Object.entries(without)) { const n = await count(from, table, where); if (n) left.push({ table: table.name, column, records: n }); }
    records += placed;
    if (came(into)) came(into).columns = [...new Set([...came(into).columns, ...columns])];
  }
  for (const { since, having, fills, steps } of CATCH_UP) if (!came(since) && (!having || came(having))) {
    for (const step of steps) records += (await to.query(step)).rowCount;
    arrived.push(...fills.map(name => ({ name, columns: here.get(name).columns })));
  }
  try { await restore(); }
  catch (error) { throw error.code === "23503" ? new CannotRebuild(`Some records point to records that don't exist: ${error.detail ?? error.message}`) : error; }
  await to.query("commit");
  await from.query("commit");
  return { arrived, records, left };
}

const using = async (pool, work) => { const client = await pool.connect(); try { return await work(await steady(client)); } finally { client.release(); } };

/** Make the new database `name` and fill it from the database at `url`. A failure leaves nothing behind. */
export async function rebuildInto(base, name, url) {
  await dropTestDatabase(base, name);
  await createDatabase(base, name);
  const from = await openReadOnly(url), to = await openWritable(withDatabase(base, name), { testOnly: true });
  let done;
  try {
    await updateDatabase(to);
    done = await using(from, source => using(to, target => rebuild(source, target)));
    return done;
  } finally {
    await from.end(); await to.end();
    if (!done) await dropTestDatabase(base, name);
  }
}

/** Older backups still have to open. Returns the name of a copy that fits this release: this one, or a new one beside it. */
export async function fitRelease(base, name, fresh, log = () => {}) {
  const url = withDatabase(base, name), pool = await openWritable(url, { testOnly: true });
  let state;
  try {
    state = await inspectDatabase(pool);
    if (!state.twoParts && !state.problems.length) {
      if (state.pending.length) { log(`Bringing the copy up to this release (${state.pending.length} changes)`); await updateDatabase(pool); }
      return { name, changes: state.pending.length };
    }
  } finally { await pool.end(); }
  if (!state.twoParts) throw new CannotRebuild(state.problems.join("\n"));
  log("Moving an older copy into this release's database");
  await rebuildInto(base, fresh, url);
  return { name: fresh, changes: 1 };
}

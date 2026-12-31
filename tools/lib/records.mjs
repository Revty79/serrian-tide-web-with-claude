// Reads any table generically: which records exist, a checksum for each, and how
// tables depend on each other. Nothing here knows about specific game content.
import { createHash } from "node:crypto";
import pg from "pg";

const quote = pg.escapeIdentifier;

/** Sign-in sessions and one-time tokens belong to one site and are never copied. */
export const NEVER_COPIED = new Set(["session", "verification"]);

/** Both sides must print values identically for checksums to be comparable. */
export async function steady(client) {
  await client.query("set timezone='UTC'; set datestyle='ISO, MDY'; set intervalstyle='postgres'; set extra_float_digits=1; set bytea_output='hex'; set search_path=public");
  return client;
}

export async function describeTables(client, schema = "public") {
  const { rows } = await client.query(`
    select c.relname as name,
      array(select a.attname::text from pg_attribute a where a.attrelid=c.oid and a.attnum>0 and not a.attisdropped order by a.attname) as columns,
      (select json_object_agg(a.attname, format_type(a.atttypid,-1)) from pg_attribute a where a.attrelid=c.oid and a.attnum>0 and not a.attisdropped) as types,
      coalesce((select array(select a.attname::text from unnest(k.conkey) with ordinality u(n,o) join pg_attribute a on a.attrelid=c.oid and a.attnum=u.n order by u.o)
        from pg_constraint k where k.conrelid=c.oid and k.contype='p'), '{}') as key
    from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname=$1 and c.relkind='r' order by c.relname`, [schema]);
  return rows.map(row => ({ ...row, schema }));
}

/** The tables a copy from the original site brought, with the columns it knew. This site has more of its own. */
export async function arrivedTables(client) {
  const all = await describeTables(client);
  if (!(await client.query("select to_regclass('incoming.arrived') is not null as yes")).rows[0].yes) return all;
  const arrived = new Map((await client.query("select name, columns from incoming.arrived")).rows.map(row => [row.name, new Set(row.columns)]));
  return all.filter(table => arrived.has(table.name)).map(table => ({ ...table, columns: table.columns.filter(name => arrived.get(table.name).has(name)) }));
}

/** Every link between tables. `emptied` lists the columns that become empty when the other record goes, instead of taking this one along. */
export async function describeReferences(client, schema = "public") {
  const { rows } = await client.query(`
    select k.conname as name, c.relname as child, p.relname as parent, pn.nspname as "parentSchema", k.condeferrable as deferrable, k.condeferred as deferred,
      array(select a.attname::text from unnest(k.conkey) with ordinality u(n,o) join pg_attribute a on a.attrelid=k.conrelid and a.attnum=u.n order by u.o) as "childColumns",
      array(select a.attname::text from unnest(k.confkey) with ordinality u(n,o) join pg_attribute a on a.attrelid=k.confrelid and a.attnum=u.n order by u.o) as "parentColumns",
      array(select a.attname::text from unnest(case when k.confdeltype='n' then coalesce(k.confdelsetcols, k.conkey) end) n join pg_attribute a on a.attrelid=k.conrelid and a.attnum=n) as emptied
    from pg_constraint k join pg_class c on c.oid=k.conrelid join pg_class p on p.oid=k.confrelid
    join pg_namespace n on n.oid=c.relnamespace join pg_namespace pn on pn.oid=p.relnamespace
    where k.contype='f' and n.nspname=$1 and c.relkind='r' order by c.relname, k.conname`, [schema]);
  return rows;
}

export const tableName = table => `${quote(table.schema)}.${quote(table.name)}`;
export const columnList = (columns, alias = "") => columns.map(name => (alias ? alias + "." : "") + quote(name)).join(", ");
export const checksumSql = (columns, alias = "t") => `md5(row(${columnList(columns, alias)})::text)`;

/**
 * Records travel as the exact text of each column, then return to the column's own
 * type. Sending them as JSON would lose the difference between a stored JSON null
 * and no value, and could round large numbers.
 */
export const packSql = (table, alias = "t") => `array[${table.columns.map(name => `${alias}.${quote(name)}::text`).join(", ")}]`;
export const unpackSql = (table, columns = table.columns, value = "r") =>
  columns.map(name => `(${value}->>${table.columns.indexOf(name)})::${table.types[name]}`).join(", ");

/** A table without a primary key uses its whole contents as its identity. */
export const keySql = (table, alias = "t") => table.key.length
  ? `jsonb_build_array(${table.key.map(name => `${alias}.${quote(name)}::text`).join(", ")})::text`
  : checksumSql(table.columns, alias);

export async function readChecksums(client, table, columns = table.columns) {
  const { rows } = await client.query({
    text: `select ${keySql(table)}, ${checksumSql(columns)} from ${tableName(table)} t`, rowMode: "array",
  });
  return new Map(rows);
}

/** One value that changes if any record in the table changes. */
export function summarize(checksums) {
  const hash = createHash("sha256");
  for (const key of [...checksums.keys()].sort()) hash.update(key).update("\0").update(checksums.get(key)).update("\n");
  return hash.digest("hex");
}

/** Counts records that point at something that does not exist. */
export async function findOrphans(client, references, schema = "public") {
  const orphans = [];
  for (const ref of references) {
    const child = `${quote(schema)}.${quote(ref.child)}`, parent = `${quote(ref.parentSchema)}.${quote(ref.parent)}`;
    const { rows } = await client.query(`select count(*)::int as count from ${child} c
      where ${ref.childColumns.map(name => `c.${quote(name)} is not null`).join(" and ")}
        and not exists (select 1 from ${parent} p where ${ref.childColumns.map((name, i) => `p.${quote(ref.parentColumns[i])} = c.${quote(name)}`).join(" and ")})`);
    if (rows[0].count) orphans.push({ table: ref.child, constraint: ref.name, parent: ref.parent, count: rows[0].count });
  }
  return orphans;
}

/**
 * For a scratch copy only: take the links off every table, or those named, so records can be removed in any order. The
 * returned function puts each one back exactly as it was, and PostgreSQL checks every record against it.
 */
export async function liftLinks(client, schema, only = null) {
  const { rows: links } = await client.query(`select conname as name, conrelid::regclass::text as "table", pg_get_constraintdef(oid) as rule from pg_constraint
    where contype='f' and connamespace=$1::regnamespace and ($2::text[] is null or (select relname from pg_class where oid=conrelid) = any($2)) order by conrelid::regclass::text, conname`, [schema, only]);
  const tables = (await describeTables(client, schema)).filter(table => !only || only.includes(table.name)).map(tableName);
  for (const table of tables) await client.query(`alter table ${table} disable trigger user`);
  for (const link of links) await client.query(`alter table ${link.table} drop constraint ${quote(link.name)}`);
  return async () => {
    for (const link of links) await client.query(`alter table ${link.table} add constraint ${quote(link.name)} ${link.rule}`);
    for (const table of tables) await client.query(`alter table ${table} enable trigger user`);
  };
}

export async function insertRows(client, table, rows) {
  if (!rows.length) return 0;
  const { rowCount } = await client.query(`insert into ${tableName(table)} (${columnList(table.columns)}) overriding system value
    select ${unpackSql(table)} from json_array_elements($1::json) r on conflict do nothing`, [JSON.stringify(rows)]);
  return rowCount;
}

const GROUPS = [
  ["Accounts and roles", /^(user|account|user_role|user_catalog_preferences|user_password_recovery_code|lifecycle_audit_event)$/],
  ["Skills and spells", /^(skill|defense_skill|weapon_skill)/],
  ["Races", /^race/],
  ["Creatures", /^(creature|challenge_rating|owned_creature|companion)/],
  ["Equipment and inventory", /^(item|weapon|armor|magazine|firearm|container|inventory)/],
  ["Derived abilities and rules", /^(derived_ability|attribute_score|evolution|form_)/],
  ["Characters", /^(campaign_character|character)/],
  ["Sessions and combat", /^(campaign_session|tabletop|session_chat)/],
  ["Campaigns and NPCs", /^campaign/],
  ["Towns and in-game shops", /^(shop|town)/],
  ["Artwork and sprites", /^(artwork|sprite|atlas_asset|atlas_pixel_bundled|atlas_pixel_artwork)/],
  ["Worlds and Atlas", /^(world|atlas)/],
  ["Conversations", /^chat/],
  ["Website settings", /./],
];
export const groupOf = name => GROUPS.find(([, pattern]) => pattern.test(name))[0];
export const GROUP_NAMES = GROUPS.map(([name]) => name);

/** The records people recognize, shown by name in reports. */
export const HEADLINE = {
  user: "accounts", skill: "skills", skill_extension: "spell and skill extensions", races: "races", creatures: "creatures", items: "items and equipment",
  derived_ability: "derived abilities", campaign: "Campaigns", campaign_character: "Characters", campaign_session: "Sessions",
  world: "Worlds", world_pixel_map: "maps", atlas_asset: "uploaded artworks", shop: "in-game shops", town: "towns", chat_message: "messages",
};

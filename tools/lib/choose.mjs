// Lets the Website Owner bring only some of the original site's records.
//
// Records keep the numbers they have on the original site, so everything that mentions them stays right.
// A chosen record brings its own details and whatever it needs, such as the Skills a Race uses. The rules
// below come from the links in the database itself, so a table added by a later release is handled too.
import pg from "pg";
import { NEVER_COPIED, describeReferences, describeTables, keySql, tableName } from "./records.mjs";

const quote = pg.escapeIdentifier;

/** What people choose between. Everything else follows from these. */
export const AREAS = [
  { id: "skill", label: "Skills and spells", library: true, detail: "classification" },
  { id: "races", label: "Races", library: true, detail: "size" },
  { id: "creatures", label: "Creatures", library: true, detail: "size" },
  { id: "items", label: "Equipment and inventory", library: true, detail: "record_type" },
  { id: "derived_ability", label: "Derived Abilities", library: true },
  { id: "campaign", label: "Campaigns", note: "With their Characters, NPCs, Sessions, towns and in-game shops." },
  { id: "world", label: "Worlds", note: "With their maps and history. A Campaign's own copy of a World comes with that Campaign." },
  { id: "user", label: "Accounts", note: "With their password, roles and uploaded artwork." },
  { id: "chat_room", label: "Conversations", note: "Community rooms and private messages. Campaign rooms come with their Campaign." },
];
/** Records people pick one by one. A Campaign's own World copies and rooms only ever come with that Campaign. */
const LISTED = { world: "not exists (select 1 from public.world_campaign_continuity c where c.world_id=t.id)", chat_room: "t.campaign_id is null" };
const LIBRARIES = new Set(AREAS.filter(area => area.library).map(area => area.id));
const ROOTS = new Set(AREAS.map(area => area.id));

/** Reference lists and shipped artwork that every copy needs. */
const ALWAYS = new Set(["armor_location_reference", "attribute_score_reference", "challenge_rating_reference", "item_tags_catalog", "item_rules",
  "sprite_bundled_asset", "atlas_pixel_bundled_artwork", "catalog_visibility_activation", "catalog_visibility_scope_activation"]);
/** Choices about the website itself. This site keeps its own. */
export const SETTINGS = new Set(["site_appearance_setting"]);
/** Where the links alone don't say which record a detail belongs to. */
const BELONGS_TO = {
  skill_relationship: ["skill_id"], // The other side is the parent Skill, which it needs.
  sprite_appearance_target: ["character_id", "creature_id", "item_id", "race_id"],
  chat_room: ["campaign_id"],
};
// Details also name records inside their own text, for example a spell's framework Skill.
const NAMED = { skill: "skill", item: "items", race: "races", creature: "creatures", derivedability: "derived_ability" };
const NAMED_PATTERN = `"\\w*?(Skill|Item|Race|Creature|DerivedAbility)Ids?"\\s*:\\s*(\\[[^\\]]*\\]|"?\\d+"?)`;

/** Which side of the site each table is on, and which links make a record part of another one. */
export function classify(tables, references) {
  const side = new Map([["campaign", "campaign"], ["chat_room", "campaign"], ["world", "world"], ["user", "person"], ...[...LIBRARIES].map(name => [name, "library"])]);
  const parents = new Map(tables.map(table => [table.name, references.filter(ref => ref.child === table.name)]));
  for (const { name } of tables) if (ALWAYS.has(name)) side.set(name, "always"); else if (SETTINGS.has(name)) side.set(name, "setting");
  // A link to a Campaign decides first, then one to a World, then to a library, then to a person.
  for (const wanted of ["campaign", "world", "library", "person"]) for (let changed = true; changed;) {
    changed = false;
    for (const { name } of tables) if (!side.has(name) && parents.get(name).some(ref => side.get(ref.parent) === wanted)) { side.set(name, wanted); changed = true; }
  }
  const owners = new Map();
  for (const { name } of tables) {
    const all = parents.get(name), mine = side.get(name) ?? "loose";
    side.set(name, mine);
    if (BELONGS_TO[name]) { owners.set(name, all.filter(ref => ref.childColumns.length === 1 && BELONGS_TO[name].includes(ref.childColumns[0]))); continue; }
    if (ROOTS.has(name) || ["always", "setting", "loose"].includes(mine)) { owners.set(name, []); continue; }
    const near = all.filter(ref => side.get(ref.parent) === mine && ref.parent !== name);
    if (mine !== "library") { owners.set(name, near); continue; }
    const owned = near.filter(ref => ref.cascade), details = near.filter(ref => !ROOTS.has(ref.parent));
    owners.set(name, owned.length ? owned : details.length ? details : near);
  }
  return { side, owners, parents };
}

export async function readShape(client) {
  const tables = (await describeTables(client)).filter(table => !NEVER_COPIED.has(table.name));
  const names = new Set(tables.map(table => table.name));
  const cascade = new Set((await client.query("select conname || ' ' || conrelid::regclass::text as id from pg_constraint where contype='f' and confdeltype='c'")).rows.map(row => row.id.replaceAll('"', "")));
  const references = (await describeReferences(client)).filter(ref => ref.parentSchema === "public" && names.has(ref.child) && names.has(ref.parent))
    .map(ref => ({ ...ref, cascade: cascade.has(`${ref.name} ${ref.child}`) }));
  return { tables, references, ...classify(tables, references) };
}

const linkSql = columns => `case when ${columns.map(name => `t.${quote(name)} is not null`).join(" and ")} then jsonb_build_array(${columns.map(name => `t.${quote(name)}::text`).join(", ")})::text end`;

/** Every record's links, without its contents. */
async function readLinks(client, shape) {
  const { tables, references } = shape, rows = new Map(), lookups = new Map();
  for (const table of tables) {
    const out = references.filter(ref => ref.child === table.name);
    const asked = [...new Set(references.filter(ref => ref.parent === table.name).map(ref => ref.parentColumns.join(",")))];
    const { rows: found } = await client.query({ rowMode: "array", text: `select ${[keySql(table), ...out.map(ref => linkSql(ref.childColumns)), ...asked.map(list => linkSql(list.split(",")))].join(", ")} from ${tableName(table)} t` });
    rows.set(table.name, new Map(found.map(row => [row[0], row.slice(1, 1 + out.length)])));
    asked.forEach((list, index) => lookups.set(`${table.name}(${list})`, new Map(found.map(row => [row[1 + out.length + index], row[0]]))));
  }
  const named = new Map();
  for (const table of tables) {
    const columns = table.columns.filter(name => /^jsonb?$/.test(table.types[name]) || (/json/i.test(name) && table.types[name] === "text"));
    for (const column of columns) {
      const { rows: found } = await client.query({ rowMode: "array", text: `select ${keySql(table)}, m[1], m[2] from ${tableName(table)} t, regexp_matches(t.${quote(column)}::text, $1, 'gi') m`, values: [NAMED_PATTERN] });
      for (const [key, kind, value] of found) {
        const list = named.get(table.name + key) ?? []; named.set(table.name + key, list);
        for (const id of value.match(/\d+/g) ?? []) list.push([NAMED[kind.toLowerCase()], JSON.stringify([id])]);
      }
    }
  }
  return { rows, lookups, named };
}

/**
 * Follow the choices to every record they bring. `picks` maps an area to a list of record keys, or to true for
 * all of it. `because` remembers which chosen or needed record brought each account, Skill and so on.
 */
export async function followChoices(client, picks) {
  const shape = await readShape(client), { tables, references, owners, side } = shape, { rows, lookups, named } = await readLinks(client, shape);
  const kept = new Map(tables.map(table => [table.name, new Set()])), because = new Map(), chosen = new Map();
  const out = new Map(tables.map(table => [table.name, references.filter(ref => ref.child === table.name)]));
  // Children by the record that owns them.
  const children = new Map();
  for (const [name, links] of owners) for (const ref of links) {
    const position = out.get(name).indexOf(ref), index = new Map(), lookup = lookups.get(`${ref.parent}(${ref.parentColumns.join(",")})`);
    for (const [key, values] of rows.get(name)) {
      const parent = values[position] && lookup.get(values[position]);
      if (parent) { if (index.has(parent)) index.get(parent).push(key); else index.set(parent, [key]); }
    }
    if (!children.has(ref.parent)) children.set(ref.parent, []);
    children.get(ref.parent).push([name, index]);
  }
  const waiting = [];
  const keep = (table, key, source) => {
    const set = kept.get(table);
    if (!set || set.has(key) || !rows.get(table).has(key)) return;
    set.add(key);
    if (ROOTS.has(table) && source) because.set(table + key, source);
    waiting.push([table, key, ROOTS.has(table) ? [table, key] : source]);
  };
  // Accounts behind library records don't have to come. Everywhere else a person is part of the record.
  const mayStay = (table, ref) => ref.parent === "user" && ["library", "always"].includes(side.get(table));
  const follow = () => {
    for (let next; (next = waiting.pop());) {
      const [table, key, source] = next, values = rows.get(table).get(key);
      out.get(table).forEach((ref, index) => {
        if (!values[index] || mayStay(table, ref)) return;
        const parent = lookups.get(`${ref.parent}(${ref.parentColumns.join(",")})`).get(values[index]);
        if (parent) keep(ref.parent, parent, source);
      });
      for (const [target, id] of named.get(table + key) ?? []) keep(target, id, source);
      for (const [name, index] of children.get(table) ?? []) for (const child of index.get(key) ?? []) keep(name, child, source);
    }
  };
  for (const { id } of AREAS) {
    const all = rows.get(id), wanted = picks[id] === true ? (await client.query({ rowMode: "array", text: `select ${keySql({ schema: "public", name: id, key: ["id"], columns: [] })} from public.${quote(id)} t where ${LISTED[id] ?? "true"}` })).rows.flat() : (picks[id] ?? []).filter(key => all.has(key));
    chosen.set(id, new Set(wanted));
  }
  for (const [area, keys] of chosen) for (const key of keys) keep(area, key, null);
  for (const [name, where] of side) if (where === "always") for (const key of rows.get(name).keys()) keep(name, key, null);
  follow();
  // Shared stores of map pieces have no owner. They are only useful with a World.
  for (const [name, where] of side) if (where === "loose" && (!/^(world|atlas)_/.test(name) || kept.get("world").size)) for (const key of rows.get(name).keys()) keep(name, key, null);
  follow();
  return { shape, rows, kept, chosen, because };
}

const label = { skill: "name", races: "name", creatures: "canonical_name", items: "name", derived_ability: "name", campaign: "name", world: "name", user: "name", chat_room: "name" };
async function columnsOf(client, table) {
  return new Set((await client.query("select column_name from information_schema.columns where table_schema='public' and table_name=$1", [table])).rows.map(row => row.column_name));
}
/** The lists people choose from: names and a short description, never private contents. */
export async function listChoices(client) {
  const areas = [];
  for (const area of AREAS) {
    const has = await columnsOf(client, area.id), name = has.has(label[area.id]) ? label[area.id] : ["name", "canonical_name", "title"].find(column => has.has(column));
    const table = { schema: "public", name: area.id, key: ["id"], columns: [] };
    let detail = area.detail && has.has(area.detail) ? `t.${quote(area.detail)}::text` : "''", text = `t.${quote(name)}`;
    if (area.id === "user") { text = "coalesce(t.display_username, t.username, t.name)"; detail = `(select coalesce(string_agg(case r.role::text when 'god' then 'G.O.D.' when 'admin' then 'Admin' else 'Player' end, ', ' order by r.role::text), '') from public.user_role r where r.user_id=t.id)`; }
    if (area.id === "campaign") detail = "(select count(*) || ' Characters and NPCs' from public.campaign_character c where c.campaign_id=t.id)";
    if (area.id === "world") detail = "(select count(*) || ' maps' from public.world_pixel_map m where m.world_id=t.id)";
    if (area.id === "chat_room") detail = "(select count(*) || ' messages' from public.chat_message m where m.room_id=t.id)";
    const { rows } = await client.query({ rowMode: "array", text: `select ${keySql(table)}, ${text}, coalesce(${detail}, ''), ${has.has("archived_at") ? "t.archived_at is not null" : "false"} from public.${quote(area.id)} t where ${LISTED[area.id] ?? "true"} order by lower(${text}), t.id` });
    areas.push({ id: area.id, label: area.label, note: area.note ?? "", records: rows.map(([key, title, more, archived]) => ({ key, name: title || "Untitled", detail: archived ? [more, "archived"].filter(Boolean).join(", ") : more })) });
  }
  return areas;
}

/** Mark what an earlier transfer already brought. Both sites use the same record numbers from then on. */
export async function markPresent(target, areas) {
  for (const area of areas) {
    const here = new Set((await target.query(`select jsonb_build_array(id::text)::text as key from public.${quote(area.id)}`)).rows.map(row => row.key));
    for (const record of area.records) if (here.has(record.key)) record.here = true;
  }
  return areas;
}

/** What a set of choices would bring, for the person to review. */
export async function reviewChoices(client, picks) {
  const { rows, kept, chosen, because } = await followChoices(client, picks), names = new Map();
  for (const area of await listChoices(client)) for (const record of area.records) names.set(area.id + record.key, record.name);
  const missing = [...because].filter(([id]) => !names.has(id)).map(([id]) => id); // A Campaign's own World and rooms.
  return AREAS.map(({ id, label: title }) => {
    const all = [...kept.get(id)], along = all.filter(key => !chosen.get(id).has(key) && !missing.includes(id + key));
    return {
      id, label: title, total: [...rows.get(id).keys()].filter(key => names.has(id + key)).length, chosen: chosen.get(id).size, along: along.length,
      examples: along.slice(0, 40).map(key => { const source = because.get(id + key); return { name: names.get(id + key), because: source ? names.get(source[0] + source[1]) ?? "" : "" }; }),
    };
  });
}

/**
 * Remove everything that wasn't chosen from a scratch copy. Library records made by someone who isn't coming
 * are put in `heir`'s name. Returns the chosen and the left-out records.
 */
export async function keepOnly(client, picks, heir, liftLinks) {
  const found = await followChoices(client, picks), { shape, rows, kept } = found, { tables, references, side } = shape;
  if (heir && !kept.get("user").has(JSON.stringify([heir]))) throw new Error("The account that takes over library records must come along.");
  // From here on this copy no longer holds the whole backup, so nothing may choose from it again.
  await client.query(`comment on database ${quote((await client.query("select current_database() as name")).rows[0].name)} is null`);
  const restore = await liftLinks(client, "public");
  let reassigned = 0;
  await client.query("create temp table chosen_people (id text primary key) on commit drop");
  await client.query("insert into chosen_people select unnest($1::text[])", [[...kept.get("user")].map(key => JSON.parse(key)[0])]);
  for (const ref of references) {
    if (ref.parent !== "user" || !["library", "always"].includes(side.get(ref.child))) continue;
    const column = quote(ref.childColumns[0]);
    const { rowCount } = await client.query(`update public.${quote(ref.child)} set ${column}=$1 where ${column} is not null and ${column} not in (select id from chosen_people)`, [heir]);
    reassigned += rowCount;
  }
  // Sign-ins and one-time codes never move between sites.
  for (const name of NEVER_COPIED) await client.query(`delete from public.${quote(name)}`);
  await client.query("create temp table staying (key text primary key) on commit drop");
  let removed = 0;
  for (const table of tables) {
    const keys = kept.get(table.name);
    if (keys.size === rows.get(table.name).size) continue;
    await client.query("truncate staying");
    // A table without a primary key is recognized by its contents, which the step above may have changed.
    const all = [...keys];
    for (let i = 0; i < all.length; i += 10000) await client.query("insert into staying select unnest($1::text[])", [all.slice(i, i + 10000)]);
    removed += (await client.query(`delete from ${tableName(table)} t where not exists (select 1 from staying s where s.key = ${keySql(table)})`)).rowCount;
  }
  await restore();
  const left = Object.fromEntries(AREAS.map(({ id }) => [id, [...rows.get(id).keys()].filter(key => !kept.get(id).has(key))]));
  return { kept, left, removed, reassigned };
}

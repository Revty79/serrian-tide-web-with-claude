import "server-only";
import { and, asc, eq, inArray, isNull, sql, type SQL } from "drizzle-orm";
import type { db } from "@/db";
import { creature } from "@/db/creature-schema";
import { derivedAbility } from "@/db/derived-ability-schema";
import { item } from "@/db/item-schema";
import { race } from "@/db/race-schema";
import { skill } from "@/db/skill-schema";
import { world } from "@/db/world-schema";
import { entitlement, libraryGrant, product, productVersion, type Deliverable, type RecordKind } from "@/db/store-schema";
import { Refused, type Transaction } from "../authority/core";
import { LIBRARY_NAMES, RECORD_KINDS, type LibraryName } from "./record-kinds";

type Reader = Transaction | typeof db;
export type RecordRef = { kind: RecordKind; id: number };
/** `because` is the record that brought this one along. */
export type NeededRecord = RecordRef & { library: LibraryName; name: string; note: string; ownerId: string | null; official: boolean; archived: boolean; because: string | null };

const library = (name: LibraryName) => sql<LibraryName>`${sql.raw(`'${name}'`)}`;
/** Every kind of library record, the library it is shown in and the short note beside its name. */
const RECORDS = {
  race: { table: race, library: library("race"), name: race.name, note: race.size, grant: libraryGrant.raceId },
  creature: { table: creature, library: library("creature"), name: creature.canonicalName, note: creature.family, grant: libraryGrant.creatureId },
  skill: { table: skill, library: library("skill"), name: skill.name, note: skill.classification, grant: libraryGrant.skillId },
  derivedAbility: { table: derivedAbility, library: library("derivedAbility"), name: derivedAbility.name, note: sql<string>`${derivedAbility.acquisitionType}::text`, grant: libraryGrant.derivedAbilityId },
  item: { table: item, library: sql<LibraryName>`case when ${item.catalogScope} = 'inventory' then 'inventory' else 'equipment' end`, name: item.name, note: item.category, grant: libraryGrant.itemId },
} as const;

const oneOf = (ids: readonly number[]) => sql`any(array[${sql.join(ids.map(id => sql`${id}::integer`), sql`, `)}])`;

/** Every link from one library record (`source`) to another. A test compares this with the links in the database. */
export const RECORD_LINKS: Record<RecordKind, (ids: SQL) => SQL> = {
  race: ids => sql`select id as source, 'race' as kind, parent_race_id as id from races where id = ${ids}
    union select source_race_id, 'race', destination_race_id from race_evolution_paths where source_race_id = ${ids}
    union select p.source_race_id, n.kind, n.id from race_evolution_requirements r join race_evolution_paths p on p.id = r.path_id, lateral (values ('skill', r.skill_id), ('item', r.item_id), ('derivedAbility', r.derived_ability_id)) n(kind, id) where p.source_race_id = ${ids}
    union select race_id, 'skill', skill_id from race_skill_links where race_id = ${ids}
    union select race_id, 'skill', skill_id from race_natural_attacks where race_id = ${ids}
    union select f.race_id, 'skill', l.skill_id from race_form_skill_links l join race_forms f on f.id = l.form_id where f.race_id = ${ids}
    union select f.race_id, 'skill', l.skill_id from race_form_natural_attacks l join race_forms f on f.id = l.form_id where f.race_id = ${ids}
    union select f.race_id, n.kind, n.id from race_form_access_requirements r join race_forms f on f.id = r.form_id, lateral (values ('skill', r.skill_id), ('derivedAbility', r.required_derived_ability_id)) n(kind, id) where f.race_id = ${ids}`,
  creature: ids => sql`select id as source, 'creature' as kind, parent_creature_id as id from creatures where id = ${ids}
    union select source_creature_id, 'creature', destination_creature_id from creature_evolution_paths where source_creature_id = ${ids}
    union select p.source_creature_id, n.kind, n.id from creature_evolution_requirements r join creature_evolution_paths p on p.id = r.path_id, lateral (values ('skill', r.skill_id), ('item', r.item_id)) n(kind, id) where p.source_creature_id = ${ids}
    union select creature_id, 'skill', skill_id from creature_skill_links where creature_id = ${ids}
    union select f.creature_id, 'skill', l.skill_id from creature_form_skill_links l join creature_forms f on f.id = l.form_id where f.creature_id = ${ids}
    union select f.creature_id, n.kind, n.id from creature_form_access_requirements r join creature_forms f on f.id = r.form_id, lateral (values ('skill', r.skill_id), ('derivedAbility', r.required_derived_ability_id)) n(kind, id) where f.creature_id = ${ids}`,
  skill: ids => sql`select skill_id as source, 'skill' as kind, related_skill_id as id from skill_relationship where skill_id = ${ids}`,
  derivedAbility: ids => sql`select r.derived_ability_id as source, n.kind, n.id from derived_ability_requirement r, lateral (values ('skill', r.skill_id), ('derivedAbility', r.required_derived_ability_id)) n(kind, id) where r.derived_ability_id = ${ids}`,
  item: ids => sql`select id as source, 'item' as kind, parent_item_id as id from items where id = ${ids}
    union select item_id, 'item', ammunition_item_id from weapon_profiles where item_id = ${ids}
    union select p.item_id, 'item', m.magazine_item_id from weapon_magazines m join weapon_profiles p on p.id = m.weapon_profile_id where p.item_id = ${ids}
    union select magazine_item_id, 'item', ammunition_item_id from magazine_ammunition where magazine_item_id = ${ids}
    union select p.item_id, 'skill', m.endpoint_skill_id from weapon_skill_path_mappings m join weapon_profiles p on p.id = m.weapon_profile_id where p.item_id = ${ids}
    union select p.item_id, 'skill', s.source_skill_id from item_power_sources s join item_powers p on p.id = s.item_power_id where p.item_id = ${ids}
    union select item_id, 'creature', creature_id from item_creature_grant where item_id = ${ids}
    union select item_id, 'item', related_item_id from item_properties where item_id = ${ids}
    union select p.item_id, 'creature', c.id from item_properties p join creatures c on c.canonical_id = p.related_creature_canonical_id where p.item_id = ${ids}`,
};
/** Rules are also stored as documents, which name records by number, for example the framework Skill of a spell. */
export const RECORD_DOCUMENTS: Record<RecordKind, (ids: SQL) => SQL> = {
  race: ids => sql`select id as source, concat(interaction_rules_json, anatomy_json) as doc from races where id = ${ids}
    union all select race_id, authoring_json::text from race_natural_attacks where race_id = ${ids}
    union all select source_race_id, transition_json::text from race_evolution_paths where source_race_id = ${ids}
    union all select race_id, concat(mechanics_json, transformation_json) from race_forms where race_id = ${ids}
    union all select f.race_id, a.authoring_json::text from race_form_natural_attacks a join race_forms f on f.id = a.form_id where f.race_id = ${ids}`,
  creature: ids => sql`select id as source, interaction_rules_json::text as doc from creatures where id = ${ids}
    union all select creature_id, authoring_json::text from creature_abilities where creature_id = ${ids}
    union all select a.creature_id, e.effect_json::text from creature_ability_effects e join creature_abilities a on a.id = e.ability_id where a.creature_id = ${ids}
    union all select creature_id, authoring_json::text from creature_attacks where creature_id = ${ids}
    union all select creature_id, concat(mechanics_json, transformation_json) from creature_forms where creature_id = ${ids}`,
  skill: ids => sql`select skill_id as source, data_json as doc from skill_extension where skill_id = ${ids}`,
  derivedAbility: ids => sql`select derived_ability_id as source, effect_json::text as doc from derived_ability_effect where derived_ability_id = ${ids}`,
  item: ids => sql`select item_id as source, effect_json::text as doc from item_effects where item_id = ${ids}
    union all select item_id, effect_json::text from item_passive_effects where item_id = ${ids}
    union all select item_id, source::text from container_profiles where item_id = ${ids}
    union all select p.item_id, e.effect_json::text from item_power_effects e join item_powers p on p.id = e.item_power_id where p.item_id = ${ids}
    union all select p.item_id, c.document_json from item_power_constructions c join item_powers p on p.id = c.item_power_id where p.item_id = ${ids}`,
};
const NAMED = `"\\w*?(Skill|Item|Race|Creature|DerivedAbility)Ids?"\\s*:\\s*(\\[[\\d\\s,"]*\\]|"\\d{1,9}"|\\d{1,9}\\M)`;

async function linksOf(tx: Reader, kind: RecordKind, ids: readonly number[]) {
  const list = oneOf(ids);
  const { rows } = await tx.execute<{ source: number; kind: RecordKind; id: number }>(sql`with docs as materialized (${RECORD_DOCUMENTS[kind](list)})
    select l.source, l.kind, l.id from (${RECORD_LINKS[kind](list)}) l where l.id is not null
    union select docs.source, case lower(m[1]) when 'derivedability' then 'derivedAbility' else lower(m[1]) end, (regexp_matches(m[2], '\\m\\d{1,9}\\M', 'g'))[1]::integer from docs, lateral regexp_matches(docs.doc, ${NAMED}, 'gi') m
    union select docs.source, 'skill', m[1]::integer from docs, lateral regexp_matches(docs.doc, '"targetKey"\\s*:\\s*"skill:(\\d{1,9})"', 'g') m
    union select docs.source, 'creature', c.id from docs, lateral regexp_matches(docs.doc, '"relatedCreatureCanonicalId"\\s*:\\s*"([^"]+)"', 'g') m join creatures c on c.canonical_id = m[1]`);
  return rows;
}

/**
 * These records and everything they need, such as the Skills of a Race or the ammunition of a weapon. It stops
 * at official records, which everyone has, and at records another person made.
 */
export async function recordsNeeded(tx: Reader, start: readonly RecordRef[], ownerId: string): Promise<NeededRecord[]> {
  const found = new Map<string, NeededRecord>(), asked = new Set<string>();
  let waiting = start.map(ref => ({ ...ref, because: null as string | null }));
  while (waiting.length) {
    const next: typeof waiting = [];
    for (const kind of RECORD_KINDS) {
      const wanted = new Map(waiting.filter(ref => ref.kind === kind && !asked.has(kind + ref.id)).map(ref => [ref.id, ref.because]));
      if (!wanted.size) continue;
      for (const id of wanted.keys()) asked.add(kind + id);
      const { table, library, name, note } = RECORDS[kind], mine: number[] = [];
      for (const row of await tx.select({ id: table.id, library, name, note, ownerId: table.createdByUserId, official: table.isSystemCanon, archivedAt: table.archivedAt }).from(table).where(inArray(table.id, [...wanted.keys()]))) {
        const { archivedAt, ...rest } = row;
        found.set(kind + row.id, { ...rest, kind, note: row.note ?? "", archived: !!archivedAt, because: wanted.get(row.id) ?? null });
        if (!row.official && row.ownerId === ownerId) mine.push(row.id);
      }
      if (mine.length) for (const { source, ...ref } of await linksOf(tx, kind, mine)) next.push({ ...ref, because: found.get(kind + source)!.name });
    }
    waiting = next;
  }
  return [...found.values()];
}
const isPrivate = (record: NeededRecord, ownerId: string) => !record.official && record.ownerId === ownerId;
const refsIn = (contents: readonly Deliverable[]) => contents.flatMap(entry => entry.type === "record" ? [{ kind: entry.kind, id: entry.recordId }] : []);

/** The Races, Creatures and Items on a World's lists and in its shops. */
async function worldRecords(tx: Reader, worldId: string): Promise<RecordRef[]> {
  const { rows } = await tx.execute<{ kind: RecordKind; id: number }>(sql`select kind, record_id::integer as id from world_content where world_id = ${worldId} and kind in ('race', 'creature', 'item')
    union select 'item', item_id from world_shop_offering where world_id = ${worldId} and removed_at is null`);
  return rows;
}

/** Checks that everything chosen is the seller's to offer, and that it would work for a customer. */
export async function assertRecordsCanBeSold(tx: Transaction, sellerId: string, contents: readonly Deliverable[]) {
  const chosen = refsIn(contents);
  if (!chosen.length) return;
  const needed = new Map((await recordsNeeded(tx, chosen, sellerId)).map(record => [record.kind + record.id, record])), picked = new Set(chosen.map(ref => ref.kind + ref.id));
  for (const ref of chosen) {
    const record = needed.get(ref.kind + ref.id);
    if (!record) throw new Refused("One of these creations no longer exists. Remove it from the product.");
    if (record.official) throw new Refused(`${record.name} is official Serrian Tide content, so everyone already has it for free.`);
    if (record.ownerId !== sellerId) throw new Refused(`${record.name} isn’t one of your own creations.`);
    if (record.archived) throw new Refused(`Restore ${record.name} before offering it.`);
  }
  for (const [key, record] of needed) {
    if (!picked.has(key) && !record.official && record.ownerId !== sellerId) throw new Refused(`${record.because} uses ${record.name}, which someone else made. Change that before offering ${record.because}.`);
  }
}

/** What a customer gets besides the chosen records themselves, because those need it. */
export async function comesAlong(tx: Reader, sellerId: string, contents: readonly Deliverable[]): Promise<NeededRecord[]> {
  const chosen = refsIn(contents), picked = new Set(chosen.map(ref => ref.kind + ref.id));
  for (const entry of contents) if (entry.type === "world") chosen.push(...await worldRecords(tx, entry.worldId));
  if (!chosen.length) return [];
  return (await recordsNeeded(tx, chosen, sellerId)).filter(record => isPrivate(record, sellerId) && !picked.has(record.kind + record.id))
    .sort((a, b) => LIBRARY_NAMES.indexOf(a.library) - LIBRARY_NAMES.indexOf(b.library) || a.name.localeCompare(b.name));
}

/** Who holds what: `holders` selects the purchase and its owner. Repeating it changes nothing. */
async function give(tx: Transaction, holders: SQL, records: readonly RecordRef[]) {
  for (const kind of RECORD_KINDS) {
    const ids = records.filter(record => record.kind === kind).map(record => record.id);
    if (ids.length) await tx.execute(sql`insert into library_grant (entitlement_id, user_id, ${sql.identifier(RECORDS[kind].grant.name)})
      select h.id, h.user_id, r.id from (${holders}) h cross join unnest(array[${sql.join(ids.map(id => sql`${id}::integer`), sql`, `)}]) r(id) on conflict do nothing`);
  }
}

/** Give one purchase exactly the records it includes. Returns whether there are any. */
export async function giveRecords(tx: Transaction, owned: { id: string; userId: string; productId: string }, contents: readonly Deliverable[]) {
  await tx.delete(libraryGrant).where(eq(libraryGrant.entitlementId, owned.id));
  const [{ sellerId }] = await tx.select({ sellerId: product.sellerId }).from(product).where(eq(product.id, owned.productId));
  if (sellerId === owned.userId) return false;
  const chosen = refsIn(contents);
  for (const entry of contents) if (entry.type === "world") chosen.push(...await worldRecords(tx, entry.worldId));
  const records = chosen.length ? (await recordsNeeded(tx, chosen, sellerId)).filter(record => isPrivate(record, sellerId)) : [];
  await give(tx, sql`select id, user_id from ${entitlement} where id = ${owned.id}`, records);
  return records.length > 0;
}

/** After a creator changes a record customers have: anything it newly needs reaches them too. */
export async function passOnToCustomers(tx: Transaction, kind: RecordKind, id: number) {
  const { table, grant } = RECORDS[kind];
  if (!(await tx.select({ id: libraryGrant.id }).from(libraryGrant).where(eq(grant, id)).limit(1)).length) return;
  const [record] = await tx.select({ ownerId: table.createdByUserId }).from(table).where(eq(table.id, id));
  if (!record?.ownerId) return;
  const needed = (await recordsNeeded(tx, [{ kind, id }], record.ownerId)).filter(entry => isPrivate(entry, record.ownerId!));
  await give(tx, sql`select distinct entitlement_id as id, user_id from ${libraryGrant} where ${grant} = ${id}`, needed);
}

/** After a World's lists or shops change: customers of that World get the owner's own records on them. */
export async function passOnWorldRecords(tx: Transaction, worldId: string) {
  const [{ ownerId }] = await tx.select({ ownerId: world.ownerId }).from(world).where(eq(world.id, worldId)), holders = sql`select e.id, e.user_id from entitlement e join product_version bought on bought.id = e.version_id where e.revoked_at is null and e.user_id <> ${ownerId}
    and exists (select 1 from product_version v where v.product_id = e.product_id and v.status = 'approved' and v.number >= bought.number and v.contents @> ${JSON.stringify([{ type: "world", worldId }])}::jsonb)`;
  if (!(await tx.execute(sql`${holders} limit 1`)).rows.length) return;
  await give(tx, holders, (await recordsNeeded(tx, await worldRecords(tx, worldId), ownerId)).filter(record => isPrivate(record, ownerId)));
}

/** Products that offer a record now or are being prepared with it, and the people who have it from the Shop. */
export async function shopUse(tx: Reader, kind: RecordKind, id: number) {
  const mention = JSON.stringify([{ type: "record", kind, recordId: id }]);
  const { rows: [counts] } = await tx.execute<{ products: number; customers: number }>(sql`select
    (select count(distinct v.product_id)::int from ${productVersion} v join ${product} p on p.id = v.product_id where v.contents @> ${mention}::jsonb and (v.id = p.live_version_id or v.status <> 'approved')) as products,
    (select count(distinct user_id)::int from ${libraryGrant} where ${RECORDS[kind].grant} = ${id}) as customers`);
  return counts;
}

/** Names for a product's contents, including records that became official since. */
export async function namedRecords(tx: Reader, contents: readonly Deliverable[]) {
  const chosen = refsIn(contents);
  return (await Promise.all(RECORD_KINDS.map(async kind => {
    const ids = chosen.filter(ref => ref.kind === kind).map(ref => ref.id), { table, library, name, note } = RECORDS[kind];
    return ids.length ? (await tx.select({ id: table.id, library, name, note, official: table.isSystemCanon }).from(table).where(inArray(table.id, ids))).map(row => ({ ...row, kind })) : [];
  }))).flat();
}

/** The creations a seller can choose from, and how many more are official and so already free for everyone. */
export async function ownRecords(tx: Reader, sellerId: string) {
  const rows = (await Promise.all(RECORD_KINDS.map(async kind => {
    const { table, library, name, note } = RECORDS[kind];
    return (await tx.select({ id: table.id, library, name, note, official: table.isSystemCanon }).from(table).where(and(eq(table.createdByUserId, sellerId), isNull(table.archivedAt))).orderBy(asc(name), asc(table.id))).map(row => ({ ...row, kind }));
  }))).flat();
  return LIBRARY_NAMES.map(name => { const all = rows.filter(row => row.library === name); return { library: name, official: all.filter(row => row.official).length, records: all.filter(row => !row.official) }; });
}

// Selling and giving away what creators make in the libraries, against a disposable database.
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { existsSync, rmSync } from "node:fs";
import path from "node:path";
import { after, before, test } from "node:test";
import { eq, sql } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import type { Deliverable, RecordKind } from "@/db/store-schema";
import { loadEnvironment, root } from "../../tools/lib/database.mjs";
import { createTestDatabase } from "../../tools/test-database.mjs";

process.env.DATABASE_URL = await createTestDatabase("creations", loadEnvironment());
process.env.SERRIAN_PAYMENTS = "sandbox";
process.env.SERRIAN_STORE_ROOT = path.join(root, ".local/test-storage/creations-test");
const { db, pool } = await import("@/db");
const catalog = await import("@/platform/store/catalog"), orders = await import("@/platform/store/orders"), creations = await import("@/platform/store/creations"), fulfillment = await import("@/platform/store/fulfillment");
const { grantMembership, usageOf } = await import("@/platform/membership/service"), { authorityOf } = await import("@/platform/authority/core");
const { catalogReadWhere, assertNewCatalogReferences } = await import("@/features/catalog-visibility/catalog-access"), { campaignCatalogWhere } = await import("@/features/catalog-visibility/campaign-catalog-access");
const { createRaceVariantForActor } = await import("@/features/races/race-variant-service"), { canEditSharedLibraryRoot } = await import("@/features/authorization/shared-library-access");
const { archiveLifecycleEntityForActor, previewLifecycleEntityForActor } = await import("@/features/lifecycle/lifecycle-service");
const { createWorld } = await import("@/features/worlds/world-service"), library = await import("@/platform/worlds/library-service"), { emptyLists } = await import("@/platform/worlds/library");
const { race } = await import("@/db/race-schema"), { skill } = await import("@/db/skill-schema");

const rows = async <T = Record<string, unknown>,>(text: string, values: unknown[] = []) => (await pool.query(text, values)).rows as T[];
const one = async <T = Record<string, unknown>,>(text: string, values: unknown[] = []) => (await rows<T>(text, values))[0];
async function person(id: string, ...roles: string[]) {
  await rows(`insert into "user" (id, name, email, username, display_username) values ($1,$1,$2,$1,$1)`, [id, id + "@example.test"]);
  for (const role of roles) await rows("insert into user_role (user_id, role) values ($1,$2)", [id, role]);
}
const newRace = async (name: string, owner: string | null) => (await one<{ id: number }>("insert into races (name, size, created_by_user_id, is_system_canon, canon_marked_by_user_id, canon_marked_at) values ($1, 'Medium', coalesce($2,'owner'), $2::text is null, case when $2::text is null then 'owner' end, case when $2::text is null then now() end) returning id", [name, owner])).id;
const newSkill = async (name: string, owner: string, parent?: number) => {
  const { id } = await one<{ id: number }>("insert into skill (name, classification, created_by_user_id) values ($1, 'standard', $2) returning id", [name, owner]);
  if (parent) await rows("insert into skill_relationship (skill_id, related_skill_id, relationship_type) values ($1,$2,'parent')", [id, parent]);
  return id;
};
const uses = (raceId: number, skillId: number) => rows("insert into race_skill_links (race_id, skill_id, link_type, value) values ($1,$2,'bonus',1)", [raceId, skillId]);
const record = (kind: RecordKind, recordId: number): Deliverable => ({ type: "record", kind, recordId });
let category = "";
async function make(seller: string, title: string, contents: Deliverable[], cents = 0) {
  const id = await catalog.createProduct(seller, { title, categoryId: category, official: seller === "owner" });
  await catalog.saveListing(seller, id, { ...(await catalog.readProduct({ id }))!.open!.listing, summary: "For your table" });
  await catalog.savePrice(seller, id, cents);
  if (contents.length) await catalog.changeContents(seller, id, { add: contents });
  return id;
}
async function publish(seller: string, id: string) { await catalog.submitProduct(seller, id); const { open } = (await catalog.readProduct({ id }))!; if (open) await catalog.decideProduct("owner", open.id, true, ""); }
async function get(userId: string, id: string) { await orders.addToCart(userId, id); await orders.checkout(userId, randomUUID(), "", (await orders.readCart(userId, "")).totalCents); return one<{ id: string }>("select id from entitlement where user_id=$1 and product_id=$2 and revoked_at is null", [userId, id]); }
const actor = async (userId: string) => ({ userId, roles: (await rows<{ role: "god" | "admin" | "player" }>("select role::text from user_role where user_id=$1", [userId])).map(row => row.role) });
const sees = async (userId: string, kind: "race" | "skill", id: number) => { const table = kind === "race" ? race : skill; return (await db.select({ id: table.id }).from(table).where(sql`${table.id} = ${id} and (${catalogReadWhere(table, await actor(userId)) ?? sql`true`})`)).length > 0; };
const has = (userId: string, ids: number[]) => Promise.all(ids.map(id => sees(userId, "race", id)));

let elf = 0, dwarf = 0, fae = 0, evolved = 0, official = 0, sword = 0, blade = 0, basics = 0;
before(async () => {
  await person("owner", "admin", "god"); await person("creator", "god"); await person("rival", "god"); await person("buyer", "player"); await person("friend", "god");
  await rows("insert into website_owner (singleton, user_id) values (true,'owner')");
  category = (await one<{ id: string }>("select id from product_category where active order by position limit 1")).id;
  for (const id of ["creator", "rival", "friend"]) await grantMembership("owner", id, "creator", "Testing publishing", null);
  basics = (await one<{ id: number }>("select id from skill where is_system_canon order by id limit 1"))?.id ?? 0;
  if (!basics) { basics = await newSkill("Everyone's Basics", "owner"); await rows("update skill set is_system_canon=true, canon_marked_by_user_id='owner', canon_marked_at=now() where id=$1", [basics]); }
  sword = await newSkill("Tideblade", "creator", basics); blade = await newSkill("Tideblade Mastery", "creator", sword);
  elf = await newRace("Reef Elf", "creator"); dwarf = await newRace("Kelp Dwarf", "creator"); fae = await newRace("Foam Fae", "creator"); evolved = await newRace("Storm Elf", "creator"); official = await newRace("Common Folk", null);
  await uses(elf, blade); await rows("insert into race_evolution_paths (source_race_id, destination_race_id, name, sort_order) values ($1,$2,'Stormborn',1)", [elf, evolved]);
});
after(async () => { await pool.end(); rmSync(process.env.SERRIAN_STORE_ROOT!, { recursive: true, force: true }); });

test("the Shop knows every way one library record can need another", async () => {
  const links = await rows<{ child: string; col: string; parent: string; owns: boolean }>(`select c.conrelid::regclass::text as child, a.attname as col, c.confrelid::regclass::text as parent, c.confdeltype='c' as owns from pg_constraint c
    join pg_attribute a on a.attrelid=c.conrelid and a.attnum=any(c.conkey) where c.contype='f' and c.connamespace='public'::regnamespace`);
  const roots = new Set(["races", "creatures", "skill", "items", "derived_ability"]), parts = new Set([...roots, "skill_relationship", "weapon_skill_path_mappings"]);
  for (let size = 0; size !== parts.size;) { size = parts.size; for (const link of links) if (link.owns && parts.has(link.parent) && !/^(campaign|character|world|sprite|library_grant)/.test(link.child)) parts.add(link.child); }
  const text = (kinds: typeof creations.RECORD_LINKS) => Object.values(kinds).map(build => new PgDialect().sqlToQuery(build(sql`any('{}')`)).sql).join("\n union ");
  const joined = text(creations.RECORD_LINKS), documents = text(creations.RECORD_DOCUMENTS);
  for (const link of links) {
    if (!parts.has(link.child) || !(roots.has(link.parent) || link.parent === "magazine_profiles") || link.owns) continue;
    assert.ok(joined.split("union").some(part => part.includes(link.child) && part.includes(link.col)), `${link.child}.${link.col} names a ${link.parent} record, but src/platform/store/creations.ts doesn't follow it`);
  }
  const stored = await rows<{ t: string; c: string }>("select table_name as t, column_name as c from information_schema.columns where table_schema='public' and table_name = any($1) and (data_type in ('json','jsonb') or column_name like '%json%')", [[...parts]]);
  for (const { t, c } of stored) if (c !== "anatomy_requirement_json") assert.ok(documents.split("union").some(part => part.includes(t) && part.includes(c)), `${t}.${c} may name records, but the Shop doesn't read it`);
});

let bundle = "", mine: { id: string };
test("several Races are sold as one bundle, with everything they need", async () => {
  bundle = await make("creator", "Peoples of the Reef", [record("race", elf), record("race", dwarf), record("race", fae)]);
  const version = (await catalog.readProduct({ id: bundle }))!.open!;
  assert.deepEqual((await catalog.describeContents(version.contents)).map(entry => [entry.kind, entry.name]), [["Race", "Reef Elf"], ["Race", "Kelp Dwarf"], ["Race", "Foam Fae"]]);
  assert.deepEqual((await catalog.alsoIncluded("creator", version.contents)).map(entry => entry.name), ["Storm Elf", "Tideblade", "Tideblade Mastery"], "an evolution, a Skill and that Skill's parent come along; the official one doesn't need to");
  await publish("creator", bundle);
  assert.deepEqual(await has("buyer", [elf, dwarf, fae]), [false, false, false]);
  mine = await get("buyer", bundle);
  assert.deepEqual(await has("buyer", [elf, dwarf, fae, evolved]), [true, true, true, true]); assert.equal(await sees("buyer", "skill", blade), true); assert.equal(await sees("buyer", "skill", sword), true);
  assert.deepEqual(await has("rival", [elf, evolved]), [false, false], "nobody else gets them");
  const [shelf] = await catalog.readLibrary("buyer"); assert.ok(shelf.contents.every(entry => entry.ready)); assert.deepEqual((await actor("buyer")).roles.sort(), ["god", "player"], "the G.O.D. tools open so they can be used");
  // They work in the buyer's Campaigns, and only there.
  const campaigns = await rows<{ id: number }>("insert into campaign (name,overview,attribute_points,skill_points,max_starting_skill,points_to_unlock_next_tier,max_points_in_skill,starting_credit_amount,currency_system,fate_point_method,assigned_fate_points,created_by_user_id) select 'Table of ' || u,'',1,1,1,1,1,1,'Credits','Assigned',1,u from unnest(array['buyer','rival']) u returning id");
  const allowed = async (campaignId: number) => (await db.select({ id: race.id }).from(race).where(sql`${race.id} = ${elf} and (${campaignCatalogWhere(race, campaignId)})`)).length;
  assert.deepEqual(await Promise.all(campaigns.map(row => allowed(row.id))), [1, 0]);
  await db.transaction(async tx => assertNewCatalogReferences(tx, await actor("buyer"), "race", [elf, dwarf])); await assert.rejects(db.transaction(async tx => assertNewCatalogReferences(tx, await actor("rival"), "race", [elf])), /from the Shop/);
});

test("customers can use a creation and vary it, but never change or resell it", async () => {
  const [source] = await db.select().from(race).where(eq(race.id, dwarf)); assert.equal(canEditSharedLibraryRoot(await actor("buyer"), source), false);
  await assert.rejects(createRaceVariantForActor(dwarf, "Stolen Dwarf", "rival"), /creator or an administrator/);
  const variant = await createRaceVariantForActor(dwarf, "Kelp Dwarf of the Deep", "buyer"); assert.equal((await one<{ by: string }>("select created_by_user_id as by from races where id=$1", [variant])).by, "buyer");
  await grantMembership("owner", "buyer", "creator", "Testing resale", null);
  const resale = await make("buyer", "Second Hand", []);
  await assert.rejects(catalog.changeContents("buyer", resale, { add: [record("race", variant)] }), /uses Kelp Dwarf, which someone else made/); await assert.rejects(catalog.changeContents("buyer", resale, { add: [record("race", elf)] }), /isn’t one of your own/);
  const other = await make("creator", "Try", []);
  await assert.rejects(catalog.changeContents("creator", other, { add: [record("race", official)] }), /everyone already has it for free/); await assert.rejects(catalog.changeContents("creator", other, { add: [record("race", 999_999)] }), /no longer exists/);
  await rows("update races set archived_at=now() where id=$1", [evolved]); await assert.rejects(catalog.changeContents("creator", other, { add: [record("race", evolved)] }), /Restore Storm Elf/); await rows("update races set archived_at=null where id=$1", [evolved]);
  // The editor offers the creator's own work and leaves out what is in the product already.
  const groups = await catalog.offerable("creator", other, [record("race", elf)]), races = groups.find(group => group.id === "race")!;
  assert.deepEqual(races.choices.map(choice => choice.name), ["Foam Fae", "Kelp Dwarf", "Storm Elf"]); assert.deepEqual(groups.map(group => group.label), ["Races", "Creatures", "Skills", "Derived Abilities", "Equipment", "Inventory Items", "Worlds", "Artwork", "Products"]);
});

test("a creator's later changes reach customers, and what they have can't be taken away", async () => {
  const song = await newSkill("Tidesong", "creator"); await uses(dwarf, song); assert.equal(await sees("buyer", "skill", song), false);
  await db.transaction(tx => creations.passOnToCustomers(tx, "race", dwarf)); assert.equal(await sees("buyer", "skill", song), true); assert.equal(await sees("rival", "skill", song), false);
  const creator = await actor("creator");
  await assert.rejects(archiveLifecycleEntityForActor({ entityKind: "race", entityId: elf }, creator), /Shop product includes this/);
  const kept = await previewLifecycleEntityForActor({ entityKind: "skill", entityId: song }, creator); assert.equal(kept.canArchive, false); assert.equal(kept.canDelete, false);
  await assert.rejects(archiveLifecycleEntityForActor({ entityKind: "skill", entityId: song }, creator), /keep it for good/);
  assert.equal((await previewLifecycleEntityForActor({ entityKind: "skill", entityId: await newSkill("Loose Skill", "creator") }, creator)).canArchive, true);
  // An update adds to what customers have. A version without something doesn't take it from them.
  const gift = await newRace("Gift Folk", "creator"); await catalog.changeContents("creator", bundle, { add: [record("race", gift)], remove: [record("race", fae)] }); assert.deepEqual(await has("buyer", [gift, fae]), [false, true]);
  await publish("creator", bundle); assert.deepEqual(await has("buyer", [gift, fae]), [true, true]);
  // Becoming official makes it everyone's.
  await rows("update races set is_system_canon=true, canon_marked_by_user_id='owner', canon_marked_at=now() where id=$1", [gift]); assert.equal(await sees("rival", "race", gift), true); await fulfillment.deliver(db as never, mine.id, "again"); assert.equal(await sees("buyer", "race", elf), true);
});

test("a World brings its owner's own records, and a second copy survives the first being withdrawn", async () => {
  const worldId = await createWorld("creator", { name: "The Reef" }), timeline = await one<{ id: string }>("select id from world_timeline where world_id=$1 and is_primary", [worldId]), hash = createHash("sha256").update("x").digest("hex");
  await rows(`insert into world_source_release (id, world_id, timeline_id, owner_id, actor_id, request_id, input_hash, name, description, timeline_name, scope, published, content_hash, record_count, bytes, counts) values ($1,$2,$3,'creator','creator',$4,$5,'The Reef','','Main','ordinary',true,$5,0,0,'{}')`, [randomUUID(), worldId, timeline.id, randomUUID(), hash]);
  await library.changeWorldLibrary("creator", worldId, { action: "save", revision: 0, lists: { ...emptyLists(), races: [elf, official] } });
  const product = await make("creator", "The Reef, a setting", [{ type: "world", worldId }]); await publish("creator", product);
  const first = await get("friend", product); assert.deepEqual(await has("friend", [elf, evolved, dwarf]), [true, true, false]);
  await library.changeWorldLibrary("creator", worldId, { action: "save", revision: 1, lists: { ...emptyLists(), races: [elf, official, dwarf] } }); assert.deepEqual(await has("friend", [dwarf]), [true], "a Race added to the World later");
  const second = await get("friend", bundle); await db.transaction(tx => fulfillment.withdraw(tx, first.id, "Refunded")); assert.deepEqual(await has("friend", [elf, dwarf]), [true, true]);
  await db.transaction(tx => fulfillment.withdraw(tx, second.id, "Refunded")); assert.deepEqual(await has("friend", [elf, dwarf, evolved]), [false, false, false]); assert.deepEqual(await has("buyer", [elf]), [true]);
});

test("a product nobody has can be deleted, with its files; one somebody has can't", async () => {
  const body = (text: string) => new Response(text).body!, space = async () => (await usageOf("creator")).storage;
  const before = await space(), draft = await make("creator", "Oops", [record("race", dwarf)]), fileId = await catalog.receiveFile("creator", draft, "Workbook.xlsx", "content", body("made-up workbook")), { sha256 } = await one<{ sha256: string }>("select sha256 from product_file where id=$1", [fileId]);
  assert.ok(existsSync(catalog.storedFile(sha256))); assert.ok(await space() > before);
  await assert.rejects(catalog.deleteProduct("rival", draft), /can’t change this product/); await catalog.deleteProduct("creator", draft);
  assert.equal(await one("select 1 from product where id=$1", [draft]), undefined); assert.equal(existsSync(catalog.storedFile(sha256)), false); assert.equal(await space(), before); assert.equal(await sees("creator", "race", dwarf), true, "the Race itself stays");
  // Taking a file out of a draft frees its space too. The same file in another product stays.
  const [a, b] = [await make("creator", "First", []), await make("creator", "Second", [])]; const inA = await catalog.receiveFile("creator", a, "Map.pdf", "content", body("one map")), inB = await catalog.receiveFile("creator", b, "Map.pdf", "content", body("one map"));
  const shared = (await one<{ sha256: string }>("select sha256 from product_file where id=$1", [inA])).sha256;
  await catalog.changeContents("creator", a, { remove: [{ type: "file", fileId: inA }] }); assert.equal(await one("select 1 from product_file where id=$1", [inA]), undefined); assert.ok(existsSync(catalog.storedFile(shared)));
  await catalog.changeContents("creator", b, { remove: [{ type: "file", fileId: inB }] }); assert.equal(existsSync(catalog.storedFile(shared)), false);
  await assert.rejects(catalog.deleteProduct("creator", bundle), /already ordered or received/);
  // Published but never taken by anyone, and part of a set.
  await catalog.changeContents("creator", a, { add: [record("race", fae)] }); await publish("creator", a); const set = await make("creator", "A Set", [{ type: "product", productId: a }]);
  await assert.rejects(catalog.deleteProduct("creator", a), /“A Set” includes this product/); await catalog.deleteProduct("creator", set); await catalog.deleteProduct("creator", a); assert.ok(await one("select 1 from admin_event where action='store.deleted' and subject='First'"));
  const listed = await catalog.sellerProducts({ id: "creator", name: "creator", username: "creator", email: "", ...await authorityOf(db, "creator") }, false); assert.deepEqual(listed.filter(row => row.ordered).map(row => row.product.title).sort(), ["Peoples of the Reef", "The Reef, a setting"]);
});

test("what a G.O.D. made or bought is used in their Campaigns, and not in a player's own", async () => {
  const { spellFrameworkSkills, requireCampaignFramework } = await import("@/features/characters/spell-framework-skills"), { campaignCreatureWhere } = await import("@/features/campaigns/campaign-creature-service");
  const { createEmptySpell } = await import("@/features/spell-construction/utilities/spellFactory");
  const { creature } = await import("@/db/creature-schema"), { item } = await import("@/db/item-schema"), { derivedAbility } = await import("@/db/derived-ability-schema");
  const theirs = async (table: string, alone = "") => (await one<{ id: number }>(`update ${table} set is_system_canon=false, canon_marked_by_user_id=null, canon_marked_at=null, created_by_user_id='creator' where id=(select min(id) from ${table} where archived_at is null${alone}) returning id`)).id;
  await rows("update skill set is_system_canon=true, canon_marked_by_user_id='owner', canon_marked_at=now() where created_by_user_id is null");
  const spellcraft = (await one<{ id: number }>("select id from skill where name='Spellcraft'")).id, sphere = await newSkill("Coral", "creator", spellcraft);
  await rows("update skill set tier=(select tier from skill where name='Fire' limit 1) where id=$1", [sphere]);
  const made = { race: await newRace("Coral Folk", "creator"), skill: sphere, creature: await theirs("creatures"), item: await theirs("items", " and equipment_group='armor'"), derivedAbility: await theirs("derived_ability") }, tables = { race, skill, creature, item, derivedAbility };
  const product = await make("creator", "Coral Coast", Object.entries(made).map(([kind, id]) => record(kind as RecordKind, id))); await publish("creator", product); await get("friend", product);
  // The rival plays at both tables, and runs a Campaign of their own.
  const campaigns = Object.fromEntries((await rows<{ id: number; by: string }>("insert into campaign (name,overview,attribute_points,skill_points,max_starting_skill,points_to_unlock_next_tier,max_points_in_skill,starting_credit_amount,currency_system,fate_point_method,assigned_fate_points,created_by_user_id) select 'Coast of ' || u,'',1,1,1,1,1,1,'Credits','Assigned',1,u from unnest(array['creator','friend','rival']) u returning id, created_by_user_id as by")).map(({ id, by }) => [by, id]));
  for (const by of ["creator", "friend", "rival"]) await rows("insert into campaign_player (campaign_id, user_id) values ($1,'rival')", [campaigns[by]]);
  for (const kind of Object.keys(made) as (keyof typeof made)[]) {
    const table = tables[kind], allowed = async (by: string) => (await db.select({ id: table.id }).from(table).where(sql`${table.id} = ${made[kind]} and (${campaignCatalogWhere(table, campaigns[by])})`)).length;
    assert.deepEqual(await Promise.all(["creator", "friend", "rival"].map(allowed)), [1, 1, 0], kind);
  }
  assert.deepEqual(await Promise.all(["creator", "friend", "rival"].map(async by => (await db.select({ id: creature.id }).from(creature).where(sql`${creature.id} = ${made.creature} and ${await campaignCreatureWhere(db, campaigns[by])}`)).length)), [1, 1, 0]);

  // A Spell that a player makes belongs to one of the Campaign's Spheres.
  const spell = { ...createEmptySpell(), frameworkSkillId: sphere }, offered = async (by: string) => (await spellFrameworkSkills(db, spell.tradition, campaigns[by])).some(({ id }) => id === sphere);
  assert.deepEqual(await Promise.all(["creator", "friend", "rival"].map(offered)), [true, true, false]);
  await requireCampaignFramework(db, spell, campaigns.friend); await requireCampaignFramework(db, spell, campaigns.rival, JSON.stringify(spell));
  await assert.rejects(requireCampaignFramework(db, spell, campaigns.rival), /This Campaign doesn't have the Sphere of this Spell/);
  await assert.rejects(requireCampaignFramework(db, spell, campaigns.rival, JSON.stringify(createEmptySpell())), /doesn't have the Sphere/);
});

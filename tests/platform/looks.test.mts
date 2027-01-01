// How people look with the artwork that comes with the site: as their Race, in what they wear and hold, in another form,
// and after the older artwork is gone.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { rmSync } from "node:fs";
import path from "node:path";
import { after, before, test } from "node:test";
import sharp from "sharp";
import { root } from "../../tools/lib/database.mjs";
import { createTestDatabase } from "../../tools/test-database.mjs";

process.env.DATABASE_URL = await createTestDatabase("looks");
process.env.SERRIAN_ASSET_ROOT = path.join(root, ".local/test-storage/looks-test");
const { db, pool } = await import("@/db");
const looks = await import("@/features/appearances/appearance-service"), { presentLook, lookInForm } = await import("@/features/appearances/present-look"), { sheetFigure } = await import("@/features/appearances/sheet-figure");
const { spriteLayersForDirection, visibleSpriteLayers } = await import("@/features/appearances/sprite-artwork"), { bundledSpriteAssets, bundledSpriteAsset } = await import("@/features/appearances/bundled-sprite-artwork");
const { withWorldRequestAuthority } = await import("@/features/worlds/world-authorization-context");
type Subject = Parameters<typeof looks.readAppearance>[1];
type Ref = { collectionId: string; collectionVersion: number; assetId: string; assetVersion: number };

const rows = async <T = Record<string, unknown>,>(text: string, values: unknown[] = []) => (await pool.query(text, values)).rows as T[];
const insert = async (table: string, values: Record<string, unknown>) => (await rows<{ id: number }>(
  `insert into ${table} (${Object.keys(values)}) values (${Object.keys(values).map((_, i) => "$" + (i + 1))}) returning *`, Object.values(values)))[0].id;
const as = <T,>(userId: string, run: () => Promise<T>) => withWorldRequestAuthority({ userId, sessionId: "session-" + userId, proof: null, review: false, operationId: randomUUID(), reads: new Map() }, run);
const look = (subject: Subject, user = "admin") => as(user, () => looks.readAppearance(user, subject));
const save = (subject: Subject, revision: number, document: unknown, user = "admin") => as(user, () => db.transaction(tx => looks.saveAppearance(tx, user, subject, revision, document)));
const official = `is_system_canon=true, canon_marked_by_user_id='admin', canon_marked_at=now()`;
/** The official record with this name. A new database has other names for some of them, so what is missing is made here. */
async function record(table: "races" | "items", name: string) {
  const [found] = await rows<{ id: number }>(`select id from ${table} where name=$1 and created_by_user_id is null order by id limit 1`, [name]);
  const id = found?.id ?? await insert(table, { name, ...(table === "items" ? { canonical_id: "TEST-" + name.toUpperCase(), catalog_scope: "equipment", equipment_group: "general", record_type: "gear", family: "Gear", category: "Gear", price_basis: "each" } : {}) });
  await rows(`update ${table} set ${official} where id=$1`, [id]);
  return id;
}
const race = (name: string) => record("races", name), item = (name: string) => record("items", name);
const names = (layers: readonly { name: string }[] | null) => layers?.map(({ name }) => name);

let campaign = 0;
async function character(name: string, raceId: number, sex = "") {
  const id = await insert("campaign_character", { campaign_id: campaign, player_user_id: "ann", name, is_npc: false });
  await insert("campaign_character_profile", { character_id: id, race_id: raceId, sex });
  for (const key of ["STR", "DEX", "CON", "INT", "WIS", "CHR"]) await insert("campaign_character_attribute", { character_id: id, attribute_key: key, value: 25 });
  return { kind: "character" as const, id };
}
async function equip(id: number, name: string, state: "worn" | "wielded" | "equipped") {
  const itemId = await item(name);
  await insert("campaign_character_item", { character_id: id, item_id: itemId, quantity: 1, unit_cost_credits: 0 });
  await insert("campaign_character_item_equipment_state", { character_id: id, item_id: itemId, state, quantity: 1 });
}
/** Everybody at the table sees this on the map. */
const onMap = (id: number) => db.transaction(tx => looks.liveAppearance(tx, "ann", id));

before(async () => {
  for (const [id, ...roles] of [["admin", "admin", "god", "player"], ["god", "god", "player"], ["ann", "player"]]) {
    await rows(`insert into "user" (id, name, email, username, display_username) values ($1,$1,$2,$1,$1)`, [id, id + "@example.test"]);
    await rows("insert into session (id, expires_at, token, updated_at, user_id) values ($1, now() + interval '1 day', $1, now(), $2)", ["session-" + id, id]);
    for (const role of roles) await insert("user_role", { user_id: id, role });
  }
  campaign = await insert("campaign", { name: "Harbor", created_by_user_id: "god", attribute_points: 150, skill_points: 50, max_starting_skill: 25,
    points_to_unlock_next_tier: 25, max_points_in_skill: 100, starting_credit_amount: 100, currency_system: "Credits", fate_point_method: "Assigned", assigned_fate_points: 1 });
  for (const id of ["god", "ann"]) await insert("campaign_player", { campaign_id: campaign, user_id: id, is_npc_controller: id === "god" });
});
after(async () => { await pool.end(); rmSync(process.env.SERRIAN_ASSET_ROOT!, { recursive: true, force: true }); });

test("a Race shows its man and its woman without anything saved, and lists show its picture", async () => {
  const id = await race("Dark Elf"), shown = await look({ kind: "race", id });
  assert.equal(shown.document, null);
  assert.deepEqual(shown.foundation!.looks.map(({ name, sex }) => [name, sex]), [["Man", "m"], ["Woman", "f"]]);
  assert.deepEqual(shown.looks.filter(({ sprite }) => sprite.kind === "body").map(({ name }) => name), ["Dark Elf, man", "Dark Elf, woman"]);
  // Clothes belong to a Character.
  assert.ok(shown.looks.every(({ sprite }) => sprite.kind === "body" || sprite.kind === "layer" && ["hair", "facial-hair"].includes(sprite.component)));
  const [picture] = await as("ann", () => looks.raceIllustrations("ann", [id]));
  assert.equal(picture.src, "/art/races/dark-elf-m-look.webp");
  // A Race that somebody made has no picture by itself, even with this name.
  const own = await insert("races", { name: "Dark Elf", created_by_user_id: "god" });
  assert.deepEqual(await as("god", () => looks.raceIllustrations("god", [own])), []); assert.equal((await look({ kind: "race", id: own }, "god")).foundation, null);
});

test("a Character starts as their Race and sex, in plain clothes, and keeps what they choose", async () => {
  const subject = await character("Ilva", await race("Dark Elf"), "female"), first = await look(subject, "ann");
  const layers = presentLook(first)!;
  assert.equal(layers.find(({ sprite }) => sprite.kind === "body")!.name, "Dark Elf, woman");
  for (const piece of ["Linen shirt", "Trousers", "Boots"]) assert.ok(names(layers)!.includes(piece), piece);
  assert.deepEqual((await onMap(subject.id))!.layers.map(({ ref }) => ref.assetId), layers.map(({ ref }) => ref.assetId));
  const man = first.foundation!.looks[0].look;
  assert.equal(await save(subject, 0, { version: 1, primary: { kind: "modular", body: man.body, components: [] }, forms: [] }, "ann"), 1);
  assert.deepEqual(names(presentLook(await look(subject, "ann"))), ["Dark Elf, man"]);
  // The body of another Race stays with that Race, even if it has the same shape.
  const other = (await look({ kind: "race", id: await race("Elf") })).foundation!.looks[0].look.body;
  await assert.rejects(save(subject, 1, { version: 1, primary: { kind: "modular", body: other, components: [] }, forms: [] }, "ann"), /another Race/);
});

test("what somebody wears and holds shows by itself, on the sheet, on the map and on paper", async () => {
  const subject = await character("Bram", await race("Human"), "male");
  const plain = presentLook(await look(subject, "ann"))!;
  for (const [name, state] of [["Steel Helmet", "worn"], ["Chain Shirt", "worn"], ["Longsword", "wielded"], ["Hand Axe", "wielded"]] as const) await equip(subject.id, name, state);
  const shown = await look(subject, "ann"), layers = presentLook(shown)!;
  assert.deepEqual(layers.slice(plain.length).map(({ name, held, sprite }) => [name, held ?? (sprite.kind === "layer" && sprite.equipment?.slot)]).sort(), [["Chain Shirt", "torso"], ["Hand Axe", "right"], ["Longsword", "left"], ["Steel Helmet", "head"]]);
  // A helmet hides the hair, and the sword goes behind somebody who turns away.
  assert.ok(!names(visibleSpriteLayers(layers, "south"))!.some(name => /hair|bob|mohawk|tied/i.test(name)));
  assert.equal(spriteLayersForDirection(layers, "north")[0].sprite.kind, "layer");
  assert.deepEqual((await onMap(subject.id))!.layers.map(({ name }) => name), names(layers));
  const figure = sheetFigure(layers)!;
  assert.equal(figure.hits!.length, 10); assert.ok(figure.pictures.some(({ src, flip }) => flip && src.startsWith("/art/held/")), "the second weapon is in the left hand");
  const print = (await as("ann", () => looks.readPrintableFigure("ann", subject.id)))!, { width, height } = await sharp(print.image).metadata();
  assert.deepEqual([print.width, print.height, print.hits!.length], [width, height, 10]);
  for (const [x, y] of print.hits!) assert.ok(x > 0 && x < width && y > 0 && y < height);
  await rows("delete from campaign_character_item_equipment_state where character_id=$1", [subject.id]);
  assert.deepEqual(names(presentLook(await look(subject, "ann"))), names(plain));
});

test("an Item shows its picture, and how it looks on a man and on a woman", async () => {
  const shown = await look({ kind: "item", id: await item("Longsword") });
  assert.deepEqual(shown.worn.map(({ name, layers }) => [name, layers.at(-1)!.name, layers.at(-1)!.held]), [["Man", "Longsword", "right"], ["Woman", "Longsword", "right"]]);
  assert.equal(shown.picture!.src, "/art/items/ITEM-0104.webp");
});

test("somebody in another form looks like that form on the map, and like themselves again afterwards", async () => {
  const raceId = await race("Shift-Folk (Lupine)"), key = "530f7cfff8167a1255b7146683dfab91"; // Wolf Form
  const form = await insert("race_forms", { race_id: raceId, key, name: "Wolf Form", sort_order: 1 });
  const subject = await character("Rook", raceId, "male"), usual = names((await onMap(subject.id))!.layers);
  const shown = await look(subject, "ann");
  assert.deepEqual(names(lookInForm(shown, key)), ["Wolf Form"]); assert.equal(shown.activeForm, null); assert.deepEqual(names(presentLook(shown)), usual);
  const request = await insert("form_transition_request", { character_id: subject.id, campaign_id: campaign, actor_user_id: "ann", idempotency_key: "looks-1", request_hash: "x", operation: "enter", status: "pending", evidence: "{}" });
  const event = await insert("form_transition_event", { request_id: request, character_id: subject.id, campaign_id: campaign, operation: "enter", owner_kind: "race", source_race_id: raceId, race_form_id: form, form_key: key, source_hash: "x", evidence: "{}" });
  await rows("insert into campaign_character_active_form (character_id, entry_event_id) values ($1,$2)", [subject.id, event]);
  assert.deepEqual(names((await onMap(subject.id))!.layers), ["Wolf Form"]);
  assert.deepEqual(names(presentLook(await look(subject, "ann"))), ["Wolf Form"]);
  await rows("delete from campaign_character_active_form where character_id=$1", [subject.id]);
  assert.deepEqual(names((await onMap(subject.id))!.layers), usual);
});

test("a saved look whose artwork is gone shows the new artwork, and what was uploaded or chosen besides stays", async () => {
  // These came with the site before, and the database still knows them.
  const gone = (await rows<Ref>(`select collection_id "collectionId", collection_version "collectionVersion", asset_id "assetId", version "assetVersion" from sprite_bundled_asset order by asset_id`)).filter(ref => !bundledSpriteAsset(ref));
  assert.ok(gone.length > 100);
  const old = async (subject: Subject, document: unknown, refs: readonly Ref[]) => {
    const id = randomUUID();
    await rows(`insert into sprite_appearance_target (id, ${subject.kind}_id, revision) values ($1,$2,1)`, [id, subject.id]);
    await rows("insert into sprite_appearance_version (target_id, revision, document, author_id) values ($1,1,$2,'admin')", [id, document]);
    for (const ref of refs) await insertPin(id, ref);
  };
  const insertPin = (id: string, ref: Ref) => rows("insert into sprite_appearance_pin (target_id, revision, collection_id, collection_version, asset_id, asset_version, bundled_asset_id) values ($1,1,$2,$3,$4,$5,$4)", [id, ref.collectionId, ref.collectionVersion, ref.assetId, ref.assetVersion]);
  const [{ id: wolf }] = await rows<{ id: number }>(`update creatures set ${official} where id=(select min(id) from creatures where canonical_name='Wolf') returning id`);
  await old({ kind: "creature", id: wolf }, { version: 1, primary: { kind: "complete", artwork: gone[0] }, forms: [] }, [gone[0]]);
  assert.deepEqual(names(presentLook(await look({ kind: "creature", id: wolf }))), ["Wolf"]);
  assert.equal((await as("admin", () => db.transaction(tx => looks.castAppearance(tx, "admin", { id: null, creatureId: wolf }))))!.layers[0].name, "Wolf");

  const sword = await item("Longsword");
  await old({ kind: "item", id: sword }, { version: 1, variants: [gone[1]] }, [gone[1]]);
  assert.deepEqual((await look({ kind: "item", id: sword })).document, { version: 1, variants: [] });
  const hero = await character("Cael", await race("Human"), "male"); await equip(hero.id, "Longsword", "wielded");
  assert.ok(names(presentLook(await look(hero, "ann")))!.includes("Longsword"));
  const starting = names(presentLook(await look(await character("Dara", await race("Human"), "male"), "ann")))!;
  const aged = await character("Edda", await race("Human"), "male");
  await old(aged, { version: 1, primary: { kind: "modular", body: gone[2], components: [gone[3]] }, forms: [] }, [gone[2], gone[3]]);
  assert.deepEqual(names(presentLook(await look(aged, "ann"))), starting);

  // A Race from that time had one starting look without a name, and a shared build.
  const orc = await race("Orc"), before = { version: 1, bodyFamily: "orcish", build: "broad-build", defaultBody: gone[4], defaultComponents: [gone[5]], optionalComponents: ["hair"], forms: [] };
  await old({ kind: "race", id: orc }, before, [gone[4], gone[5]]);
  const shown = await look({ kind: "race", id: orc });
  assert.deepEqual(shown.foundation!.looks.map(({ name }) => name), ["Man", "Woman"]); assert.equal(shown.foundation!.bodyFamily, "orc");
  // It can be saved as it is shown, and then it is a Race like any other.
  assert.equal(await save({ kind: "race", id: orc }, 1, shown.document), 2);
  assert.deepEqual((await look({ kind: "race", id: orc })).foundation!.looks.map(({ name }) => name), ["Man", "Woman"]);
});

test("a Race keeps its own bodies and names, and its Characters follow them", async () => {
  const id = await race("Gnome"), subject = { kind: "race" as const, id }, { foundation } = await look(subject);
  const tinker = (await look({ kind: "race", id: await race("Tinker Gnome") })).foundation!;
  const looksNow = [{ ...foundation!.looks[1], name: "Ferrier" }, { name: "Tinkerer", look: tinker.looks[0].look }];
  assert.equal(await save(subject, 0, { ...foundation, looks: looksNow }), 1);
  const shown = await look(await character("Fenn", id, "male"), "ann");
  assert.deepEqual(shown.foundation!.looks.map(({ name }) => name), ["Ferrier", "Tinkerer"]);
  // Nobody fits a man now, so the first look is used.
  assert.equal(presentLook(shown)!.find(({ sprite }) => sprite.kind === "body")!.name, "Gnome, woman");
  await assert.rejects(save(subject, 1, { ...foundation, looks: [{ name: "Giant", look: (await look({ kind: "race", id: await race("Human") })).foundation!.looks[0].look }] }), /body family/);
  await assert.rejects(save(subject, 1, { ...foundation }, "ann"), /permission|unavailable/);
});

test("every figure of the site is known to the library, and saving one makes it known to the database", async () => {
  const before = (await rows("select 1 from sprite_bundled_asset")).length;
  assert.ok(bundledSpriteAssets.length > 400);
  const subject = await character("Gale", await race("Elf"), "male"), { foundation } = await look(subject, "ann");
  await save(subject, 0, { version: 1, primary: foundation!.looks[0].look, forms: [] }, "ann");
  assert.ok((await rows("select 1 from sprite_bundled_asset")).length > before);
});

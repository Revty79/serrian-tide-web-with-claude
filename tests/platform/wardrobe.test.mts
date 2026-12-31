// Dressing a Character against a real database: what is saved, what is refused,
// and that the sheet, the map and the printed page all show the same figure.
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { after, before, test } from "node:test";
import sharp from "sharp";
import { root } from "../../tools/lib/database.mjs";
import { createTestDatabase } from "../../tools/test-database.mjs";

process.env.DATABASE_URL = await createTestDatabase("wardrobe");
process.env.SERRIAN_ASSET_ROOT = path.join(root, ".local/test-storage/wardrobe-test");
const { db, pool } = await import("@/db");
const library = await import("@/features/worlds/artwork-library-service"), looks = await import("@/features/appearances/appearance-service");
const { librarySpriteImage, listSpriteArtwork } = await import("@/features/appearances/sprite-library-service");
const { drawPoses } = await import("@/features/appearances/sprite-render"), { dyePixels } = await import("@/features/appearances/sprite-dyes");
const { costume, renderPose } = await import("@/features/tabletop-map/costume"), { storyboard } = await import("@/features/tabletop-map/motion-sheet");
const { resolveSpriteComposition, spriteReferenceKey } = await import("@/features/appearances/sprite-appearance");
const { withWorldRequestAuthority } = await import("@/features/worlds/world-authorization-context");
const { readActiveHealthInTransaction } = await import("@/features/active-state/active-health-service");
const { wardrobeFixture } = await import("../fixtures/wardrobe"), { oldLooks } = await import("../fixtures/old-looks");
type Document = import("@/features/appearances/sprite-appearance").SpriteAppearanceSet;
type Dyes = Extract<NonNullable<Document["primary"]>, { kind: "modular" }>["dyes"];

const rows = async <T = Record<string, unknown>,>(text: string, values: unknown[] = []) => (await pool.query(text, values)).rows as T[];
const insert = async (table: string, values: Record<string, unknown>) => (await rows<{ id: number }>(
  `insert into ${table} (${Object.keys(values)}) values (${Object.keys(values).map((_, i) => "$" + (i + 1))}) returning *`, Object.values(values)))[0].id;
const as = <T,>(userId: string, run: () => Promise<T>) => withWorldRequestAuthority({ userId, sessionId: "session-" + userId, proof: null, review: false, operationId: randomUUID(), reads: new Map() }, run);

const wardrobe = await wardrobeFixture(), art = wardrobe.artworks;
let campaign = 0, ann = 0, race = 0;
const subject = () => ({ kind: "character" as const, id: ann });
const wear = (keys: string[], dyes?: Dyes): Document => ({ version: 1, forms: [], primary: { kind: "modular", body: art.body.ref, components: keys.map(key => art[key].ref), ...(dyes ? { dyes } : {}) } });
const save = (user: string, revision: number, document: unknown) => as(user, () => db.transaction(tx => looks.saveAppearance(tx, user, subject(), revision, document)));
const show = () => as("ann", () => looks.readAppearance("ann", subject()));
const pixels = async (image: Buffer) => sharp(image).ensureAlpha().raw().toBuffer();
async function publish(fixture: Awaited<ReturnType<typeof wardrobeFixture>>, official: boolean, user: string) {
  const preview = await as(user, () => library.previewArtworkImport(user, randomUUID(), fixture.manifest, fixture.files, official, true));
  const { id } = await as(user, () => library.changeArtwork(user, { action: "commit", requestId: randomUUID(), previewId: preview.id, manifest: preview.stage!.manifest })) as { id: string };
  if (official) await as(user, () => library.changeArtwork(user, { action: "publish", requestId: randomUUID(), collectionId: id, revision: 1, version: 1, reviewedLicense: true }));
}

before(async () => {
  for (const [id, ...roles] of [["admin", "admin", "god", "player"], ["god", "god", "player"], ["ann", "player"], ["bob", "player"]]) {
    await rows(`insert into "user" (id, name, email, username, display_username) values ($1,$1,$2,$1,$1)`, [id, id + "@example.test"]);
    await rows("insert into session (id, expires_at, token, updated_at, user_id) values ($1, now() + interval '1 day', $1, now(), $2)", ["session-" + id, id]);
    for (const role of roles) await insert("user_role", { user_id: id, role });
  }
  campaign = await insert("campaign", { name: "Harbor", created_by_user_id: "god", attribute_points: 150, skill_points: 50, max_starting_skill: 25,
    points_to_unlock_next_tier: 25, max_points_in_skill: 100, starting_credit_amount: 100, currency_system: "Credits", fate_point_method: "Assigned", assigned_fate_points: 1 });
  for (const id of ["god", "ann", "bob"]) await insert("campaign_player", { campaign_id: campaign, user_id: id, is_npc_controller: id === "god" });
  [{ id: race }] = await rows<{ id: number }>("update races set is_system_canon=true, canon_marked_by_user_id='admin', canon_marked_at=now() where id=(select min(id) from races where name='Changeling') returning id");
  ann = await insert("campaign_character", { campaign_id: campaign, player_user_id: "ann", name: "Ann", is_npc: false });
  await insert("campaign_character_profile", { character_id: ann, race_id: race });
  for (const key of ["STR", "DEX", "CON", "INT", "WIS", "CHR"]) await insert("campaign_character_attribute", { character_id: ann, attribute_key: key, value: 25 });
  await publish(wardrobe, true, "admin");
});
after(async () => { await pool.end(); rmSync(process.env.SERRIAN_ASSET_ROOT!, { recursive: true, force: true }); });

const outfit = ["shirt", "trousers", "boots", "belt", "cloak", "long-hair", "beard", "eyes", "brows", "gloves"];
const dyes: Dyes = { body: "bronze", clothing: "crimson", legwear: "charcoal", footwear: "russet", belt: "black", outerwear: "forest", hair: "copper", eyes: "green", gloves: "tan" };

test("the shared drawing code draws every older look as it was before", async () => {
  const before = JSON.parse(readFileSync("tests/fixtures/old-looks.json", "utf8")) as Record<string, string>;
  const { looks: old, artworks } = await oldLooks();
  for (const { name, appearance, gear } of old) {
    const { sheet, frames } = storyboard([...resolveSpriteComposition(appearance, artworks), ...gear]);
    const image = await pixels(await drawPoses(frames, sheet.columns, sheet.pixels));
    assert.equal(createHash("sha256").update(JSON.stringify(sheet)).update(image).digest("hex"), before[name], name);
  }
});

test("a Character wears a whole outfit in chosen colours, and it comes back the same", async () => {
  assert.equal(await save("ann", 0, wear(outfit, dyes)), 1);
  const saved = await show();
  assert.deepEqual(saved.document, wear(outfit, dyes));
  // The parts behind the body and the short hair are kept with the pieces.
  assert.equal(saved.assets.length, 1 + outfit.length + 3);
  const shirt = await pixels(await as("ann", () => looks.readAppearanceImage("ann", subject(), 1, art.shirt.ref, "crimson")));
  const expected = await pixels(wardrobe.image("shirt"));
  dyePixels(expected, "cloth", "crimson");
  assert.ok(shirt.equals(expected));
  assert.ok((await pixels(await as("ann", () => looks.readAppearanceImage("ann", subject(), 1, art.shirt.ref)))).equals(await pixels(wardrobe.image("shirt"))));
});

test("the map, the printed page and the small picture show that same figure", async () => {
  const { document, assets } = await show(), layers = resolveSpriteComposition((document as Document).primary!, new Map(assets.map(asset => [spriteReferenceKey(asset.ref), asset])));
  const { frames } = storyboard(layers), full = await drawPoses([frames[0]], 1, 256);
  const pose = await db.transaction(tx => costume(tx, ann, { owner: "ann", facing: "south" } as never, "table"));
  assert.ok(pose);
  assert.deepEqual([pose.sheet.pixels, pose.sheet.smooth, pose.sheet.anchors[0]], [128, true, [.5, .875]]);
  const small = await drawPoses([frames[0]], 1, 128);
  assert.ok((await pixels(await sharp(await renderPose(pose)).extract({ left: 0, top: 0, width: 128, height: 128 }).png().toBuffer())).equals(await pixels(small)));
  assert.ok((await pixels(await as("ann", () => looks.readSmallFigure("ann", subject())))).equals(await pixels(small)));
  const print = await as("ann", () => looks.readPrintableSprite("ann", ann)), { width, height } = await sharp(print!).metadata();
  assert.ok((await pixels(print!)).equals(await pixels(await sharp(full).trim({ background: "#00000000", threshold: 0 }).png().toBuffer())), `print is ${width} by ${height}`);
});

test("real armor and boots go over the clothes, and the clothes are still there afterwards", async () => {
  const [{ id: item }] = await rows<{ id: number }>("select id from items where catalog_scope='equipment' and archived_at is null order by id limit 1");
  await as("admin", () => db.transaction(tx => looks.saveAppearance(tx, "admin", { kind: "item", id: item }, 0, { version: 1, variants: [art["gear-cuirass"].ref, art["gear-greaves"].ref] })));
  const health = () => db.transaction(tx => readActiveHealthInTransaction(tx, ann, "race")), before = await health();
  await insert("campaign_character_item", { character_id: ann, item_id: item, quantity: 1, unit_cost_credits: 0 });
  await insert("campaign_character_item_equipment_state", { character_id: ann, item_id: item, state: "worn", quantity: 1 });
  const worn = await show();
  assert.deepEqual(worn.equipped.map(entry => entry.artwork.map(asset => asset.name)), [["Placeholder gear cuirass", "Placeholder gear greaves"]]);
  assert.deepEqual(worn.document, wear(outfit, dyes));
  const order = (await db.transaction(tx => costume(tx, ann, { owner: "ann", facing: "south" } as never, "table")));
  assert.ok(order);
  const names = order.frames[0].map(({ ref }) => Object.keys(art).find(key => art[key].ref.assetId === ref.assetId));
  assert.deepEqual(names, ["long-hair.back", "cloak.back", "body", "eyes", "brows", "trousers", "gear-greaves", "shirt", "gear-cuirass", "belt", "gloves", "cloak", "long-hair", "beard"]);
  assert.deepEqual(await health(), before, "clothes and their pictures change no rule");
  await rows("delete from campaign_character_item_equipment_state where character_id=$1", [ann]);
  assert.deepEqual((await show()).equipped, []);
  assert.deepEqual((await show()).document, wear(outfit, dyes));
});

test("clothes never add items, protection or weight", async () => {
  const [{ items }] = await rows<{ items: number }>("select count(*)::int items from campaign_character_item where character_id=$1", [ann]);
  assert.equal(items, 1);
  assert.equal(await save("ann", 1, wear(["robe", "hat"])), 2);
  assert.equal((await rows<{ items: number }>("select count(*)::int items from campaign_character_item where character_id=$1", [ann]))[0].items, items);
});

test("the server refuses colours, pieces and people that don't belong", async () => {
  await assert.rejects(save("ann", 2, wear(["shirt"], { clothing: "umber" })), /colour that this piece can take/);
  await assert.rejects(save("ann", 2, { ...wear(["shirt"]), primary: { ...wear(["shirt"]).primary, dyes: { clothing: "hotpink" } } }));
  await assert.rejects(save("ann", 2, wear(["elf-ears"])), /another Race/);
  await assert.rejects(save("ann", 2, wear(["shirt", "robe"])), /one permitted/);
  await assert.rejects(save("ann", 2, wear(["cloak.back"])), /part of another piece/);
  await assert.rejects(save("ann", 2, wear(["gear-sword"])), /Equip this item/);
  await assert.rejects(save("bob", 2, wear(["shirt"])), /unavailable to your account/);
  await assert.rejects(as("bob", () => looks.readAppearanceImage("bob", subject(), 2, art.robe.ref, "crimson")), /unavailable to your account/);
  await assert.rejects(as("bob", () => looks.readSmallFigure("bob", subject())), /unavailable to your account/);
  await assert.rejects(as("ann", () => librarySpriteImage("ann", art.shirt.ref, { dye: "steel", small: false })), /colour that this piece can take/);
  const mine = await wardrobeFixture({ seed: "somebody else's", size: 64 });
  await publish(mine, false, "god");
  await assert.rejects(save("ann", 2, { version: 1, forms: [], primary: { kind: "modular", body: mine.artworks.body.ref, components: [] } }), /unavailable/);
  assert.equal((await show()).revision, 2, "a refused look changes nothing");
});

test("the choosers list whole pieces with small pictures, and only for this body", async () => {
  const list = (component?: "outerwear") => as("ann", () => listSpriteArtwork("ann", { families: ["humanoid", "standard-build"], kind: "layer", component, alignment: art.body.sprite.alignment, search: "", offset: 0 }));
  const [cloak, ...others] = (await list("outerwear")).assets;
  assert.deepEqual([cloak.name, cloak.pictures.map(picture => picture.name), others.length], ["Placeholder cloak", ["Placeholder cloak back"], 0]);
  assert.ok((await list()).assets.every(asset => asset.sprite.kind === "layer" && !asset.sprite.picture));
  const small = await sharp(await as("ann", () => librarySpriteImage("ann", art.cloak.ref, { dye: "forest", small: true }))).metadata();
  assert.deepEqual([small.width, small.height], [128, 128]);
});

test("a look saved before the wardrobe still opens and saves", async () => {
  const [old] = await rows<{ collection_id: string; collection_version: number; asset_id: string; version: number }>("select * from sprite_bundled_asset where asset_id=$1",
    [(JSON.parse(readFileSync("data/sprites/movement-v1/manifest.json", "utf8")).assets as { id: string; name: string }[]).find(asset => asset.name === "Feminine, athletic")!.id]);
  const body = { collectionId: old.collection_id, collectionVersion: old.collection_version, assetId: old.asset_id, assetVersion: old.version };
  assert.equal(await save("ann", 2, { version: 1, forms: [], primary: { kind: "modular", body, components: [] } }), 3);
  assert.deepEqual((await show()).document, { version: 1, forms: [], primary: { kind: "modular", body, components: [] } });
});

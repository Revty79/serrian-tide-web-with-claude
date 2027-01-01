import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import sharp from "sharp";

import { matchRecord, planPictures } from "../../tools/lib/art.mjs";
import creatures from "../../data/art/creatures.json";
import held from "../../data/art/held.json";
import items from "../../data/art/items.json";
import forms from "../../data/art/race-forms.json";
import races from "../../data/art/races.json";
import shapes from "../../data/art/shapes.json";
import wardrobe from "../../data/art/wardrobe.json";
import worn from "../../data/art/worn.json";
import { bundledSprite, bundledSpriteAsset, bundledSpriteAssets, bundledSpriteImage, bundledSpriteReference, readBundledSpriteImage } from "@/features/appearances/bundled-sprite-artwork";
import { sheetFigure } from "@/features/appearances/sheet-figure";
import { siteCreature, siteForm, siteItemPicture, sitePeople, siteRace } from "@/features/appearances/site-art";
import { spriteExample } from "@/features/appearances/site-examples";
import { readSiteImage, siteBody, siteHeldGear, sitePiece, siteRaceLooks, siteRaceNames, siteWornGear } from "@/features/appearances/site-figures";
import { spriteLayersForDirection, standardSpriteClips } from "@/features/appearances/sprite-artwork";
import { fitsBody, type ResolvedSpriteArtwork } from "@/features/appearances/sprite-appearance";
import { spriteWorkshopExamples } from "@/features/appearances/sprite-workshop-examples";
import { artworkPackage } from "@/features/map-rendering/artwork-package";
import { readArtworkZip } from "@/features/worlds/artwork-zip";

const own = { canonicalId: "ITEM-9999", name: "Backpack", isSystemCanon: false, createdByUserId: "someone" };
const src = "/art/items/ITEM-0001.webp";
const sha256 = (file: string) => createHash("sha256").update(readFileSync(file)).digest("hex");
const alignments = Object.keys(shapes);
type Piece = { map?: { sha256: string }; mapBack?: { sha256: string }; sheet?: boolean; sheetBack?: boolean };
type Worn = { use: string; mapBack?: string[]; sheetBack?: string[] };

test("every listed picture is there, and every picture is listed", () => {
  assert.deepEqual(readdirSync("public/art/items").sort(), Object.keys(items).map((key) => key + ".webp").sort());
  assert.equal(new Set(Object.values(items)).size, Object.keys(items).length);
  for (const key of Object.keys(items).slice(0, 20)) assert.equal(readFileSync(`public/art/items/${key}.webp`).subarray(8, 12).toString(), "WEBP");
});

test("every Creature and Race form has its figure and its portrait", async () => {
  for (const [folder, list] of [["creatures", creatures], ["forms", forms]] as const) {
    assert.deepEqual(readdirSync(`public/art/${folder}`).sort(), Object.keys(list).flatMap(key => [key + ".png", key + ".webp"]).sort());
    for (const [key, { sha256 }] of Object.entries(list)) assert.equal(createHash("sha256").update(readFileSync(`public/art/${folder}/${key}.png`)).digest("hex"), sha256, key);
  }
  assert.deepEqual([Object.keys(creatures).length, Object.keys(forms).length], [169, 15]);
  for (const key of Object.keys(forms)) assert.ok(siteForm(key), key);
});

test("every Race has a man and a woman, and every picture they need", () => {
  assert.equal(Object.keys(races).length, 42);
  assert.deepEqual(readdirSync("public/art/races").sort(), Object.keys(races).flatMap(key => ["m", "f"].flatMap(sex => [".png", ".webp", "-hand.webp", "-look.webp"].map(end => `${key}-${sex}${end}`))).sort());
  for (const [key, name] of siteRaceNames) for (const { sex, body, parts } of siteRaceLooks(key)) {
    assert.equal(sha256(`public/art/races/${key}-${sex}.png`), races[key as keyof typeof races][sex].sha256, key);
    assert.ok(parts.every(part => fitsBody(bundledSprite(part), bundledSprite(body))), name);
  }
  // Naga Orang have no hair, and nobody else is bald without a reason.
  assert.deepEqual([...new Set(siteRaceNames.filter(([key]) => siteRaceLooks(key).every(({ parts }) => !parts.length)).map(([key]) => races[key as keyof typeof races].shape))], ["naga"]);
});

test("hair, clothes and gear are there for every body shape, and fit it", async () => {
  assert.equal(alignments.length, 12);
  const wanted = (entries: string[]) => entries.sort();
  assert.deepEqual(wanted(readdirSync("public/art/wardrobe", { recursive: true, encoding: "utf8" }).filter(file => file.includes(".")).map(file => file.replaceAll("\\", "/"))),
    wanted(Object.entries(wardrobe as Record<string, Piece>).flatMap(([key, { map, mapBack, sheet, sheetBack }]) => [...(map ? [key + ".png"] : []), ...(mapBack ? [key + ".back.png"] : []), ...(sheet ? [key + ".webp"] : []), ...(sheetBack ? [key + ".back.webp"] : [])])));
  for (const [key, { map, mapBack }] of Object.entries(wardrobe as Record<string, Piece>)) {
    if (map) assert.equal(sha256(`public/art/wardrobe/${key}.png`), map.sha256, key);
    if (mapBack) assert.equal(sha256(`public/art/wardrobe/${key}.back.png`), mapBack.sha256, key);
  }
  assert.deepEqual(wanted(readdirSync("public/art/worn", { recursive: true, encoding: "utf8" }).filter(file => file.includes(".")).map(file => file.replaceAll("\\", "/"))),
    wanted(Object.entries(worn as Record<string, Worn>).flatMap(([key, { mapBack, sheetBack }]) => alignments.flatMap(shape => [`${shape}/${key}.png`, `${shape}/${key}.webp`, ...(mapBack?.includes(shape) ? [`${shape}/${key}.back.png`] : []), ...(sheetBack?.includes(shape) ? [`${shape}/${key}.back.webp`] : [])]))));
  assert.deepEqual(readdirSync("public/art/held").sort(), Object.keys(held).flatMap(key => [key + ".png", key + ".webp"]).sort());
  const bodies = new Map(siteRaceNames.flatMap(([key]) => siteRaceLooks(key).map(({ body }) => [body.sprite.alignment, bundledSprite(body)] as const)));
  for (const shape of alignments) {
    const body = bodies.get(shape)!;
    for (const key of Object.keys(worn)) assert.ok(siteWornGear(key, shape, false).every(layer => fitsBody(layer, body)), `${key} on ${shape}`);
    for (const key of Object.keys(held)) assert.ok(fitsBody(siteHeldGear(key, shape, "off-hand")!, body), `${key} in the hand of ${shape}`);
  }
  // The same size as the list says, or the hand would miss the grip.
  for (const [key, { size }] of Object.entries(held)) { const { width, height } = await sharp(`public/art/held/${key}.webp`).metadata(); assert.deepEqual([width, height], size, key); }
});

test("every picture that a figure points to is there", () => {
  const seen = (layers: readonly ResolvedSpriteArtwork[]) => { for (const { src } of sheetFigure(layers)!.pictures) assert.ok(existsSync("public" + src), src); for (const { site } of layers) assert.ok(existsSync("public" + site!.map), site!.map); };
  for (const shape of alignments) {
    const [race] = siteRaceNames.filter(([key]) => races[key as keyof typeof races].shape === shape.slice(0, -2)), { body, parts } = siteRaceLooks(race[0]).find(({ sex }) => shape.endsWith(sex))!;
    for (const key of Object.keys(worn)) seen([body, ...parts].map(bundledSprite).concat(siteWornGear(key, shape, false)));
    seen([bundledSprite(body), siteHeldGear("ITEM-0104", shape, "main-hand")!, siteHeldGear("ITEM-0077", shape, "off-hand")!]);
  }
  for (const asset of bundledSpriteAssets) if (asset.sprite.kind !== "layer") seen([bundledSprite(asset)]);
});

test("gear takes the place of plain clothes of its kind, and armor goes over them", () => {
  const key = (name: string) => Object.entries(worn).find(([, entry]) => entry.name === name)![0];
  const clothed = [siteBody("human", "m")!, ...["short", "linen-shirt", "trousers", "boots"].map(piece => sitePiece("human-m", piece)!)].map(bundledSprite);
  const shown = (gear: ResolvedSpriteArtwork[], direction: "south" | "north" = "south") => spriteLayersForDirection([...clothed, ...gear], direction).map(({ name }) => name);
  assert.deepEqual(shown(siteWornGear(key("Chain Shirt"), "human-m", true)), ["Human, man", "Trousers", "Boots", "Linen shirt", "Chain Shirt", "Short hair"]);
  assert.ok(!shown(siteWornGear(key("Steel Helmet"), "human-m", true)).includes("Short hair"));
  const shirt = Object.entries(worn).find(([, { use }]) => use === "clothing")!;
  assert.ok(!shown(siteWornGear(shirt[0], "human-m", false)).includes("Linen shirt")); assert.ok(shown(siteWornGear(shirt[0], "human-m", true)).includes("Linen shirt"));
  const sword = siteHeldGear("ITEM-0104", "human-m", "main-hand")!;
  assert.equal(shown([sword]).at(-1), "Longsword"); assert.equal(shown([sword], "north")[0], "Longsword");
  // A shape that nobody has gets nothing.
  assert.deepEqual([siteWornGear(key("Chain Shirt"), "giant-m", true), siteHeldGear("ITEM-0104", "giant-m", "main-hand")], [[], null]);
});

test("a Race finds its people by name, and nobody's own Race borrows them", () => {
  const record = { id: 9999, name: "Dark Elf", isSystemCanon: false, createdByUserId: "someone", sourceSystem: null };
  assert.equal(siteRace(record), null);
  for (const known of [{ isSystemCanon: true }, { createdByUserId: null }, { sourceSystem: "serrian-tide-race-sheet" }, { id: races["dark-elf"].id }]) assert.equal(siteRace({ ...record, ...known })!.picture.src, "/art/races/dark-elf-m-look.webp");
  assert.equal(siteRace({ ...record, isSystemCanon: true, name: "Darker Elf" }), null);
  assert.equal(sitePeople.filter(({ picture }) => picture.src.startsWith("/art/races/")).length, 84);
});

test("only pictures of the site can be read, and a changed one is refused", async () => {
  await assert.rejects(readSiteImage("/art/../../.env.local"), /unavailable/); await assert.rejects(readSiteImage("/art/LICENSE.txt"), /unavailable/);
  const { map } = bundledSprite(siteBody("human", "m")!).site!;
  assert.equal((await readSiteImage(map)).length, races.human.m.bytes);
});

test("the packages for artists can be imported, and are not the site's own artwork", async () => {
  for (const [key] of spriteWorkshopExamples) {
    const files = readArtworkZip(await spriteExample(key)), manifest = artworkPackage.parse(JSON.parse(files.get("manifest.json")!.toString()));
    for (const asset of manifest.assets) {
      const bytes = files.get(asset.file.path)!;
      assert.deepEqual([bytes.length, createHash("sha256").update(bytes).digest("hex")], [asset.file.bytes, asset.file.sha256]);
      assert.ok(!bundledSpriteAssets.some(({ id }) => id === asset.id)); assert.ok("sprite" in asset && asset.sprite.clips.length === standardSpriteClips("cardinal-v1").length);
    }
  }
  await assert.rejects(spriteExample("coloration"), /unavailable/);
});

test("a Creature walks as its own figure, with an ID that never changes", async () => {
  const wolf = siteCreature({ canonicalId: "CR-WOLF", name: "Wolf", isSystemCanon: false, createdByUserId: "someone" })!, ref = bundledSpriteReference(wolf.figure);
  assert.equal(wolf.picture.src, "/art/creatures/CR-WOLF.webp");
  // Saved looks remember this ID. Changing how it is made would lose them.
  assert.equal(ref.assetId, "541c7e8c-2943-5111-88dc-75c0a66d1225"); assert.equal(bundledSpriteAsset(ref), wolf.figure);
  assert.deepEqual([wolf.figure.sprite.bodyFamily, wolf.figure.sprite.locomotion, bundledSpriteImage(wolf.figure)], ["quadruped", "quadruped", "/art/creatures/CR-WOLF.png"]);
  assert.equal((await readBundledSpriteImage(ref)).length, creatures["CR-WOLF"].bytes);
  // Somebody's own Creature with a name like that isn't this one.
  assert.equal(siteCreature({ canonicalId: "MINE-1", name: "Wolf", isSystemCanon: false, createdByUserId: "someone" }), null);
});

test("a record gets the site's picture by name, and only when the record is the site's or has the same number", () => {
  assert.equal(siteItemPicture({ ...own, isSystemCanon: true })?.src, src);
  assert.equal(siteItemPicture({ ...own, createdByUserId: null })?.src, src);
  assert.equal(siteItemPicture({ ...own, canonicalId: "ITEM-0001" })?.src, src);
  assert.equal(siteItemPicture(own), null);
  // The same number on another site can be something else.
  assert.equal(siteItemPicture({ ...own, canonicalId: "ITEM-0001", name: "Moon Lamp", isSystemCanon: true }), null);
});

test("bringing in pictures matches the number and the name, then the one official record with that name", () => {
  const record = (id: number, name: string, official = true, archived = false) => ({ id, key: "ITEM-" + id, name, official, archived });
  const records = [record(1, "Rope"), record(2, "Lamp"), record(3, "Lamp", false), record(4, "Torch"), record(5, "Torch"), record(6, "Flag", true, true)];
  const match = (id: number, name: string) => { const { record: found, by, reason } = matchRecord({ id, name }, records); return found ? [found.id, by] : reason; };
  assert.deepEqual([match(1, "Rope"), match(9, "Lamp"), match(3, "Lamp")], [[1, "number and name"], [2, "name"], [3, "number and name"]]);
  assert.deepEqual([match(9, "Torch"), match(1, "Kite"), match(9, "Flag")], ["several records have this name", "no record has this name", "no record has this name"]);
});

test("a picture that isn't the one the index describes is left out", () => {
  const records = [1, 2, 3].map((id) => ({ id, key: "ITEM-" + id, name: "Thing " + id, official: true, archived: false })), bytes = Buffer.from("picture");
  const right = createHash("sha256").update(bytes).digest("hex"), wrong = "0".repeat(64);
  const entry = (id: number, sum: string) => ({ id, name: "Thing " + id, file: id + ".webp", sha256: sum });
  const plan = planPictures([entry(1, wrong), entry(2, right), entry(3, right), entry(4, right)], { records, read: (file: string) => file === "2.webp" ? null : bytes, existing: () => null, place: (found: { key: string }) => found.key });
  assert.deepEqual(plan.add.map(({ target }) => target), ["ITEM-3"]);
  assert.deepEqual(plan.skip.map(({ reason }) => reason), ["the file is not the one the index describes", "the file is missing", "no record has this name"]);
});

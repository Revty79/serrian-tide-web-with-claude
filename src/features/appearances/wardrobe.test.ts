import assert from "node:assert/strict";
import test, { before } from "node:test";
import sharp from "sharp";
import { artworkPackageV3 } from "../map-rendering/artwork-package";
import { mapFramePixels } from "../map-rendering/model";
import { wardrobeFixture, wardrobeGear } from "../../../tests/fixtures/wardrobe";
import { storyboard } from "../tabletop-map/motion-sheet";
import { reviewedRaceFormFamilies } from "./appearance-target";
import { chosenDye, fitsBody, lookForRace, matchingDyes, raceStartingLook, resolveSpriteComposition, spriteAppearance, spriteReferenceKey, type ModularAppearance, type RaceSpriteFoundation, type ResolvedSpriteArtwork, type SpriteAppearance } from "./sprite-appearance";
import { allowedCategories, chooseCategory, raceCategories, spriteCategories, spriteLayersForDirection, type SpriteDirection } from "./sprite-artwork";
import { dyePixels, dyesFor, spriteDyeGroup } from "./sprite-dyes";

let fixture: Awaited<ReturnType<typeof wardrobeFixture>>, art: typeof fixture.artworks, all: Map<string, ResolvedSpriteArtwork>, names: Map<string, string>;
before(async () => {
  fixture = await wardrobeFixture({ size: 64 });
  art = fixture.artworks;
  all = new Map(Object.values(art).map(asset => [spriteReferenceKey(asset.ref), asset]));
  names = new Map(Object.entries(art).map(([key, asset]) => [asset.ref.assetId, key]));
});
const wear = (keys: string[], dyes?: Extract<SpriteAppearance, { kind: "modular" }>["dyes"]): SpriteAppearance => ({ kind: "modular", body: art.body.ref, components: keys.map(key => art[key].ref), ...(dyes ? { dyes } : {}) });
const drawn = (keys: string[], facing: SpriteDirection, gear: readonly string[] = []) =>
  spriteLayersForDirection([...resolveSpriteComposition(wear(keys), all), ...gear.map(key => art[key])], facing).map(layer => names.get(layer.ref.assetId));
const human: RaceSpriteFoundation = { version: 1, bodyFamily: "human", looks: [], optionalComponents: [...spriteCategories], forms: [] };
const outfit = ["cloak", "belt", "beard", "long-hair", "boots", "trousers", "shirt", "gloves", "eyes", "brows"];

test("a whole outfit is worn at once, and gear goes on at the depth of its slot", () => {
  assert.deepEqual(drawn(outfit, "south"), ["long-hair.back", "cloak.back", "body", "eyes", "brows", "trousers", "boots", "shirt", "belt", "gloves", "cloak", "beard", "long-hair"]);
  assert.deepEqual(drawn(outfit, "south", wardrobeGear),
    ["long-hair.back", "cloak.back", "body", "eyes", "brows", "trousers", "gear-greaves", "shirt", "belt", "gear-cuirass", "gloves", "cloak", "beard", "long-hair", "gear-sword"]);
  assert.deepEqual(drawn(outfit, "north", wardrobeGear),
    ["gear-sword", "body", "trousers", "gear-greaves", "shirt", "belt", "gear-cuirass", "gloves", "cloak", "long-hair"]);
});

test("a robe hides the trousers, and a hat shortens or hides hair, without losing the choice", () => {
  assert.deepEqual(drawn(["robe", "trousers"], "south"), ["body", "robe"]);
  assert.deepEqual(drawn(["long-hair", "hat"], "south"), ["body", "long-hair.short", "hat"]);
  assert.deepEqual(drawn(["long-hair", "hood"], "south"), ["body", "hood"]);
  assert.deepEqual(drawn(["long-hair"], "south"), ["long-hair.back", "body", "long-hair"]);
  assert.deepEqual(drawn(["beard", "hat"], "south"), ["body", "beard", "hat"]);
  // Armor that hides the robe shows the trousers again.
  const plate = { ...art["gear-cuirass"], sprite: { ...art["gear-cuirass"].sprite, equipment: { slot: "torso", state: "worn", occludes: ["clothing"] } } } as ResolvedSpriteArtwork;
  assert.deepEqual(spriteLayersForDirection([...resolveSpriteComposition(wear(["robe", "trousers"]), all), plate], "south").map(layer => names.get(layer.ref.assetId)), ["body", "trousers", "gear-cuirass"]);
});

test("a figure wears one piece of each kind, from its own collection, and never real gear", () => {
  assert.throws(() => resolveSpriteComposition(wear(["shirt", "robe"]), all), /one permitted/);
  assert.throws(() => resolveSpriteComposition(wear(["gear-cuirass"]), all), /Equip this item/);
  assert.throws(() => resolveSpriteComposition(wear(["cloak.back"]), all), /part of another piece/);
  assert.throws(() => resolveSpriteComposition(wear(["cloak"]), new Map([...all].filter(([key]) => key !== spriteReferenceKey(art["cloak.back"].ref)))), /unavailable/);
});

test("clothes fit every Race of their shape, and no other", () => {
  assert.equal(resolveSpriteComposition(wear(["shirt", "pointed-ears"]), all, human).length, 3);
  assert.throws(() => resolveSpriteComposition(wear(["shirt"]), all, { ...human, bodyFamily: "orc" }), /body family/);
  const shirt = all.get(spriteReferenceKey(art.shirt.ref))!, forOrcs = { ...shirt, sprite: { ...shirt.sprite, bodyFamily: "orc" } };
  assert.equal(fitsBody(art["gear-cuirass"], art.body), true); assert.equal(fitsBody(forOrcs, art.body), false);
  // What is held has a place in the hand only on a body of the site.
  assert.equal(fitsBody({ ...art["gear-sword"], held: "right" }, art.body), false);
});

test("a new Character starts with the look of their Race that fits their sex", () => {
  const look = (key: string): ModularAppearance => ({ kind: "modular", body: art[key].ref, components: [] }), race = { ...human, looks: [{ name: "Man", sex: "m" as const, look: look("body") }, { name: "Woman", sex: "f" as const, look: look("shirt") }] };
  for (const sex of ["f", "Female", " woman", "W"]) assert.equal(raceStartingLook(race, sex), race.looks[1].look, sex);
  for (const sex of ["", "M", "male", "neither", "unknown"]) assert.equal(raceStartingLook(race, sex), race.looks[0].look, sex);
  assert.equal(raceStartingLook(human, "f"), null); assert.equal(raceStartingLook(null), null);
});

test("another Race of the same shape keeps the hair and clothes, and any other starts anew", () => {
  const body = (n: number) => ({ ...art.body.ref, assetVersion: n }), people = (man: number, woman: number, bodyFamily = "human"): RaceSpriteFoundation => ({ ...human, bodyFamily,
    looks: [{ name: "Man", sex: "m", look: { kind: "modular", body: body(man), components: [] } }, { name: "Woman", sex: "f", look: { kind: "modular", body: body(woman), components: [] } }] });
  const dressed: SpriteAppearance = { kind: "modular", body: body(2), components: [art.shirt.ref], dyes: { clothing: "crimson" } }, from = people(1, 2);
  assert.deepEqual(lookForRace(dressed, from, people(3, 4)), { ...dressed, body: body(4) });
  assert.equal(lookForRace(dressed, from, people(2, 5)), dressed);
  assert.equal(lookForRace(dressed, from, people(3, 4, "orc")), null);
  assert.equal(lookForRace(dressed, from, null), null); assert.equal(lookForRace(null, from, people(3, 4)), null);
  // Somebody's own body isn't one of the Race's, so it stays as long as the shape is the same.
  const own: SpriteAppearance = { ...dressed, body: body(9) };
  assert.equal(lookForRace(own, from, people(3, 4)), own);
});

test("plain Shift-Folk use the same bodies for their forms as the other Shift-Folk", () => {
  assert.deepEqual(reviewedRaceFormFamilies(["33f7dceb9ce4924aacab85954a847aed", "457ca492078d6a5ea29a053905c77ff2", "0595ebec90c4d84654d0271a4d377914", "someone-elses-form"]).map(form => form.bodyFamily), ["quadruped", "bestial", "beast-form"]);
});

test("a Race saved before the new categories allows them with its clothes, skin and hair", () => {
  const saved = { ...human, optionalComponents: ["clothing", "coloration", "hair", "facial-hair"] as typeof human.optionalComponents };
  assert.equal(resolveSpriteComposition(wear(outfit), all, saved).length, 14);
  assert.throws(() => resolveSpriteComposition(wear(["boots"]), all, { ...saved, optionalComponents: ["hair"] }), /one permitted/);
  assert.ok(!raceCategories.includes("legwear") && raceCategories.includes("clothing"));
  assert.ok(!allowedCategories(chooseCategory(human.optionalComponents, "clothing", false)).includes("outerwear"));
  assert.ok(allowedCategories(chooseCategory([], "clothing", true)).includes("outerwear"));
});

test("colours are saved beside the pieces, checked, and shared by skin and hair", () => {
  const dyes = { body: "umber", hair: "copper", outerwear: "forest" };
  const colours = (appearance: SpriteAppearance) => Object.fromEntries(resolveSpriteComposition(appearance, all).map(layer => [names.get(layer.ref.assetId), layer.dye]));
  assert.deepEqual(colours(wear(["cloak", "long-hair", "beard", "brows", "pointed-ears", "shirt"], dyes)), {
    body: "umber", "pointed-ears": "umber", brows: "copper", shirt: "linen", cloak: "forest", "cloak.back": "forest", "long-hair": "copper", "long-hair.back": "copper", "long-hair.short": "copper", beard: "copper",
  });
  assert.equal(colours(wear(["long-hair", "beard"], { hair: "copper", "facial-hair": "white" })).beard, "white");
  assert.equal(chosenDye(art["gear-cuirass"].sprite, dyes), undefined);
  assert.throws(() => resolveSpriteComposition(wear(["shirt"], { clothing: "umber" }), all), /color that this piece can take/);
  assert.throws(() => resolveSpriteComposition(wear(["shirt"], { outerwear: "forest" }), all), /color that this piece can take/);
  assert.equal(spriteAppearance.safeParse(wear(["shirt"], { clothing: "hotpink" })).success, false);
  assert.equal(spriteAppearance.safeParse({ ...wear(["shirt"]), dyes: { shoes: "brown" } }).success, false);
  assert.deepEqual(matchingDyes(wear(["shirt"], dyes), all), wear(["shirt"], { body: "umber" }));
  const plain = wear(["shirt"]);
  assert.equal(matchingDyes(plain, all), plain);
});

test("a dye changes exactly grey pixels by brightness, and nothing else", () => {
  const pixels = Uint8Array.from([0, 0, 0, 255, 128, 128, 128, 90, 255, 255, 255, 255, 128, 128, 129, 255, 77, 77, 77, 0]);
  dyePixels(pixels, "cloth", "crimson");
  const [crimson] = dyesFor("cloth").filter(dye => dye.key === "crimson");
  const [dark, middle, light] = crimson.tones.map(tone => [1, 3, 5].map(at => parseInt(tone.slice(at, at + 2), 16)));
  assert.deepEqual([...pixels], [...dark, 255, ...middle, 90, ...light, 255, 128, 128, 129, 255, 77, 77, 77, 0]);
  assert.throws(() => dyePixels(pixels, "metal", "crimson"), /color from the list/);
  for (const group of spriteDyeGroup.options) for (const { name, tones } of dyesFor(group)) {
    const [a, b, c] = tones.map(tone => [1, 3, 5].reduce((sum, at) => sum + parseInt(tone.slice(at, at + 2), 16), 0));
    assert.ok(name && a < b && b < c, `${group} ${name} goes from dark to light`);
  }
});

test("figures may have 256-pixel poses, map tiles may not, and the map shows them at 128", async () => {
  const large = await wardrobeFixture();
  const { sheet, frames } = storyboard(resolveSpriteComposition({ kind: "modular", body: large.artworks.body.ref, components: [] }, new Map([[spriteReferenceKey(large.artworks.body.ref), large.artworks.body]])));
  assert.deepEqual([sheet.pixels, sheet.smooth, frames[0][0].pixels, sheet.anchors[0]], [128, true, 256, [.5, .875]]);
  assert.equal((await sharp(large.image("cloak")).metadata()).width, 1536);
  assert.throws(() => mapFramePixels(256), /figure/);
});

test("a collection keeps the pictures of one piece together", () => {
  const change = (edit: (sprites: Record<string, { pictures?: unknown; picture?: string; dyeGroup?: string }>, copy: typeof fixture.manifest) => void) => {
    const copy = structuredClone(fixture.manifest);
    edit(Object.fromEntries(copy.assets.map(asset => [names.get(asset.id)!, asset.sprite])) as never, copy);
    return artworkPackageV3.safeParse(copy).success;
  };
  assert.equal(change(() => {}), true);
  assert.equal(change(sprites => { delete sprites.cloak.pictures; }), false);
  assert.equal(change(sprites => { sprites["cloak.back"].dyeGroup = "leather"; }), false);
  assert.equal(change((_, copy) => { copy.assets = copy.assets.filter(asset => names.get(asset.id) !== "cloak.back"); }), false);
  assert.equal(change(sprites => { sprites.boots.picture = "short"; }), false);
});

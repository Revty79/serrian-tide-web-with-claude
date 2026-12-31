import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test, { before } from "node:test";
import sharp from "sharp";
import { artworkPackageV3 } from "../map-rendering/artwork-package";
import { mapFramePixels } from "../map-rendering/model";
import { fingerprint, oldLooks } from "../../../tests/fixtures/old-looks";
import { wardrobeFixture, wardrobeGear } from "../../../tests/fixtures/wardrobe";
import { storyboard } from "../tabletop-map/motion-sheet";
import { reviewedRaceFormFamilies, reviewedRaceSpriteFoundation } from "./appearance-target";
import { raceBodyFamilies } from "./body-builds";
import { chosenDye, matchingDyes, resolveSpriteComposition, spriteAppearance, spriteReferenceKey, type ResolvedSpriteArtwork, type SpriteAppearance } from "./sprite-appearance";
import { allowedCategories, chooseCategory, raceCategories, spriteLayersForDirection, type SpriteDirection } from "./sprite-artwork";
import { dyePixels, dyesFor, spriteDyeGroup } from "./sprite-dyes";

test("every look from before the wardrobe is drawn exactly as it was", async () => {
  const before = JSON.parse(readFileSync("tests/fixtures/old-looks.json", "utf8")) as Record<string, string>;
  const { looks, artworks, sheets } = await oldLooks();
  assert.equal(looks.length, 242);
  assert.deepEqual(looks.map(look => look.name).sort(), Object.keys(before).sort());
  for (const look of looks) assert.equal(await fingerprint(look, artworks, sheets), before[look.name], look.name);
});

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
const human = reviewedRaceSpriteFoundation("Human", null, true)!;
const outfit = ["cloak", "belt", "beard", "long-hair", "boots", "trousers", "shirt", "gloves", "eyes", "brows"];

test("a whole outfit is worn at once, and gear goes on at the depth of its slot", () => {
  assert.deepEqual(drawn(outfit, "south"), ["long-hair.back", "cloak.back", "body", "eyes", "brows", "trousers", "boots", "shirt", "belt", "gloves", "cloak", "long-hair", "beard"]);
  assert.deepEqual(drawn(outfit, "south", wardrobeGear),
    ["long-hair.back", "cloak.back", "body", "eyes", "brows", "trousers", "gear-greaves", "shirt", "gear-cuirass", "belt", "gloves", "cloak", "long-hair", "beard", "gear-sword"]);
  assert.deepEqual(drawn(outfit, "north", wardrobeGear),
    ["gear-sword", "body", "trousers", "gear-greaves", "shirt", "gear-cuirass", "belt", "gloves", "cloak", "long-hair"]);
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

test("Races of one build share clothes, but keep their own ears, and can be an exception", () => {
  const elf = reviewedRaceSpriteFoundation("Dark Elf", null, true)!;
  const builds = Object.fromEntries(["Human", "Changeling", "Shift-Folk (Lupine)", "Wild Elf", "Half-Elf", "Féarai Elf", "Orc", "Half-Orc", "Forge Dwarf", "Tinker Gnome", "Goblin", "Smallfolk", "Blue Naga Orang"]
    .map(name => [name, raceBodyFamilies(reviewedRaceSpriteFoundation(name, null, true)!)[1]]));
  assert.deepEqual(builds, {
    Human: "standard-build", Changeling: "standard-build", "Shift-Folk (Lupine)": "standard-build", "Wild Elf": "standard-build", "Half-Elf": "standard-build", "Féarai Elf": "standard-build",
    Orc: "broad-build", "Half-Orc": "broad-build", "Forge Dwarf": "stocky-build", "Tinker Gnome": "small-build", Goblin: "small-build", Smallfolk: "small-build", "Blue Naga Orang": "draconic-build",
  });
  assert.equal(resolveSpriteComposition(wear(["shirt", "elf-ears"]), all, elf).length, 3);
  assert.throws(() => resolveSpriteComposition(wear(["elf-ears"]), all, human), /another Race/);
  assert.throws(() => resolveSpriteComposition(wear(["shirt"]), all, { ...human, build: null }), /body family/);
  assert.throws(() => resolveSpriteComposition(wear(["shirt"]), all, { ...human, build: "broad-build" }), /body family/);
  assert.equal(resolveSpriteComposition(wear(["shirt"]), all, { ...reviewedRaceSpriteFoundation("Orc", null, true)!, build: "standard-build" }).length, 2);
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
  assert.deepEqual(colours(wear(["cloak", "long-hair", "beard", "brows", "elf-ears", "shirt"], dyes)), {
    body: "umber", "elf-ears": "umber", brows: "copper", shirt: "linen", cloak: "forest", "cloak.back": "forest", "long-hair": "copper", "long-hair.back": "copper", "long-hair.short": "copper", beard: "copper",
  });
  assert.equal(colours(wear(["long-hair", "beard"], { hair: "copper", "facial-hair": "white" })).beard, "white");
  assert.equal(chosenDye(art["gear-cuirass"].sprite, dyes), undefined);
  assert.throws(() => resolveSpriteComposition(wear(["shirt"], { clothing: "umber" }), all), /colour that this piece can take/);
  assert.throws(() => resolveSpriteComposition(wear(["shirt"], { outerwear: "forest" }), all), /colour that this piece can take/);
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
  assert.throws(() => dyePixels(pixels, "metal", "crimson"), /colour from the list/);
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

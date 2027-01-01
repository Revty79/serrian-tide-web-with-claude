import assert from "node:assert/strict";
import test, { before } from "node:test";
import { wardrobeFixture } from "../../../tests/fixtures/wardrobe";
import { artworkPackage, packageSprite } from "../map-rendering/artwork-package";
import { heldPlace, resolveSpriteComposition, spriteAppearanceSet, spriteFrame, spriteReferenceKey, spriteRoom, type ResolvedSpriteArtwork } from "./sprite-appearance";
import { allSpriteDirections, spriteArtwork, spriteClip, spriteLayersForDirection, spriteRegistration, standardSpriteClips } from "./sprite-artwork";
import { spriteImageIssue } from "./sprite-image-validation";

let fixture: Awaited<ReturnType<typeof wardrobeFixture>>, art: typeof fixture.artworks, all: Map<string, ResolvedSpriteArtwork>;
before(async () => { fixture = await wardrobeFixture({ size: 64 }); art = fixture.artworks; all = new Map(Object.values(art).map(asset => [spriteReferenceKey(asset.ref), asset])); });
/** A figure that somebody drew in only two poses, without walking. */
const still = (): ResolvedSpriteArtwork => ({ ...art.body, name: "Drawing", sprite: spriteArtwork.parse({ kind: "complete", bodyFamily: "human", alignment: "drawing", locomotion: "walk", visualWidth: 1, visualHeight: 1,
  clips: [{ direction: "south", motion: "idle", frames: [0], milliseconds: 180 }, { direction: "north", motion: "idle", frames: [8], milliseconds: 180 }, { direction: "north", motion: "move", frames: [10, 9], milliseconds: 140 }] }) });

test("the pieces of a figure are drawn in their order, and only on the body they fit", () => {
  const { body, shirt, "long-hair": hair, robe } = art;
  assert.deepEqual(resolveSpriteComposition({ kind: "modular", body: body.ref, components: [hair.ref, shirt.ref] }, all).filter(({ sprite }) => sprite.kind !== "layer" || !sprite.picture), [
    { ...body, dye: "fair" }, { ...shirt, dye: "linen" }, { ...hair, dye: "brown" }]);
  const other = { ...body, ref: { ...body.ref, assetVersion: 2 }, sprite: { ...body.sprite, alignment: "another-body" } };
  assert.throws(() => resolveSpriteComposition({ kind: "modular", body: other.ref, components: [hair.ref] }, new Map([...all, [spriteReferenceKey(other.ref), other]])), /alignment/);
  assert.throws(() => resolveSpriteComposition({ kind: "modular", body: body.ref, components: [shirt.ref, robe.ref] }, all), /one permitted/);
  assert.throws(() => resolveSpriteComposition({ kind: "complete", artwork: body.ref }, all), /complete sprite/);
});

test("a facial-hair layer can intentionally disappear from behind without accepting broken poses", () => {
  const { body, beard } = art;
  assert.equal(spriteRegistration(beard.sprite, beard), spriteRegistration(body.sprite, body));
  assert.deepEqual(spriteLayersForDirection([body, beard], "north"), [body]);
  assert.deepEqual(spriteLayersForDirection([body, beard], "south"), [body, beard]);
  assert.equal(spriteArtwork.safeParse({ ...beard.sprite, hiddenFacings: ["south", "west", "east", "north"] }).success, false);
  const rgba = Buffer.alloc(beard.width * beard.height * 4);
  const firstPixel = (frame: number) => (Math.floor(frame / 6) * 64 * beard.width + (frame % 6) * 64) * 4 + 3;
  for (let frame = 0; frame < 18; frame++) rgba[firstPixel(frame)] = 255;
  assert.equal(spriteImageIssue(beard.sprite, beard, rgba), undefined);
  rgba[firstPixel(18)] = 255;
  assert.match(spriteImageIssue(beard.sprite, beard, rgba) ?? "", /fully transparent/);
  rgba[firstPixel(3)] = 0;
  assert.match(spriteImageIssue(beard.sprite, beard, rgba) ?? "", /needs visible artwork/);
});

test("a figure for the map needs every facing, one place to stand and the standard poses", () => {
  const asset = () => structuredClone(fixture.manifest.assets[0]);
  assert.equal(packageSprite.safeParse(asset()).success, true);
  const missingFacing = asset();
  missingFacing.sprite.clips = missingFacing.sprite.clips.filter(sequence => sequence.direction !== "north");
  assert.equal(packageSprite.safeParse(missingFacing).success, false);
  const driftingAnchor = asset();
  driftingAnchor.frames[5].anchor = [.4, .9];
  assert.equal(packageSprite.safeParse(driftingAnchor).success, false);
  const unregistered = asset();
  unregistered.sprite.clips[1].frames = [0, 3, 0];
  assert.equal(packageSprite.safeParse(unregistered).success, false);
  assert.equal(standardSpriteClips("eight-direction-v1").length, allSpriteDirections.length * 2);
  assert.equal(spriteClip(art.body.sprite, "northeast", "move").direction, "north");
});

test("a copied still image cannot pass as directional movement", () => {
  const { body } = art, pixels = body.slicing.framePixels, rgba = Buffer.alloc(body.width * body.height * 4);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 6; x++) rgba[((y * pixels + 20) * body.width + x * pixels + 20) * 4 + 3] = 255;
  assert.match(spriteImageIssue(body.sprite, body, rgba) ?? "", /three different visible movement poses/);
});

test("a helmet hides the hair, and a sword goes behind the body when somebody turns around", () => {
  const { body, "gear-sword": sword } = art, hair = { ...art["long-hair"], name: "Hair" };
  const helmet = { ...art["gear-cuirass"], sprite: { ...art["gear-cuirass"].sprite, equipment: { slot: "head", state: "worn", occludes: ["hair"] } } } as ResolvedSpriteArtwork;
  assert.deepEqual(spriteLayersForDirection([body, hair, sword, helmet], "south"), [body, helmet, sword]);
  assert.deepEqual(spriteLayersForDirection([body, hair, sword, helmet], "north"), [sword, body, helmet]);
  assert.deepEqual(spriteLayersForDirection([body, hair], "west"), [body, hair]);
});

test("a frame follows the facing and the time, and a figure without that facing stands still", () => {
  const figure = still(), pose = spriteFrame([figure], "north", "move", 0)[0];
  assert.deepEqual([pose.frame, pose.x, pose.y, pose.pixels, pose.anchor], [10, 256, 64, 64, [.5, .875]]);
  assert.equal(spriteFrame([figure], "north", "move", 145)[0].frame, 9);
  assert.equal(spriteFrame([figure], "west", "move", 999)[0].frame, 0);
});

test("something in the hand follows the hand in every pose, and gives the picture more room", () => {
  const body = { ...art.body, slicing: { ...art.body.slicing, framePixels: 128 }, sprite: { ...art.body.sprite, alignment: "human-m" } }, held = { held: "right" as const, slicing: { columns: 4, rows: 1, framePixels: 192 } };
  const places = [6, 7, 8, 9, 10, 11].map(frame => heldPlace(held, body, frame, "west"));
  assert.ok(new Set(places.map(({ x, y }) => `${x} ${y}`)).size > 3);
  for (const { x, y, size, flip } of places) assert.ok(size === 1.5 && !flip && x + size / 2 > 0 && x + size / 2 < 1 && y + size / 2 > 0 && y + size / 2 < 1);
  // The same picture in the other hand is turned around, so a blade points outward on both sides.
  assert.equal(heldPlace({ ...held, held: "left" }, body, 0, "south").flip, true);
  assert.deepEqual([spriteRoom([{}]), spriteRoom([{}, { held: "right" }])], [1, 1.5]);
});

test("sprite packages reject unusable clips, unsupported files, and duplicate form identities", () => {
  const copy = structuredClone(fixture.manifest);
  copy.assets[0].sprite.clips[0].frames = [63];
  assert.equal(artworkPackage.safeParse(copy).success, false);
  copy.assets[0].sprite.clips[0].frames = [0, 5];
  assert.equal(artworkPackage.safeParse(copy).success, true);
  copy.assets[0].file.path = "images/portrait.jpg";
  assert.equal(artworkPackage.safeParse(copy).success, false);
  const form = { id: "d8b4a2dd-b802-4063-b74d-a5d09bd235e8", name: "Wolf shade", artwork: { kind: "complete", artwork: art.body.ref } };
  assert.equal(spriteAppearanceSet.safeParse({ version: 1, primary: null, forms: [form] }).success, true);
  assert.equal(spriteAppearanceSet.safeParse({ version: 1, primary: null, forms: [form, form] }).success, false);
  assert.equal(spriteAppearanceSet.safeParse({ version: 1, primary: null, forms: [form], mechanicalSize: "Colossal" }).success, false);
});

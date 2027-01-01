import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";

import { matchRecord, planPictures } from "../../tools/lib/art.mjs";
import creatures from "../../data/art/creatures.json";
import items from "../../data/art/items.json";
import forms from "../../data/art/race-forms.json";
import { bundledSpriteAsset, bundledSpriteImage, bundledSpriteReference, readBundledSpriteImage } from "@/features/appearances/bundled-sprite-artwork";
import { siteCreature, siteForm, siteItemPicture } from "@/features/appearances/site-art";

const own = { canonicalId: "ITEM-9999", name: "Backpack", isSystemCanon: false, createdByUserId: "someone" };
const src = "/art/items/ITEM-0001.webp";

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

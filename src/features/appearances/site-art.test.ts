import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";

import { matchRecord, planPictures } from "../../../tools/lib/art.mjs";
import items from "../../../data/art/items.json";
import { siteItemPicture } from "./site-art";

const own = { canonicalId: "ITEM-9999", name: "Backpack", isSystemCanon: false, createdByUserId: "someone" };
const src = "/art/items/ITEM-0001.webp";

test("every listed picture is there, and every picture is listed", () => {
  assert.deepEqual(readdirSync("public/art/items").sort(), Object.keys(items).map((key) => key + ".webp").sort());
  assert.equal(new Set(Object.values(items)).size, Object.keys(items).length);
  for (const key of Object.keys(items).slice(0, 20)) assert.equal(readFileSync(`public/art/items/${key}.webp`).subarray(8, 12).toString(), "WEBP");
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

import assert from "node:assert/strict";
import test from "node:test";
import { layerClash, layersCombine, normalizeArmorLayer, suggestedArmorLayer, type LayeredArmor } from "./armor-layers";

const piece = (itemName: string, armorLayer: string, ...coveredLocationKeys: string[]): LayeredArmor => ({ ownershipKey: itemName, itemName, armorLayer, coveredLocationKeys });

test("pieces add up only when each has its own named layer", () => {
  const combine = (...layers: string[]) => layersCombine(layers.map((armorLayer) => ({ armorLayer })));
  assert.deepEqual([combine(), combine(""), combine("Padding", "Plate"), combine("Padding", "Mail", "Plate")], [true, true, true, true]);
  assert.deepEqual([combine("Padding", ""), combine("", ""), combine("Plate", "plate "), combine("Padding", "Plate", "PLATE")], [false, false, false, false]);
});

test("a second piece on the same layer clashes only where both cover the same part", () => {
  const plate = piece("Breastplate", "Plate", "8", "9"), helm = piece("Helm", "Plate", "0");
  assert.equal(layerClash(piece("Cuirass", " plate", "9"), [helm, plate]), plate);
  assert.equal(layerClash(piece("Gorget", "Plate", "1"), [helm, plate]), undefined);
  assert.equal(layerClash(piece("Vest", "Padding", "9"), [plate]), undefined);
  assert.equal(layerClash(plate, [plate]), undefined);
  assert.equal(layerClash(piece("Vest", "", "9"), [piece("Coat", "", "9")]), undefined, "without a layer the G.O.D. decides");
  assert.equal(layerClash(piece("Tail plate", "Plate", "custom:Tail"), [piece("Tail guard", "Plate", "custom:tail ")])?.itemName, "Tail guard");
});

test("a layer name is tidy and short", () => {
  assert.equal(normalizeArmorLayer("  Under   Padding "), "Under Padding");
  assert.throws(() => normalizeArmorLayer("x".repeat(81)), /80 characters/);
});

test("a layer is suggested only where the name says it", () => {
  assert.deepEqual(["Padded Coif", "Chain Hauberk", "Mail Mittens", "Full Plate Harness", "Steel Helmet"].map(suggestedArmorLayer), ["Padding", "Mail", "Mail", "Plate", "Plate"]);
  // A carrier for plates is not a plate, and a tail guard is not mail.
  assert.deepEqual(["Plate Carrier Armor", "Leather Cuirass", "Riot Vest", "Tail Guard"].map(suggestedArmorLayer), ["", "", "", ""]);
});

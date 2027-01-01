import assert from "node:assert/strict";
import test from "node:test";

import { countMagicFrameworks, describeMagicFrameworkLimit, getMagicFrameworkKind } from "./magic-framework-limit";
import type { CharacterAggregate, CharacterDraft, CharacterRaceAggregate } from "./models";

const skillCatalog = [
  [1, "Spellcraft", 1], [2, "Talismanism", 1], [3, "Psionic Focus", 1], [4, "Resonant Performance", 1], [5, "Athletics", 1],
  [10, "Fire", 2], [11, "Water", 2], [12, "Earth", 2], [20, "Telepathy", 2], [21, "Telekinesis", 2], [30, "War Songs", 2], [50, "Climbing", 2], [60, "Firebolt", 3],
].map(([id, name, tier]) => ({ id, name, tier })) as CharacterAggregate["skillCatalog"];
const aggregate = { skillCatalog, attributeReferenceCatalog: [[1, 0], [9, 1], [10, 2], [100, 16]].map(([score, maxSpheres]) => ({ attributeKey: "INT", score, maxSpheres })) as CharacterAggregate["attributeReferenceCatalog"] };
/** Each entry is a Skill, its parent's place in the list, and its points. */
function count(intelligence: number, skills: [number, number | null, number][], race: CharacterRaceAggregate | null = null) {
  const draft = { attributes: { INT: intelligence }, skillAllocations: skills.map(([skillId, parent, points], index) => ({ draftId: index, skillId, parentDraftId: parent, points })) } as unknown as CharacterDraft;
  return Object.fromEntries(countMagicFrameworks(aggregate, draft, race).map(({ kind, has, most, over }) => [kind, [has.size, most, over]]));
}

test("Max Spheres holds for Spheres, Disciplines and Resonances, each kind by itself", () => {
  const magic: [number, number | null, number][] = [[1, null, 5], [10, 0, 1], [11, 0, 1], [3, null, 5], [20, 3, 1], [21, 3, 1], [4, null, 5], [30, 6, 1]];
  assert.deepEqual(count(10, magic), { Sphere: [2, 2, false], Discipline: [2, 2, false], Resonance: [1, 2, false] });
  assert.deepEqual(count(10.9, [...magic, [12, 0, 1]]), { Sphere: [3, 2, true], Discipline: [2, 2, false], Resonance: [1, 2, false] });
  assert.deepEqual(count(9, magic), { Sphere: [2, 1, true], Discipline: [2, 1, true], Resonance: [1, 1, false] }, "a lower Intelligence allows fewer");
});

test("the same Sphere in two magic Skills counts once, and other Skills don't count", () => {
  assert.deepEqual(count(9, [[1, null, 5], [10, 0, 1], [2, null, 5], [10, 2, 1], [60, 1, 1], [5, null, 3], [50, 5, 2]]).Sphere, [1, 1, false]);
  assert.deepEqual(count(9, [[1, null, 5], [10, 0, 1], [11, 0, 0]]).Sphere, [1, 1, false], "a Sphere without points isn't learned");
});

test("Spheres that a Race gives count, but can't stop someone who chose none themselves", () => {
  const race = { skillLinks: [{ skillId: 10, value: 1 }, { skillId: 11, value: 1 }] } as unknown as CharacterRaceAggregate;
  assert.deepEqual(count(9, [[1, null, 5], [10, 0, 0], [11, 0, 0]], race).Sphere, [2, 1, false]);
  assert.deepEqual(count(10, [[1, null, 5], [10, 0, 0], [11, 0, 0], [12, 0, 1]], race).Sphere, [3, 2, true]);
});

test("without a number in the Attribute table there is no limit", () => {
  assert.deepEqual(count(50, [[1, null, 5], [10, 0, 1], [11, 0, 1]]).Sphere, [2, null, false]);
});

test("the limit is told in plain words", () => {
  assert.equal(describeMagicFrameworkLimit({ kind: "Sphere", most: 2 }, 10), "Intelligence 10 allows 2 Spheres.");
  assert.equal(describeMagicFrameworkLimit({ kind: "Discipline", most: 1 }, 5), "Intelligence 5 allows 1 Discipline.");
  assert.equal(describeMagicFrameworkLimit({ kind: "Resonance", most: 0 }, 3), "Intelligence 3 allows no Resonances.");
  assert.equal(getMagicFrameworkKind(skillCatalog[5]!, null), null);
});

/** Bodies, by the owner's rulings 1 to 8 of December 31, 2026 (docs/rules/owner-rulings-2026-12-31.md).
 * Expected numbers were worked out by hand from the rulings. */
import assert from "node:assert/strict";
import test from "node:test";
import { resolveCreatureHealthAnatomy, resolveHumanoidHealthAnatomy } from "@/features/active-state/anatomy";
import { applyAreaHealing, applyFullBodyDamage, applyFullBodyHealing, applyLocalizedDamage, createEmptyActiveHealthState } from "@/features/active-state/health-rules";
import type { ActiveHealthAnatomy, ActiveHealthState } from "@/features/active-state/models";
import { partAmounts, resolveWholeBodyDamage } from "@/features/incoming-effects/whole-body";
import { combatHealthOutcome } from "@/features/tabletop-operations/combat-health-outcome";

const human = resolveHumanoidHealthAnatomy(50, 0);
const fresh = createEmptyActiveHealthState(1);
/** A body from its parts and the hit locations that point to them. */
function body(parts: Record<string, number>, locations: [name: string, part: string, note?: string][], total?: number): ActiveHealthAnatomy {
  const pools = Object.entries(parts).map(([name, maximumHp], sortOrder) => ({ key: name, name, maximumHp, percentage: null, sortOrder }));
  return { kind: "creature", totalMaximumHp: total ?? pools.reduce((sum, { maximumHp }) => sum + maximumHp, 0), maximumHpNote: null, pools,
    hitLocations: locations.map(([name, poolKey, locationEffect], result) => ({ result, name, bodyParts: name, poolKey, poolName: poolKey, locationEffect })) };
}
const lost = (state: ActiveHealthState) => Object.fromEntries(state.pools.map(({ poolKey, damage }) => [poolKey, damage]));
function condition(anatomy: ActiveHealthAnatomy, state: ActiveHealthState, part: string | null = null) {
  const { dead, unconscious, limbs } = combatHealthOutcome({ totalDamage: state.totalDamage, totalMaximumHp: anatomy.totalMaximumHp,
    pools: anatomy.pools.map(({ key, name, maximumHp }) => ({ key, name, maximumHp, damage: lost(state)[key] ?? 0 })),
    locations: anatomy.hitLocations.map(({ result, name, poolKey, locationEffect }) => ({ number: result, name, poolKey, specialEffect: locationEffect })) }, part);
  return [dead ? "dead" : unconscious ? "unconscious" : "able", ...limbs.map(({ name }) => name)].join(", ");
}
const hurt = (anatomy: ActiveHealthAnatomy, parts: Record<string, number>) => Object.entries(parts)
  .reduce((state, [poolKey, amount]) => applyLocalizedDamage(state, anatomy, { poolKey, amount }), fresh);

test("ruling 6: whole-body damage of 4 takes 24 from a Human, though ten results point to the six parts", () => {
  assert.deepEqual([human.pools.length, human.hitLocations.length], [6, 10]);
  const after = applyFullBodyDamage(fresh, human, 4);
  assert.equal(after.totalDamage, 24);
  assert.deepEqual(Object.values(lost(after)), [4, 4, 4, 4, 4, 4]);
  assert.equal(applyFullBodyDamage(after, human, 4).totalDamage, 48);
});

test("ruling 6: a body that is all one part loses the amount once, however many results it has", () => {
  const slime = body({ Body: 30 }, Array.from({ length: 10 }, () => ["Body", "Body"]));
  const after = applyFullBodyDamage(fresh, slime, 4);
  assert.deepEqual([after.totalDamage, lost(after)], [4, { Body: 4 }]);
  // A body nobody has divided into parts still has its total.
  assert.equal(applyFullBodyDamage(fresh, body({}, [], 30), 4).totalDamage, 4);
});

test("ruling 6: a Creature keeps its own part IDs, and each counts once", () => {
  const snapshot = { core: { size: "Medium", hpMultiplierSteps: 0, baseMovementSteps: 0, baseMagicSteps: 0 }, attributes: [{ attributeKey: "Constitution", value: 50 }],
    hpPools: [["pool-a", "Head", 10], ["pool-b", "Torso", 40], ["pool-c", "Legs", 50]].map(([canonicalId, poolName, hpPercentage], sortOrder) => ({ canonicalId: String(canonicalId), poolName: String(poolName), hpPercentage: Number(hpPercentage), sortOrder })),
    hitLocations: [["Head", "pool-a"], ["Head", "pool-a"], ["Chest", "pool-b"], ["Abdomen", "pool-b"], ["Legs", "pool-c"]].map(([locationName, hpPoolCanonicalId], hitLocationNumber) => ({ hitLocationNumber, locationName, bodyPartsIncluded: "", hpPoolCanonicalId, sortOrder: hitLocationNumber })) };
  const after = applyFullBodyDamage(fresh, resolveCreatureHealthAnatomy(snapshot, 0), 3);
  assert.deepEqual([after.totalDamage, lost(after)], [9, { "pool-a": 3, "pool-b": 3, "pool-c": 3 }]);
});

test("ruling 7: treatment gives back what the part was missing, there and in the total, and the rest is lost", () => {
  const state = hurt(human, { leftArm: 3, torso: 6 });
  const treated = applyAreaHealing(state, human, "leftArm", 5);
  assert.deepEqual([treated.totalDamage, lost(treated)], [6, { leftArm: 0, torso: 6 }]);
  assert.equal(applyAreaHealing(treated, human, "leftArm", 5).totalDamage, 6);
  assert.equal(applyAreaHealing(state, human, "torso", 5).totalDamage, 4);
});

test("ruling 8: a 5-point potion gives a Human up to 30, 5 in every injured part", () => {
  const worn = applyFullBodyDamage(fresh, human, 6); // 36 in all
  assert.equal(applyFullBodyHealing(worn, 5).totalDamage, 6);
  const uneven = applyFullBodyHealing(hurt(human, { head: 2, torso: 9, leftLeg: 5 }), 5);
  assert.deepEqual([uneven.totalDamage, lost(uneven)], [4, { head: 0, torso: 4, leftLeg: 0 }]);
  // Never above the maximum, and damage that belongs to no part heals as well.
  assert.equal(applyFullBodyHealing(hurt(human, { head: 2 }), 50).totalDamage, 0);
  assert.equal(applyFullBodyHealing({ ...fresh, totalDamage: 8 }, 5).totalDamage, 3);
});

test("rulings 1 and 5: total Health at 0 is unconscious and at -1 dead, with a head or without one", () => {
  const person = body({ Head: 10, "Left Arm": 20, Torso: 60 }, [["Head", "Head"], ["Left Arm", "Left Arm"], ["Chest", "Torso"]], 50);
  const crab = body({ Thorax: 60, "Left Claw": 20 }, [["Thorax", "Thorax"], ["Left Claw", "Left Claw"]], 50);
  for (const [anatomy, part] of [[person, "Torso"], [crab, "Thorax"]] as const) {
    assert.deepEqual([49, 50, 51].map((amount) => condition(anatomy, hurt(anatomy, { [part]: amount }), part)), ["able", "unconscious", "dead"]);
  }
  const slime = body({ Body: 30 }, Array.from({ length: 10 }, () => ["Body", "Body"]));
  assert.deepEqual([29, 30, 31].map((amount) => condition(slime, applyFullBodyDamage(fresh, slime, amount))), ["able", "unconscious", "dead"]);
});

test("rulings 2 and 3: a head, a neck of its own and a cephalothorax are unconscious at 0 and dead at -1", () => {
  const drake = body({ Head: 8, Neck: 9, Torso: 40 }, [["Head", "Head"], ["Head", "Head"], ["Neck", "Neck"], ["Torso", "Torso"]]);
  const spider = body({ Cephalothorax: 12, Abdomen: 40 }, [["Cephalothorax", "Cephalothorax"], ["Cephalothorax", "Cephalothorax"], ["Abdomen", "Abdomen"]]);
  for (const [anatomy, part, health] of [[drake, "Head", 8], [drake, "Neck", 9], [spider, "Cephalothorax", 12]] as const) {
    assert.deepEqual([health - 1, health, health + 1].map((amount) => condition(anatomy, hurt(anatomy, { [part]: amount }))), ["able", "unconscious", "dead"], part);
  }
  // A neck that shares the head's place is the head.
  const shared = body({ Head: 8, Torso: 40 }, [["Head and Neck", "Head"], ["Torso", "Torso"]]);
  assert.equal(condition(shared, hurt(shared, { Head: 9 })), "dead");
  // Two heads: losing one is for the G.O.D.
  const ettin = body({ "Left Head": 8, "Right Head": 8, Torso: 40 }, [["Left Head", "Left Head"], ["Right Head", "Right Head"], ["Torso", "Torso"]]);
  assert.equal(condition(ettin, hurt(ettin, { "Left Head": 9 })), "able");
});

test("ruling 4: a tail, claw, foot, fin or fin skirt is lost at 0, like an arm, and nothing else happens", () => {
  for (const name of ["Tail", "Left Claw", "Foot", "Right Fin", "Fin Skirt", "Left Arm", "Right Hind Limb", "Legs", "Left Wing"]) {
    const creature = body({ Head: 8, [name]: 6, Torso: 40 }, [["Head", "Head"], [name, name], ["Torso", "Torso"]]);
    assert.deepEqual([5, 6, 20].map((amount) => condition(creature, hurt(creature, { [name]: amount }))), ["able", `able, ${name}`, `able, ${name}`]);
  }
  const torso = body({ Head: 8, Torso: 6, Legs: 40 }, [["Head", "Head"], ["Torso", "Torso"], ["Legs", "Legs"]]);
  assert.equal(condition(torso, hurt(torso, { Torso: 20 })), "able");
});

test("the notes in the owner's library describe these rules and don't switch them off", () => {
  const note = "Use the existing injury and body-part rules for this pool.";
  const wolf = body({ Head: 8, Tail: 6, Torso: 40 }, [["Head", "Head", note], ["Tail", "Tail", note], ["Torso", "Torso", "G.O.D. adjudicates exceptional consequences."]]);
  assert.equal(condition(wolf, hurt(wolf, { Head: 9 })), "dead");
  assert.equal(condition(wolf, hurt(wolf, { Tail: 6 })), "able, Tail");
  const hydra = body({ Head: 8, Torso: 40 }, [["Head", "Head", "Grows back in a Round."], ["Torso", "Torso"]]);
  assert.equal(condition(hydra, hurt(hydra, { Head: 9 })), "able");
});

/** Fire over the whole body. Armor by hit location: a 6 on the head, or on the chest alone. */
function fire(amount: number, soak: Record<string, number>) {
  const locations = human.hitLocations.map(({ result, name, poolKey }) => ({ number: result, name, poolKey }));
  return resolveWholeBodyDamage({ effect: { label: "Fire", amount, harmful: true }, hitLocationKey: null,
    source: { sourceKind: "spell", mechanicalEffectKind: "health.damage", damageType: "Fire", weaponFamily: null, magical: true, conditionName: null, itemProperties: null, itemTags: null } as never,
    target: { applicationLocations: locations, interactionRules: null, ruleSource: { kind: "none", id: "none", name: "" },
      protection: { target: { kind: "character", characterId: 1 }, locations: locations.map(({ number, name }) => ({ key: String(number), name })), worn: [], temporary: [], issues: [],
        natural: Object.entries(soak).map(([key, value]) => ({ name: "Hide", source: { kind: "race", id: "hide" + key, name: "Hide" }, coverage: { kind: "locations", locationKeys: [key] }, soak: value })) } as never } });
}

test("armor lowers whole-body damage only in the parts it covers", () => {
  const head = fire(10, { 0: 6 });
  assert.equal(head.status, "resolved");
  const amounts = partAmounts(head);
  assert.deepEqual(amounts, { head: 4, rightArm: 10, leftArm: 10, rightLeg: 10, leftLeg: 10, torso: 10 });
  assert.equal(applyFullBodyDamage(fresh, human, 10, amounts).totalDamage, 54);
  assert.equal(partAmounts(fire(10, {})), undefined);
  // Only the chest is covered, but the chest, stomach and groin are one part: the G.O.D. says how much reaches it.
  const chest = fire(10, { 9: 6 });
  assert.equal(chest.status, "requires-god-ruling");
  assert.deepEqual(partAmounts(chest, 7), { head: 10, rightArm: 10, leftArm: 10, rightLeg: 10, leftLeg: 10, torso: 7 });
});

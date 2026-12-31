import assert from "node:assert/strict";
import { test } from "node:test";

import { getCharacterHpBreakdown } from "@/features/characters/character-rules";
import { percentileFaces } from "@/features/convergence/workspace/percentile";
import { resolveIncomingEffect } from "@/features/incoming-effects/resolve-incoming-effect";
import type { InteractionRule } from "@/features/interaction-rules/interaction-rules";
import { buildProtectionLayers } from "@/features/protection/protection-layers";
import { entries } from "@/features/tabletop-battle/timeline";
import { buildActionEffectPlanProposal, type FrozenActionSourceSnapshot } from "@/features/tabletop-operations/action-effect-bridge";
import { evaluateCalledCheck, resolveHighLow } from "@/features/tabletop-operations/called-check";
import { closeoutAwardTotalIsSafe, normalizeCloseoutAwards } from "@/features/tabletop-operations/closeout-awards";
import { combatHealthOutcome, type CombatBody } from "@/features/tabletop-operations/combat-health-outcome";
import { headDamageCondition, wholeBodyDamageCondition } from "@/features/tabletop-operations/combat-condition-state";
import { movementInjuryTiming, weaponInjuryTiming } from "@/features/tabletop-operations/combat-injury-timing";
import { limbDamageIncapacitates } from "@/features/tabletop-operations/combat-limb-state";
import { allocateCreatureExperience, allocateEncounterExperience, creatureDefeatFameEvidence, creatureExperienceEvidence, npcRewardEvidence } from "@/features/tabletop-operations/combat-xp";
import { creatureProtectionValue } from "@/features/tabletop-operations/creature-protection";
import { getDefenseInitiativeCommitment, resolveDefenseGroup, type DefenseInterventionType } from "@/features/tabletop-operations/defense-intervention";
import { calculateOrdinaryAttackDamage } from "@/features/tabletop-operations/ordinary-damage";
import { compareAttackAndDefense, resolvePercentileCheck } from "@/features/tabletop-operations/percentile-resolution";
import { buildRollMechanicalSnapshot } from "@/features/tabletop-operations/roll-mechanical-snapshot";
import { canReadRollVisibility, getHitLocationFromPercentile, parsePhysicalPercentileInput } from "@/features/tabletop-operations/roll-runtime";
import { grappleResult, rivalClaim } from "@/features/tabletop-operations/round-continuity";

const roll = (resultTotal: number, originalTarget = 40, bonus = 0, penalty = 0) => resolvePercentileCheck({ resultTotal, originalTarget,
  modifiers: [{ kind: "bonus", label: "Bonus", magnitude: bonus }, { kind: "penalty", label: "Penalty", magnitude: penalty }] });

// ---------------------------------------------------------------- Rolls

test("tens 40 and ones 7 read as 47, and 00 with 0 is 100", () => {
  assert.deepEqual(percentileFaces(47), ["40", "7"]);
  assert.deepEqual(percentileFaces(100), ["00", "0"]);
  assert.deepEqual(percentileFaces(1), ["00", "1"]);
  assert.equal(parsePhysicalPercentileInput("47"), 47);
  assert.equal(parsePhysicalPercentileInput("00"), 100);
  for (const bad of ["0", "101", "", "4.5", "-3"]) assert.throws(() => parsePhysicalPercentileInput(bad), bad);
});

test("the target is the original minus bonuses plus penalties, and is met by rolling it or higher", () => {
  assert.equal(roll(50, 60, 15, 5).finalTarget, 50); // 60 - 15 + 5
  assert.equal(roll(50, 60, 15, 5).succeeded, true);
  assert.equal(roll(49, 60, 15, 5).succeeded, false);
  assert.deepEqual(evaluateCalledCheck({ originalTarget: 60, modifiers: [{ kind: "penalty", label: "Dark", magnitude: 10 }] }, 70).finalTarget, 70);
});

test("the first success meets the target and each full ten above adds one", () => {
  for (const [result, successes] of [[39, 0], [40, 1], [49, 1], [50, 2], [59, 2], [60, 3], [99, 6]])
    assert.equal(roll(result).totalSuccesses, successes, `${result} against 40`);
});

test("a negative target is not raised to zero, so its extra successes still count", () => {
  const easy = roll(5, 10, 25); // 10 - 25 = -15; 5 is twenty above it
  assert.equal(easy.finalTarget, -15);
  assert.equal(easy.totalSuccesses, 3);
});

test("a roll of 01 always fails, even against a target below zero, and goes to the G.O.D.", () => {
  for (const target of [40, 1, -30]) {
    assert.equal(roll(1, target).succeeded, false);
    assert.equal(roll(1, target).requiresGodRuling, true);
  }
});

test("double zero is flagged for the G.O.D. and never beats a target above 100 by itself", () => {
  assert.equal(roll(100).succeeded, true);
  assert.equal(roll(100).totalSuccesses, 7); // sixty above 40
  assert.equal(roll(100).requiresGodRuling, true);
  const impossible = roll(100, 95, 0, 10);
  assert.equal(impossible.succeeded, false);
  assert.deepEqual(impossible.rulingReasons, ["double-ott-critical-success", "double-ott-impossible-target-collision"]);
  assert.equal(roll(99, 95, 0, 10).succeeded, false);
  assert.equal(roll(100, 100).succeeded, true, "a target of exactly 100 can still be met");
});

test("high or low splits at 50, and 01 and double zero go to the G.O.D.", () => {
  assert.equal(resolveHighLow(50, "low").matchedCall, true);
  assert.equal(resolveHighLow(51, "low").matchedCall, false);
  for (const result of [1, 100]) assert.equal(resolveHighLow(result, "high").requiresGodRuling, true);
});

// ------------------------------------------------- Opposed rolls and defense

test("an attack needs more successes than the defense, and a tie favors the defender", () => {
  assert.equal(compareAttackAndDefense(roll(60), roll(50)).winner, "attack"); // three against two
  assert.equal(compareAttackAndDefense(roll(59), roll(50)).winner, "defense"); // two against two
  assert.equal(compareAttackAndDefense(roll(50), roll(60)).winner, "defense");
  assert.equal(compareAttackAndDefense(roll(40), roll(39)).winner, "attack");
});

test("01 or double zero on either side of a defense waits for the G.O.D.", () => {
  for (const [attack, defense] of [[100, 50], [50, 100], [50, 1], [1, 50], [100, 100]])
    assert.equal(compareAttackAndDefense(roll(attack), roll(defense)).requiresGodRuling, true, `${attack} against ${defense}`);
});

const answer = (attack: number, reactionType: DefenseInterventionType, cost: number, defense: number | null) => resolveDefenseGroup({ attack: roll(attack),
  defenses: [{ reactionId: 1, reactionType, committedInitiativeCost: cost, roll: defense === null ? null : roll(defense) }] });
const costs = (group: ReturnType<typeof answer>) => [group.outcomes[0].defenderFinalCost, group.attackerAdditionalCost];

test("declining costs nothing and Dodge costs 1, whatever the weapon", () => {
  assert.equal(getDefenseInitiativeCommitment("no-reaction"), 0);
  assert.equal(getDefenseInitiativeCommitment("dodge", 6), 1);
  assert.deepEqual(costs(answer(60, "no-reaction", 0, null)), [0, 0]);
});

test("Dodge stays at 1 and adds nothing to the attacker, won or lost", () => {
  const dodged = answer(45, "dodge", 1, 45), hit = answer(60, "dodge", 1, 45);
  assert.deepEqual([dodged.attackStopped, ...costs(dodged)], [true, 1, 0]);
  assert.deepEqual([hit.attackStopped, ...costs(hit)], [false, 1, 0]);
});

test("a winning Block or Parry costs 1 and charges the attacker the full defending weapon", () => {
  for (const type of ["block", "parry"] as const) {
    assert.equal(getDefenseInitiativeCommitment(type, 6), 6);
    const won = answer(45, type, 6, 55), lost = answer(60, type, 6, 45);
    assert.deepEqual([won.attackStopped, ...costs(won)], [true, 1, 6]);
    assert.deepEqual([lost.attackStopped, ...costs(lost)], [false, 6, 0]);
  }
});

test("blocking an attack that misses anyway earns no refund", () => {
  const missed = answer(9, "block", 4, 78); // Rowan 09, Goblin 2 blocks: 18 - 4 = 14
  assert.deepEqual([missed.attackStopped, ...costs(missed)], [true, 4, 0]);
  assert.equal(18 - missed.outcomes[0].defenderFinalCost, 14);
});

test("several defenders are compared one at a time and never add their successes together", () => {
  const defend = (first: number, second: number) => resolveDefenseGroup({ attack: roll(60), defenses: [first, second].map((result, index) => (
    { reactionId: index + 1, reactionType: "parry" as const, committedInitiativeCost: 5, roll: roll(result) })) });
  assert.equal(defend(55, 55).attackStopped, false, "two and two do not make four against three");
  assert.equal(defend(55, 60).attackStopped, true);
  assert.equal(defend(55, 60).attackerAdditionalCost, 5, "only the parry that worked charges the attacker");
});

test("two arrivals on one square: the higher roll wins, a tie favors the defender, and without one the G.O.D. decides", () => {
  assert.equal(rivalClaim(1, 2, 71, 70), 1);
  assert.equal(rivalClaim(1, 2, 30, 70), 2);
  assert.equal(rivalClaim(1, 2, 55, 55, 2), 2);
  assert.equal(rivalClaim(1, 2, 55, 55), undefined);
});

test("escaping a hold needs more successes, and the holder wins ties", () => {
  assert.equal(grappleResult(roll(60), roll(50)), "won");
  assert.equal(grappleResult(roll(55), roll(50)), "held");
  assert.equal(grappleResult(roll(39), roll(20)), "held", "a failed attempt never escapes");
});

test("every kind of tie in a hold: the holder wins, and two exceptional rolls go to the G.O.D.", () => {
  assert.equal(grappleResult(roll(65, 40), roll(75, 50)), "held", "three successes each");
  assert.equal(grappleResult(roll(70, 40), roll(70, 50)), "held", "the same dice, even with one success more");
  assert.equal(grappleResult(roll(20), roll(20)), "held", "both miss");
  assert.equal(grappleResult(roll(90, 50), roll(100, 60)), "held", "the holder rolls double zero");
  assert.equal(grappleResult(roll(100, 90), roll(95, 40)), "held", "double zero with fewer successes is no tie");
  for (const [escaper, holder] of [[100, 100], [1, 1], [100, 1], [1, 100]]) assert.equal(grappleResult(roll(escaper), roll(holder)), "ruling");
});

// ----------------------------------------------------------------- Damage

test("ordinary damage is the weapon plus extra successes plus the damage modifier, less armor and Soak", () => {
  // 72 against 40 is four successes, so three extra: 5 + 3 + 2 = 10, less 3 and 1.
  const extra = roll(72).additionalSuccesses;
  assert.equal(extra, 3);
  const hit = calculateOrdinaryAttackDamage(5, extra, 3, 1, 2);
  assert.deepEqual([hit.grossDamage, hit.netDamage], [10, 6]);
  assert.equal(calculateOrdinaryAttackDamage(5, 0, 9, 9, 0).netDamage, 0, "protection never heals");
  assert.equal(calculateOrdinaryAttackDamage(2, 0, 0, 0, -5).netDamage, 0, "a weak arm never heals");
});

const cast = (result: number, kind: "health.damage" | "health.heal", scaling: "fixed" | "per-success", stopped = false) => {
  const source: FrozenActionSourceSnapshot = { schemaVersion: 1, kind: "spell", identity: "spell:1", sourceId: 1, sourceInstanceId: null, ownerParticipantId: 7,
    displayName: "Spell", authoringHref: "", liveRevision: "2026-09-04T00:00:00.000Z", resolutionMode: "skill-roll", governingSource: null, governingSnapshot: null,
    authoredData: {}, resourceCosts: [], warnings: [], effects: [{ key: "spell", scaling, instruction: {}, applicationSupported: true, requiresGodReview: false, targetParticipantIds: [9],
      effect: kind === "health.damage" ? { kind, amount: 2, application: "localized" } : { kind, amount: 2, scope: "full-body" } }] };
  return buildActionEffectPlanProposal({ source, actorParticipantId: 7, targetParticipantIds: [9], initiativeComplete: true,
    governingRoll: buildRollMechanicalSnapshot({ kind: "manual", label: "Spell", originalTarget: 40 }, result, [], "original-roll"),
    defenseResolution: stopped ? { originalActionDisposition: "stopped" } : null }).effects[0].calculatedValue;
};

test("four successes turn fixed spell damage 2 into 5 and 2 per success into 8", () => {
  assert.equal(cast(72, "health.damage", "fixed"), 5);
  assert.equal(cast(72, "health.damage", "per-success"), 8);
});

test("fixed healing gains nothing from extra successes, and a failed or stopped spell does nothing", () => {
  assert.equal(cast(72, "health.heal", "fixed"), 2);
  assert.equal(cast(39, "health.damage", "fixed"), null);
  assert.equal(cast(72, "health.damage", "fixed", true), null);
});

test("the ones die of the attack roll picks where it hits, with 0 for the head", () => {
  assert.deepEqual([40, 47, 92, 100].map(getHitLocationFromPercentile), [0, 7, 2, 0]);
  assert.equal(getCharacterHpBreakdown(35).locations[getHitLocationFromPercentile(40)].poolKey, "head");
});

// ------------------------------------------------------------- Protection

test("blank Creature protection is zero, but negative or unreadable protection needs a ruling", () => {
  for (const blank of [null, undefined, "", "  "]) assert.equal(creatureProtectionValue(blank), 0);
  assert.equal(creatureProtectionValue("2"), 2);
  for (const bad of [-1, "-1", "thick", Number.NaN]) assert.equal(creatureProtectionValue(bad), null);
});

const incoming = (amount: number, layers: { worn?: number; natural?: number; ward?: number; rules?: [InteractionRule["ruleType"], number | null][] }) => {
  const protection = buildProtectionLayers({ target: { kind: "character", characterId: 1 },
    worn: layers.worn === undefined ? [] : [{ ownershipKey: "stack:1", instanceId: null, itemId: 1, itemName: "Breastplate", activeQuantity: 1, baseSoak: layers.worn, coverage: "Chest",
      coveredLocationKeys: ["9"], armorType: "Plate", rulesText: "", damageModifiersSourceText: "", damageModifiers: [] }] });
  if (layers.natural !== undefined) protection.natural.push({ source: { kind: "race", id: "race:1", name: "Race" }, name: "Hide", coverage: { kind: "all" }, soak: layers.natural });
  if (layers.ward !== undefined) protection.temporary.push({ id: "ward", name: "Ward", channel: "soak", targetKey: "self", amount: layers.ward, coverage: { kind: "all" },
    modifier: { source: { name: "Ward" }, duration: { kind: "scene" } } });
  const rules = (layers.rules ?? []).map(([ruleType, percentage], sortOrder): InteractionRule => ({ key: String(sortOrder), name: ruleType, ruleType, percentage, sortOrder,
    conditions: [{ key: "fire", kind: "damage-type", damageType: "Fire" }], scope: "damage", match: "ALL", notes: "" }));
  const run = (hitLocationKey: string) => resolveIncomingEffect({ hitLocationKey, effect: { label: "Fire", amount, harmful: null },
    source: { damageType: "Fire", magical: false, sourceKind: "weapon", weaponFamily: "none", itemProperties: [], itemTags: [], mechanicalEffectKind: "health.damage", conditionName: null },
    target: { ruleSource: { kind: "race", id: "race:1", name: "Race" }, interactionRules: { schemaVersion: 1, rules }, protection } }).finalEffect;
  return { chest: run("9"), head: run("0") };
};

test("worn armor comes off first, then resistance, natural Soak and wards, rounding up once at the end", () => {
  // 12 - 3 = 9; a quarter resisted leaves 6.75; - 2 = 4.75; - 1 = 3.75; rounded up, 4.
  assert.equal(incoming(12, { worn: 3, rules: [["resistance", 25]], natural: 2, ward: 1 }).chest?.damage, 4);
  // The other order would give (20 - 4) x 50% = 8.
  assert.equal(incoming(20, { rules: [["resistance", 50]], natural: 4 }).chest?.damage, 6);
});

test("worn armor protects only what it covers", () => {
  const hit = incoming(12, { worn: 3 });
  assert.deepEqual([hit.chest?.damage, hit.head?.damage], [9, 12]);
});

test("immunity stops the damage, vulnerability adds to it, and absorption turns what is left into healing", () => {
  assert.equal(incoming(20, { rules: [["immunity", null]] }).chest?.damage, 0);
  assert.equal(incoming(20, { rules: [["vulnerability", 50]] }).chest?.damage, 30);
  const absorbed = incoming(20, { worn: 6, rules: [["absorption", 50]] }).chest;
  assert.deepEqual([absorbed?.damage, absorbed?.healing], [0, 7]); // half of the 14 past the armor
});

// ------------------------------------------------------ Injury and defeat

const anatomy = (...names: string[]) => names.map((name) => ({ name, poolKey: name }));
const head = (maximumHp: number, poolDamage: number) => headDamageCondition({ maximumHp, poolDamage, poolKey: "Head", poolName: "Head",
  location: anatomy("Head")[0], locations: anatomy("Head", "Torso") });
const whole = (maximumHp: number, poolDamage: number) => wholeBodyDamageCondition({ poolKey: "Body", poolCount: 1, poolDamage, maximumHp, totalMaximumHp: maximumHp,
  locations: Array.from({ length: 10 }, () => anatomy("Body")[0]) });
const limb = (name: string, maximumHp: number, poolDamage: number) => limbDamageIncapacitates({ poolKey: name, poolName: name, poolDamage, maximumHp, locations: anatomy(name, "Torso") });

test("a head at 0 is unconscious and at -1 is dead, from all the damage it has taken", () => {
  assert.deepEqual([10, 11, 12, 14].map((damage) => head(11, damage)), [null, "unconscious", "dead", "dead"]); // the Bull: 14 against 11
});

test("a body that is all one part is incapacitated at 0 and dead at -1, Creature or Character", () => {
  assert.deepEqual([104, 105, 106].map((damage) => whole(105, damage)), [null, "incapacitated", "dead"]); // Slime
});

test("a limb at 0 is lost by itself: it never makes the whole body unconscious or dead", () => {
  assert.deepEqual([5, 6, 60].map((damage) => limb("Left Arm", 6, damage)), [false, true, true]);
  assert.equal(limb("Torso", 11, 60), false);
  assert.equal(headDamageCondition({ maximumHp: 6, poolDamage: 60, poolKey: "Left Arm", poolName: "Left Arm", location: anatomy("Left Arm")[0], locations: anatomy("Head", "Left Arm") }), null);
  assert.equal(wholeBodyDamageCondition({ maximumHp: 6, poolDamage: 60, poolKey: "Left Arm", poolCount: 6, totalMaximumHp: 40, locations: anatomy("Head", "Left Arm") }), null);
});

test("everyone's Health is read the same way, whatever hurt them", () => {
  // Head 5, arm 8, torso 15, 50 in total.
  const person = (headDamage: number, armDamage: number, torsoDamage: number, totalDamage = headDamage + armDamage + torsoDamage): CombatBody => {
    const pools = ([["Head", 5, headDamage], ["Left Arm", 8, armDamage], ["Torso", 15, torsoDamage]] as const).map(([name, maximumHp, damage]) => ({ key: name, name, maximumHp, damage }));
    return { totalDamage, totalMaximumHp: 50, pools, locations: pools.map((pool, number) => ({ number, name: pool.name, poolKey: pool.key })) };
  };
  const state = (body: CombatBody, part: string | null = null) => {
    const { dead, unconscious, incapacitated, limbs } = combatHealthOutcome(body, part);
    return [dead ? "dead" : unconscious ? "unconscious" : incapacitated ? "incapacitated" : "able", ...limbs.map((pool) => pool.name)].join(", ");
  };
  assert.deepEqual([[4, 7, 14], [5, 0, 0], [6, 0, 0], [0, 8, 0], [0, 0, 40]].map(([a, b, c]) => state(person(a, b, c))),
    ["able", "unconscious", "dead", "able, Left Arm", "able"]);
  assert.equal(state(person(0, 0, 0, 50)), "incapacitated"); // the total alone never kills
  assert.equal(state(person(5, 8, 0), "Left Arm"), "able, Left Arm"); // a hit is judged by the part it struck
  const slime = (damage: number, total: number): CombatBody => ({ totalDamage: total, totalMaximumHp: 105, pools: [{ key: "Body", name: "Body", maximumHp: 105, damage }],
    locations: Array.from({ length: 10 }, (_, number) => ({ number, name: "Body", poolKey: "Body" })) });
  // Aimed there or splashed over all of it, it is the same body.
  assert.deepEqual([slime(104, 104), slime(105, 105), slime(0, 106)].map((body) => state(body)), ["able", "incapacitated", "dead"]);
});

test("one lost hand doubles only two-handed actions, and one lost leg of two doubles only movement", () => {
  const limbs = [{ key: "l", name: "Left Arm", disabled: true }, { key: "r", name: "Right Arm", disabled: false },
    { key: "ll", name: "Left Leg", disabled: true }, { key: "rl", name: "Right Leg", disabled: false }];
  assert.equal(weaponInjuryTiming(6, "Two-Handed", limbs).initiativeCost, 12);
  assert.equal(weaponInjuryTiming(6, "One-Handed", limbs).initiativeCost, 6);
  assert.equal(movementInjuryTiming(3, limbs).initiativeCost, 6);
  assert.equal(weaponInjuryTiming(6, "Two-Handed", limbs.slice(2)).initiativeCost, 6, "a lost leg does not slow a swing");
  assert.equal(movementInjuryTiming(3, limbs.slice(0, 2)).initiativeCost, 3, "a lost arm does not slow a walk");
});

// ---------------------------------------------------------------- Rewards

const xp = (value: number, mode: Parameters<typeof allocateCreatureExperience>[0]["mode"], recipientCharacterIds: number[], killerCharacterId: number | null) =>
  allocateCreatureExperience({ value, mode, recipientCharacterIds, killerCharacterId }).map(({ amount }) => amount);

test("Creature XP goes to the killer alone, in full to everyone, or shared with the rest to the killer", () => {
  assert.deepEqual(xp(5, "killer-only", [2], 2), [5]);
  assert.deepEqual(xp(5, "full-to-each", [1, 2, 3], null), [5, 5, 5]);
  assert.deepEqual(xp(5, "shared-split", [1, 2], 2), [2, 3]);
  assert.deepEqual(xp(3, "shared-split", [1, 2], 1), [2, 1]);
  assert.deepEqual(xp(3, "shared-split", [1, 2, 3], null), [1, 1, 1], "an even split needs no killer");
});

test("an uneven split without the killer among the recipients is refused, not guessed", () => {
  assert.throws(() => xp(5, "shared-split", [1, 2], null));
  assert.throws(() => xp(5, "shared-split", [1, 2], 3));
  assert.throws(() => xp(5, "killer-only", [1], null));
});

test("encounter XP is the full amount for each Character and adds to Creature XP", () => {
  const encounter = allocateEncounterExperience(10, [1, 2, 3]).map(({ amount }) => amount);
  assert.deepEqual(encounter.map((amount, index) => amount + xp(3, "full-to-each", [1, 2, 3], null)[index]), [13, 13, 13]);
  assert.deepEqual(encounter.map((amount, index) => amount + xp(3, "shared-split", [1, 2, 3], null)[index]), [11, 11, 11]);
});

test("incapacitating or killing a Creature earns XP and Fame; a lost limb or a yield does not", () => {
  for (const status of ["incapacitated", "dead"]) {
    assert.ok(creatureExperienceEvidence({ combatCondition: { status } }));
    assert.ok(creatureDefeatFameEvidence({ combatCondition: { status } }));
  }
  for (const state of [{}, { limbConditions: [{ poolKey: "leftArm", name: "Left Arm", sourceEffectId: 1, incapacitatedAt: "2026-09-21" }] },
    { combatParticipation: { departed: true, departureKind: "surrender" } }]) {
    assert.equal(creatureExperienceEvidence(state), null);
    assert.equal(creatureDefeatFameEvidence(state), null);
  }
});

test("an NPC can earn the party an award by dying, being incapacitated or yielding, but not by fleeing", () => {
  assert.ok(npcRewardEvidence({ combatCondition: { status: "dead" } }));
  assert.ok(npcRewardEvidence({ combatCondition: { status: "incapacitated" } }));
  assert.ok(npcRewardEvidence({ combatParticipation: { departed: true, departureKind: "surrender" } }));
  assert.equal(npcRewardEvidence({ combatParticipation: { departed: true, departureKind: "escape" } }), null);
  assert.equal(npcRewardEvidence({}), null);
});

test("a closeout names each Character once and never takes XP, Fame or Quintessence away", () => {
  const award = { characterId: 1, experience: 2, fame: 1, quintessence: 0 };
  assert.deepEqual(normalizeCloseoutAwards({ awards: [award], note: " Done " }), { awards: [award], note: "Done" });
  assert.throws(() => normalizeCloseoutAwards({ awards: [award, award], note: "" }));
  assert.throws(() => normalizeCloseoutAwards({ awards: [{ ...award, fame: -1 }], note: "" }));
  assert.equal(closeoutAwardTotalIsSafe(Number.MAX_SAFE_INTEGER, 1), false);
});

// ---------------------------------------------------------------- Privacy

test("a table roll is for everyone, a private roll for its Player and the G.O.D., and a secret one for the G.O.D.", () => {
  const see = (visibility: "table" | "private" | "god-only", viewer: number) => canReadRollVisibility("player", visibility, { authorizedCharacterId: viewer, rollerCharacterId: 1 });
  assert.deepEqual([see("table", 2), see("private", 1), see("private", 2), see("god-only", 1)], [true, true, false, false]);
  for (const visibility of ["table", "private", "god-only"] as const) assert.equal(canReadRollVisibility("god-owner", visibility), true);
});

test("a Player's combat history never holds a secret ruling or somebody else's roll", () => {
  const actors = [{ id: 1, name: "Rowan" }, { id: -1, name: "Goblin" }];
  const log = [{ round: 1, point: 7, by: "G.O.D.", at: "2026-12-30T00:00:00Z", events: [
    { summary: "Rowan began Longsword", actors: [1] }, { summary: "Secret ruling", actors: [1], private: true }, { summary: "Goblin rolled 91", actors: [-1] }] }];
  assert.equal(entries(log, actors, 1).length, 1);
  assert.doesNotMatch(JSON.stringify(entries(log, actors, 1)), /Secret|91/);
  assert.equal(entries(log, actors).length, 3);
});

// ------------------------------------------- Waiting for the owner's answer

test("a hold: does the holder still win a tie when the escaping side rolls double zero?", { todo: "question for the owner: the December 29 ruling says ties favor the defender; the older contract makes an exception for the attacker's double zero" }, () => {
  // 100 against 60 and 90 against 50 are both five successes.
  assert.equal(grappleResult(roll(100, 60), roll(90, 50)), "held");
});

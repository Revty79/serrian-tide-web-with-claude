import assert from "node:assert/strict";
import test from "node:test";

import { spendActiveManaPool, type ActiveManaPool } from "@/features/active-state/active-mana";
import { getActiveModifierTotal, type ActiveModifier } from "@/features/active-state/active-effects";
import { getExperienceFromQuintessence, getQuintessenceCost, getQuintessenceSpendingLedger } from "@/features/characters/quintessence-rules";
import { planDerivedAbilityUse } from "@/features/derived-abilities/derived-ability-use";
import type { DerivedAbilityDefinition, DerivedAbilityUseLimitDefinition } from "@/features/derived-abilities/models";
import { calculateFirearmTiming } from "@/features/items/firearm-timing";
import { ammunitionSelectionInitiativeCost, rangedShotInitiativeCost } from "@/features/items/projectile-combat";
import { resolveWeaponRange } from "@/features/items/weapon-range";
import { specialAbilityPossession, specialAbilityScore } from "@/features/special-abilities/score";
import { calculatePractitioner } from "@/features/spell-construction/engine/calculatePractitioner";
import { calculateSpell } from "@/features/spell-construction/engine/calculateSpell";
import { resolveProgressiveSpellForLevel } from "@/features/spell-construction/engine/progressiveSpell";
import { validateSpell } from "@/features/spell-construction/engine/validateSpell";
import { adaptSpellToMechanicalEffects } from "@/features/spell-construction/mechanical-effects-adapter";
import type { SpellDocument } from "@/features/spell-construction/models/spell";
import { spellReach } from "@/features/spell-construction/spell-target-groups";
import { createContainer, createEmptySpell, createModifierSelection } from "@/features/spell-construction/utilities/spellFactory";
import { buildActionEffectPlanProposal, type FrozenActionSourceSnapshot } from "@/features/tabletop-operations/action-effect-bridge";
import { weaponInjuryTiming } from "@/features/tabletop-operations/combat-injury-timing";
import { advanceFiniteDuration, getInitiativeDurationTransition } from "@/features/tabletop-operations/duration-lifecycle";
import { allocateFirearmBullets, calculateFirearmBulletDamage, firearmDeclarationModifiers, planFirearmDelivery } from "@/features/tabletop-operations/firearm-attack";
import { completedFirearmPortions } from "@/features/tabletop-operations/firearm-injury-timing";
import { evaluateFirearmReadiness, planFirearmAmmunitionTransition, resolveFirearmPreparationTiming } from "@/features/tabletop-operations/firearm-readiness";
import { resolvePercentileCheck } from "@/features/tabletop-operations/percentile-resolution";
import { buildRollMechanicalSnapshot } from "@/features/tabletop-operations/roll-mechanical-snapshot";
import { completedDecimalUnits, decimalMultiply } from "@/lib/decimal";

// Expected numbers are worked out by hand from docs/rules, never from the code.
// Percentile: meet or beat the target. One success for meeting it, one more for every full ten above.

const noCalledShot = { declared: false, penalty: null, reason: "" } as const;
const roll = (total: number, target: number) => buildRollMechanicalSnapshot({ kind: "manual", label: "Skill", originalTarget: target }, total, [], "original-roll");

// ---- Firearms ------------------------------------------------------------

type Readiness = Parameters<typeof evaluateFirearmReadiness>[0];
const loadedGun: Readiness = { initialized: true, exactOwnerValid: true, itemInstancePresent: true, weaponProfilePresent: true, firingModeValid: true,
  firingModeMechanicsResolved: true, drawn: true, readied: false, loadedRounds: 6, capacityRounds: 6, readinessRelationshipResolved: true,
  ammunitionRelationshipResolved: true, ammunitionRequired: true, ammunitionCompatible: true, roundsRequiredForSelectedDelivery: 1, requiresCycling: false,
  requiresRecoilRecovery: false, pendingPreparation: null, requiredPreparationInitiativeCostKnown: true, staleCanonicalRuntimeDivergence: false,
  directCreatureManufacturedFirearm: false };

test("a loaded weapon in hand is ready to fire without a separate readying step", () => {
  assert.equal(evaluateFirearmReadiness(loadedGun).status, "ready");
});

test("a stowed, empty, uncycled or recoiling weapon cannot fire yet", () => {
  for (const change of [{ drawn: false }, { loadedRounds: 0 }, { requiresCycling: true }, { requiresRecoilRecovery: true }]) {
    assert.equal(evaluateFirearmReadiness({ ...loadedGun, ...change }).status, "not-ready", JSON.stringify(change));
  }
});

test("drawing, unloading, changing mode, cycling and recoil each keep their own Initiative cost", () => {
  // Cycling 1.5 with +0.5 ammunition is 2. Recoil 2 with -0.5 ammunition is 1.5. Together 3.5.
  const timing = calculateFirearmTiming({ baseCyclingInitiativeCost: 1.5, baseRecoilResetInitiativeCost: 2,
    ammunitionCyclingInitiativeModifier: 0.5, ammunitionRecoilResetInitiativeModifier: -0.5 });
  const authored = { drawInitiativeCost: 2, readyInitiativeCost: 1, reloadInitiativeCost: 4, unloadInitiativeCost: 3, firingModeChangeInitiativeCost: 0.5,
    selectedMode: { id: 1, name: "Single", sortOrder: 0, baseCyclingInitiativeCost: 1.5, baseRecoilResetInitiativeCost: 2,
      deliveryCadence: "per-trigger" as const, roundsPerCadence: 1, mechanicsReviewRequired: false, timing } };
  const cost = (operation: Parameters<typeof resolveFirearmPreparationTiming>[0]["operation"]) =>
    resolveFirearmPreparationTiming({ operation, authored }).initiativeCost;
  assert.deepEqual([cost("draw"), cost("reload"), cost("unload"), cost("change-mode"), cost("cycle"), cost("recover-recoil")], [2, 4, 3, 0.5, 2, 1.5]);
  assert.equal(resolveFirearmPreparationTiming({ operation: "recover-recoil", authored,
    followUp: { requiresCycling: true, requiresRecoilRecovery: true } }).initiativeCost, 3.5);
});

test("a preparation nobody has set a cost for waits for the G.O.D. instead of being free", () => {
  const authored = { drawInitiativeCost: null, readyInitiativeCost: null, reloadInitiativeCost: null, unloadInitiativeCost: null,
    firingModeChangeInitiativeCost: null, selectedMode: null };
  assert.equal(resolveFirearmPreparationTiming({ operation: "draw", authored }).status, "requires-god-ruling");
});

test("aiming makes the shot 2 easier for each Initiative spent", () => {
  // Target 60, three Initiative of aiming: 60 - 6 = 54, so a 54 now hits and a 53 still misses.
  const modifiers = firearmDeclarationModifiers({ aimInitiative: 3, calledShot: noCalledShot });
  assert.equal(resolvePercentileCheck({ resultTotal: 54, originalTarget: 60, modifiers }).finalTarget, 54);
  assert.equal(resolvePercentileCheck({ resultTotal: 54, originalTarget: 60, modifiers }).succeeded, true);
  assert.equal(resolvePercentileCheck({ resultTotal: 53, originalTarget: 60, modifiers }).succeeded, false);
});

const bulletDamage = (calledShot: boolean, deliveryKind: "single" | "burst" | "sustained") => calculateFirearmBulletDamage({ authoredBulletDamage: 8, calledShot,
  deliveryKind, dexDamageModifier: 3, additionalSuccesses: 2, armor: 0, soak: 0, protectionSupported: true }).netDamage;

test("a normal single shot adds its extra successes, and each bullet of a burst does the ammunition's damage", () => {
  assert.equal(bulletDamage(false, "single"), 10); // 8 + 2
  assert.equal(bulletDamage(false, "burst"), 8);
  assert.equal(bulletDamage(false, "sustained"), 8);
});

test("a single-shot called shot adds the Dexterity modifier and the extra successes once", () => {
  assert.equal(bulletDamage(true, "single"), 13); // 8 + 3 + 2
  assert.equal(bulletDamage(true, "burst"), 8); // not once for every bullet in a burst
});

const sustained = (firingDurationInitiative: number, loadedRounds: number) => planFirearmDelivery({ deliveryCadence: "sustained-per-initiative",
  roundsPerCadence: 3, firingDurationInitiative, loadedRounds, targetCount: 1 });

test("sustained fire uses the mode's rounds for every Initiative of firing", () => {
  const plan = sustained(3, 20);
  assert.equal(plan.kind, "sustained");
  assert.equal(plan.declaredRounds, 9); // 3 rounds x 3 Initiative
});

test("sustained fire uses up what is loaded when the last portion is short", () => {
  assert.equal(sustained(3, 8).declaredRounds, 8); // portions of 3, 3 and 2
});

test("sustained fire cannot be planned past the last loaded round", () => {
  // Five rounds at three each: 3, then 2. There is nothing left for a third Initiative.
  let plan: ReturnType<typeof sustained>;
  try { plan = sustained(3, 5); } catch { return; } // refusing it is also fine
  assert.equal(plan.declaredRounds, 5);
  assert.equal(plan.firingDurationInitiative, 2);
});

test("a burst needs all of its rounds loaded", () => {
  const burst = (loadedRounds: number) => planFirearmDelivery({ deliveryCadence: "per-trigger", roundsPerCadence: 3, loadedRounds, targetCount: 1 });
  assert.equal(burst(3).declaredRounds, 3);
  assert.throws(() => burst(2));
});

test("each success puts one bullet on target and each defense success takes one away", () => {
  // 72 against 40: 1 + 3 = 4 successes, but only 3 bullets were fired. A defense with 1 success leaves 2.
  const delivery = planFirearmDelivery({ deliveryCadence: "per-trigger", roundsPerCadence: 3, loadedRounds: 3, targetCount: 1 });
  const result = allocateFirearmBullets({ delivery, resolution: roll(72, 40).resolution, calledShot: false,
    defenses: [{ reactionId: 1, defenderParticipantId: 9, defenseRollId: 2, defenseTotalSuccesses: 1, applicable: true }] });
  assert.deepEqual([result.initialBulletHits, result.bulletsCancelled, result.survivingBulletHits, result.overflowDamage], [3, 1, 2, 0]);
  // Ruling 47: five fired, four successes and a defense with two leave 2. A better defense leaves 0, never less.
  const five = planFirearmDelivery({ deliveryCadence: "per-trigger", roundsPerCadence: 5, loadedRounds: 5, targetCount: 1 });
  const left = (defenseTotalSuccesses: number) => allocateFirearmBullets({ delivery: five, resolution: roll(72, 40).resolution, calledShot: false,
    defenses: [{ reactionId: 1, defenderParticipantId: 9, defenseRollId: 2, defenseTotalSuccesses, applicable: true }] }).survivingBulletHits;
  assert.deepEqual([left(2), left(9)], [2, 0]);
});

test("a firing portion counts only once its whole Initiative has passed", () => {
  const healthy = { timing: { multiplier: 1 } }, oneArm = { timing: { multiplier: 2 } };
  assert.equal(completedFirearmPortions(healthy, 2), 2); // stopped after two of three: two portions stand
  assert.deepEqual([1, 2, 3, 4].map((spent) => completedFirearmPortions(oneArm, spent)), [0, 1, 1, 2]);
});

test("loading one round at a time keeps the rounds already in when it is interrupted", () => {
  // 1.5 Initiative a round. Four rounds cost 6. Stopped after 4 Initiative: two whole rounds are in, not 2.67.
  assert.equal(decimalMultiply(1.5, 4), 6);
  assert.equal(completedDecimalUnits(4, 1.5), 2);
  assert.equal(completedDecimalUnits(1.4, 1.5), 0);
});

test("filling a loose magazine costs its own amount for every round, with no rounding drift", () => {
  assert.equal(decimalMultiply(0.1, 3), 0.3);
  assert.equal(completedDecimalUnits(0.3, 0.1), 3);
});

const load = { operation: "reload" as const, loadedRounds: 2, inventoryRounds: 10, capacityRounds: 6, requestedRounds: 4, loadedAmmunitionItemId: 7,
  requestedAmmunitionItemId: 7, canonicalAmmunitionItemId: 7 };

test("loading moves whole rounds from the inventory and stops at the capacity", () => {
  const result = planFirearmAmmunitionTransition(load);
  assert.deepEqual([result.loadedRounds, result.inventoryRounds], [6, 6]); // 2 + 4 loaded, 10 - 4 left
  assert.throws(() => planFirearmAmmunitionTransition({ ...load, requestedRounds: 5 }));
  assert.throws(() => planFirearmAmmunitionTransition({ ...load, requestedRounds: 1.5 }));
});

test("only the weapon's own ammunition can be loaded, and two kinds are never mixed", () => {
  assert.throws(() => planFirearmAmmunitionTransition({ ...load, requestedAmmunitionItemId: 8 }));
  assert.throws(() => planFirearmAmmunitionTransition({ ...load, loadedAmmunitionItemId: 8 }));
});

test("a bow pays its whole cost with the shot, a crossbow pays to load and 1 to shoot", () => {
  const bow = { weaponType: "Bow", reloadInitiativeCost: 3 }, crossbow = { weaponType: "Crossbow", reloadInitiativeCost: 5 };
  assert.deepEqual([ammunitionSelectionInitiativeCost(bow), rangedShotInitiativeCost(bow)], [0, 3]);
  assert.deepEqual([ammunitionSelectionInitiativeCost(crossbow), rangedShotInitiativeCost(crossbow)], [5, 1]);
});

// ---- Weapons -------------------------------------------------------------

test("weapon range is 10 easier at short, unchanged at medium and 10 harder at long", () => {
  const profile = { mode: "ranged" as const, unit: "ft", reach: null, short: 30, medium: 60, long: 120 };
  const at = (distance: number) => resolveWeaponRange({ profile, attackMode: "ranged", distance, unit: "ft" }).adjustment;
  assert.deepEqual([at(30), at(31), at(60), at(61), at(120)], [10, 0, 0, -10, -10]);
  assert.throws(() => at(121)); // past long needs the G.O.D.
  assert.equal(resolveWeaponRange({ profile, attackMode: "ranged", distance: 121, unit: "ft", beyondLongModifier: 25, beyondLongReason: "Clear air" }).adjustment, -25);
});

test("a two-handed weapon costs double with one working hand, a one-handed weapon does not", () => {
  const hands = [{ key: "left", name: "Left Arm", disabled: true }, { key: "right", name: "Right Arm", disabled: false }];
  assert.equal(weaponInjuryTiming(4, "Two-Handed", hands).initiativeCost, 8);
  assert.equal(weaponInjuryTiming(4, "One-Handed", hands).initiativeCost, 4);
  assert.equal(weaponInjuryTiming(4, "Versatile", hands, 2).initiativeCost, 8);
  assert.equal(weaponInjuryTiming(4, "Versatile", hands, 1).initiativeCost, 4);
  assert.throws(() => weaponInjuryTiming(4, "One-Handed", hands.map((hand) => ({ ...hand, disabled: true }))));
});

// ---- Spells --------------------------------------------------------------

type Effect = FrozenActionSourceSnapshot["effects"][number];
function spellEffect(effect: Effect["effect"], scaling: "fixed" | "per-success", total: number) {
  const source = { schemaVersion: 1, kind: "spell", identity: "spell:1", sourceId: 1, sourceInstanceId: null, ownerParticipantId: 7, displayName: "Spell",
    authoringHref: "/", liveRevision: "1", resolutionMode: "skill-roll", governingSource: null, governingSnapshot: null, authoredData: {}, resourceCosts: [],
    warnings: [], effects: [{ key: "effect", scaling, effect, instruction: {}, applicationSupported: true, requiresGodReview: false, targetParticipantIds: [9] }] } as FrozenActionSourceSnapshot;
  return buildActionEffectPlanProposal({ source, actorParticipantId: 7, targetParticipantIds: [9], governingRoll: roll(total, 40),
    defenseResolution: null, initiativeComplete: true }).effects[0].calculatedValue;
}
const damage2 = { kind: "health.damage", amount: 2, application: "localized" } as const;
const heal2 = { kind: "health.heal", amount: 2, scope: "full-body" } as const;

test("a spell counts one success for meeting its target and one for every full ten above", () => {
  assert.deepEqual([39, 40, 49, 50, 60, 70].map((total) => roll(total, 40).resolution.totalSuccesses), [0, 1, 1, 2, 3, 4]);
});

test("fixed spell damage of 2 with four successes does 5", () => {
  assert.equal(spellEffect(damage2, "fixed", 70), 5); // 2 + 3 extra
  assert.equal(spellEffect(damage2, "fixed", 40), 2);
});

test("spell damage of 2 per success with four successes does 8", () => {
  assert.equal(spellEffect(damage2, "per-success", 70), 8);
});

test("fixed healing gains nothing from extra successes, healing per success does", () => {
  assert.equal(spellEffect(heal2, "fixed", 70), 2);
  assert.equal(spellEffect(heal2, "per-success", 70), 8);
});

test("a failed spell does nothing", () => {
  assert.equal(spellEffect(damage2, "fixed", 39), null);
});

function progressiveSpell(): SpellDocument {
  const spell: SpellDocument = { ...createEmptySpell(), name: "Growing Fire", frameworkSkillId: 1, sphere: "Fire",
    containers: [{ ...createContainer("target"), id: "target", rangeRuleId: "short", effects: [{ id: "damage", ruleId: "damage", quantity: 2 }] }],
    modifiers: [createModifierSelection("progressive-spell")] };
  spell.progressive.enabled = true;
  spell.progressive.milestones.find(({ level }) => level === "Master")!.changes = [
    { kind: "add-modifier", modifier: { id: "scaling", ruleId: "per-success-assignment", quantity: 1 } },
    { kind: "set-effect", containerId: "target", effect: { id: "damage", ruleId: "damage", quantity: 4 } },
  ];
  return spell;
}

test("a progressive spell uses the amounts and scaling of the tier being cast", () => {
  const tier = (level: "Apprentice" | "Novice" | "Master" | "High Master") => {
    const [effect] = adaptSpellToMechanicalEffects(resolveProgressiveSpellForLevel(progressiveSpell(), level).resolvedSpell).effects;
    return [effect.scaling, (effect.definition.effect as { amount: number }).amount];
  };
  assert.deepEqual(tier("Apprentice"), ["fixed", 2]);
  assert.deepEqual(tier("Novice"), ["fixed", 2]);
  assert.deepEqual(tier("Master"), ["per-success", 4]);
  assert.deepEqual(tier("High Master"), ["per-success", 4]); // later tiers keep what earlier ones added
});

test("a progressive spell keeps its original Mana cost at every tier", () => {
  const spell = progressiveSpell(), original = calculateSpell(spell).totalMana;
  for (const level of ["Apprentice", "Master", "Grand Master"] as const) assert.equal(resolveProgressiveSpellForLevel(spell, level).castingCalculation.totalMana, original);
});

test("leaving someone out of a spell, or adding someone, costs 2 Mana for the first and 1 for each one after", () => {
  const plain = createEmptySpell();
  plain.containers = [{ ...createContainer("aoe"), effects: [{ id: "fire", ruleId: "damage", quantity: 6 }, { id: "mend", ruleId: "healing", quantity: 2, affects: "allies" }] }];
  const with_ = (ruleId: string, quantity: number, spell = plain): SpellDocument => ({ ...spell, modifiers: [...spell.modifiers, { ...createModifierSelection(ruleId), quantity }] });
  const more = (spell: SpellDocument) => calculateSpell(spell).totalMana - calculateSpell(plain).totalMana;
  for (const ruleId of ["exclude-target", "include-target"]) assert.deepEqual([1, 2, 3, 6].map(quantity => more(with_(ruleId, quantity))), [2, 3, 4, 7]);
  const both = with_("include-target", 3, with_("exclude-target", 2));
  assert.equal(more(both), 7);
  assert.deepEqual(spellReach(both), { leaveOut: 2, add: 3, sides: ["allies"] });
  assert.deepEqual(validateSpell(both).issues.filter(({ id }) => id.startsWith("modifier")), []);
  // Neither buys another target for a spell without an area. Multi-Target does that.
  const single: SpellDocument = { ...both, containers: [{ ...createContainer("target"), effects: [{ id: "fire", ruleId: "damage", quantity: 6 }] }] };
  assert.deepEqual(spellReach(single), { leaveOut: 0, add: 0, sides: [] });
  assert.deepEqual(validateSpell(single).issues.filter(({ id }) => id.startsWith("modifier")).map(({ severity, message }) => [severity, message]),
    [["WARNING", "Exclude Target has nobody to leave out"], ["WARNING", "Include Target has nobody to add"]]);
});

test("casting in combat takes half the Mana cost in Initiative, rounded up, and never less than 1", () => {
  const cast = (baseSpellManaCost: number, castingTimeAdjustment = 0) => {
    const { calculation } = calculatePractitioner({ baseSpellManaCost, baseSpellMastery: "Novice", castingTimeAdjustment }, "Novice");
    return [calculation.adjustedManaCost, calculation.combatCastingTime, calculation.outOfCombatCastingTimeSeconds];
  };
  assert.deepEqual(cast(12), [12, 6, 12]);
  assert.deepEqual(cast(13), [13, 7, 13]);
  assert.deepEqual(cast(15), [15, 8, 15]); // ruling 43
  assert.deepEqual(cast(1), [1, 1, 1]);
  assert.deepEqual(cast(12, 2), [12, 8, 12]); // Concentration's added Initiative goes on top
});

test("a better practitioner pays less Mana, rounded down, but always at least 1", () => {
  const mana = (base: number, level: "Apprentice" | "Master" | "Grand Master") =>
    calculatePractitioner({ baseSpellManaCost: base, baseSpellMastery: "Apprentice" }, level).calculation.adjustedManaCost;
  assert.deepEqual([mana(9, "Apprentice"), mana(9, "Master"), mana(4, "Grand Master")], [9, 5, 1]); // 9, 5.4, 0.8
});

test("Mana is taken once and a spell that costs more than is left is refused", () => {
  const pool: ActiveManaPool = { system: "Spellcraft", maximumMana: 10, manaSpent: 0, currentMana: 10, sourceSkillName: "Channeling", sourceSkillPoints: 5,
    baseMagic: 1, spellAccessLevel: "Apprentice", nextLevel: null, nextRequiredMana: null };
  const after = spendActiveManaPool(pool, 6);
  assert.deepEqual([after.manaSpent, after.currentMana], [6, 4]);
  assert.throws(() => spendActiveManaPool(after, 5));
});

// ---- Effects over time ---------------------------------------------------

test("an effect loses one for each Combat Step or Round passed and ends at nothing", () => {
  const at = (roundNumber: number, stepNumber: number, status: "active" | "closed" = "active") => ({ status, roundNumber, stepNumber });
  const passed = getInitiativeDurationTransition(at(1, 4), at(2, 6));
  assert.deepEqual([passed.combatStepBoundaries, passed.combatRoundBoundaries], [2, 1]);
  assert.deepEqual(advanceFiniteDuration(3, 2), { remainingValue: 1, expired: false });
  assert.deepEqual(advanceFiniteDuration(1, 2), { remainingValue: 0, expired: true });
  assert.equal(getInitiativeDurationTransition(at(1, 4), at(1, 4, "closed")).initiativeClosed, true);
});

test("a correction by the G.O.D. does not use up anyone's effects", () => {
  const change = getInitiativeDurationTransition({ status: "active", roundNumber: 1, stepNumber: 1 }, { status: "active", roundNumber: 3, stepNumber: 9 }, "correction");
  assert.deepEqual([change.combatStepBoundaries, change.combatRoundBoundaries], [0, 0]);
});

test("active modifiers on the same thing are added together", () => {
  const modifier = (id: number, amount: number, change: Partial<ActiveModifier> = {}): ActiveModifier => ({ id, characterId: 9, label: "Blessing", channel: "attribute",
    targetKey: "STR", amount, source: {} as ActiveModifier["source"], duration: { kind: "scene", value: null, label: "Scene" }, createdAt: "", endedAt: null, endNote: "", ...change });
  // 5 - 2 = 3. A Dexterity modifier and one that has ended do not count.
  assert.equal(getActiveModifierTotal([modifier(1, 5), modifier(2, -2), modifier(3, 9, { targetKey: "DEX" }), modifier(4, 7, { endedAt: "2026-01-01" })], "attribute", "STR"), 3);
});

// ---- Special and Derived Abilities ---------------------------------------

test("a Special Ability's score is the Character's own points plus what the Race grants", () => {
  assert.equal(specialAbilityScore(4, [{ skillId: 4, points: 12 }, { skillId: 5, points: 40 }], [{ skillId: 4, value: 10 }]), 22);
  assert.equal(specialAbilityPossession(4, [], [{ skillId: 4, value: null }]).possessed, true);
  assert.equal(specialAbilityPossession(4, [{ skillId: 4, points: 0 }]).possessed, false);
});

function useAbility(useLimits: DerivedAbilityUseLimitDefinition[], usedInRounds: number[], costs: DerivedAbilityDefinition["costs"] = []) {
  const ability: DerivedAbilityDefinition = { id: 1, name: "Riposte", description: "", mechanicalEffect: "", acquisitionType: "learned", activationType: "activated",
    sourceSystem: null, sourceExternalId: null, triggers: [], requirements: [], useConditions: [], costs, useLimits, effects: [] };
  return planDerivedAbilityUse({ characterId: 9, ability, manualConfirmed: true,
    resolvedStatus: { abilityId: 1, status: "owned-available", ownershipId: 1, acquisitionMethod: "learned", acquisitionResult: "satisfied", liveResult: "satisfied", possessed: true, available: true },
    eventContext: { encounterId: 3, roundNumber: 2, sceneId: 4, currentInitiative: 5 },
    uses: usedInRounds.map((roundNumber, index) => ({ id: index + 1, characterId: 9, derivedAbilityId: 1, ownershipId: 1, sessionId: 5, sceneId: 4, encounterId: 3,
      roundNumber, eventKey: null, usedAt: "2026-01-01T00:00:00.000Z" })) });
}
const limit = (maximumUses: number, refreshScope: DerivedAbilityUseLimitDefinition["refreshScope"]): DerivedAbilityUseLimitDefinition =>
  ({ sortOrder: 0, maximumUses, refreshScope, refreshKey: null, notes: "" });

test("a Derived Ability used up for this Round comes back next Round", () => {
  assert.equal(useAbility([limit(1, "round")], [1]).limits[0].remaining, 1); // used last Round
  assert.equal(useAbility([limit(1, "round")], [2]).status, "exhausted"); // used this Round
});

test("a Derived Ability limited by Encounter counts every Round of that Encounter", () => {
  assert.equal(useAbility([limit(2, "encounter")], [1]).limits[0].remaining, 1);
  assert.equal(useAbility([limit(2, "encounter")], [1, 2]).status, "exhausted");
});

test("a Derived Ability that costs more Initiative than is left cannot be used", () => {
  const cost = (amount: number): DerivedAbilityDefinition["costs"] => [{ sortOrder: 0, costType: "initiative", amount, resourceKey: null, notes: "" }];
  assert.equal(useAbility([], [], cost(5)).costs[0].status, "automatic");
  assert.equal(useAbility([], [], cost(6)).status, "insufficient-resources");
});

// ---- Quintessence --------------------------------------------------------

test("Quintessence buys Attributes at 5, Fate at 10, quarter steps at 25 and Experience at 10 for 1", () => {
  assert.deepEqual([getQuintessenceCost("attribute", 2), getQuintessenceCost("fatePoints", 1), getQuintessenceCost("hpMultiplier", 1),
    getQuintessenceCost("baseMovement", 1), getQuintessenceCost("baseMagic", 2), getQuintessenceCost("experience", 3)], [10, 10, 25, 25, 50, 3]);
  assert.equal(getExperienceFromQuintessence(3), 30);
});

test("Quintessence a Character does not have cannot be spent", () => {
  const spend = (quantity: number) => getQuintessenceSpendingLedger({ purchaseType: "attribute", quantity, quintessence: 12, totalQuintessence: 0, experience: 0, totalExperience: 0 });
  assert.equal(spend(2).quintessence, 2);
  assert.throws(() => spend(3));
});

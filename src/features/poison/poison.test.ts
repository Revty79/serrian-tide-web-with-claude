import assert from "node:assert/strict";
import { test } from "node:test";
import { validateMechanicalEffect, type MechanicalEffect } from "@/features/mechanical-effects";
import { incomingFactsForEffect, incomingFactsFromFrozenSource } from "@/features/incoming-effects/source-facts";
import { resolveIncomingEffectProposal } from "@/features/incoming-effects/effect-proposal";
import type { IncomingEffectTarget } from "@/features/incoming-effects/models";
import { isPoison, poisonQuestions, type PoisonStanding } from "./poison";

const venom: MechanicalEffect = { kind: "health.damage", amount: 2, application: "full-body", damageType: "Poison", timing: { mode: "over-time", frequency: "combat-rounds", applications: 3, firstApplication: "next-interval" } };
const bite = { kind: "creature-attack" as const, displayName: "Venomous Bite", authoredData: { damageType: "Piercing" } };
const target = (poison?: PoisonStanding, percentage?: number): IncomingEffectTarget => ({
  protection: { target: { kind: "character", characterId: 1 }, natural: [], worn: [], temporary: [], locations: [{ key: "1", name: "Torso" }], issues: [] } as unknown as IncomingEffectTarget["protection"],
  ruleSource: { kind: "race", id: "race:1", name: "Human" }, poison,
  interactionRules: percentage ? { schemaVersion: 1, rules: [{ key: "r", name: "Poison resistance", ruleType: "resistance", percentage, scope: "damage", match: "ALL", notes: "", sortOrder: 0, conditions: [{ key: "d", kind: "damage-type", damageType: "Poison" }] }] } as IncomingEffectTarget["interactionRules"] : null });
const land = (to: IncomingEffectTarget, effect: MechanicalEffect = venom) => resolveIncomingEffectProposal({ effectKey: "venom", effectType: effect.kind, targetParticipantId: 1, authoredValue: { effect }, calculatedValue: effect,
  finalValue: { effect, application: {} }, unit: "Effect", resource: "", applicationSupported: true, godReviewRequired: false, status: "calculated", amendmentReason: "" }, bite, to);
const amount = (result: ReturnType<typeof land>) => (result.finalValue as { effect: { amount: number } }).effect.amount;

test("29: an effect is a poison only when its own Damage Type, or that of its source, says so", () => {
  assert.deepEqual([isPoison("Poison"), isPoison("Piercing / Poison"), isPoison("Piercing"), isPoison(null), isPoison("Venom")], [true, true, false, false, false]);
  const facts = incomingFactsFromFrozenSource(bite);
  assert.equal(incomingFactsForEffect(facts, venom).damageType, "Poison", "venom in a bite that pierces is Poison");
  assert.equal(incomingFactsForEffect(facts, { ...venom, damageType: undefined }).damageType, "Piercing");
  assert.equal(incomingFactsForEffect(facts, { kind: "condition.apply", name: "Venom", description: "", duration: { kind: "scene" } }).damageType, "Piercing", "a name decides nothing");
});

test("29: the type is saved with the effect, and only an approved one", () => {
  const saved = validateMechanicalEffect(JSON.parse(JSON.stringify(venom)));
  assert.deepEqual(saved.valid && saved.effect, venom);
  assert.equal(validateMechanicalEffect({ ...venom, damageType: "Venom" }).valid, false);
  assert.equal(validateMechanicalEffect({ ...venom, damageType: "Poison / Acid" }).valid, false);
  const plain = validateMechanicalEffect({ ...venom, damageType: "" });
  assert.equal(plain.valid && "damageType" in plain.effect, false);
});

test("29: a resistance to Poison lowers the venom, not the bite", () => {
  assert.equal(amount(land(target())), 2);
  assert.equal(amount(land(target(undefined, 50))), 1);
  assert.equal(amount(land(target(undefined, 50), { kind: "health.damage", amount: 2, application: "full-body" })), 2);
});

test("30, 31: Poison Resistance and Poison Immunity stay apart, and neither invents a number", () => {
  const resistance = { name: "Poison Resistance", note: "its effect isn't written down yet" }, immunity = { name: "Poison Immunity 50%", note: "depends on the poison" };
  const asked = land(target({ defenses: [resistance], active: [] }));
  assert.equal(asked.status, "requires-god-ruling");
  assert.match(asked.amendmentReason, /Poison Resistance: its effect isn't written down yet/);
  assert.match(asked.amendmentReason, /Without a ruling it would be 2 damage/);
  assert.doesNotMatch(asked.amendmentReason, /Immunity/);
  assert.deepEqual(poisonQuestions({ defenses: [resistance, immunity], active: [] }, false).length, 2);
  // They only matter against poison.
  assert.equal(land(target({ defenses: [resistance], active: [] }), { kind: "health.damage", amount: 2, application: "full-body" }).status, "calculated");
});

test("29: a second lasting poison waits for the G.O.D.", () => {
  assert.match(land(target({ defenses: [], active: ["Bog Venom"] })).amendmentReason, /Already poisoned by Bog Venom\. /);
  assert.match(land(target({ defenses: [], active: ["Bog Venom", "Ash", "Bog Venom"] })).amendmentReason, /Already poisoned by Bog Venom × 2, Ash\. /);
  assert.equal(land(target({ defenses: [], active: ["Bog Venom"] }), { kind: "health.damage", amount: 2, application: "full-body", damageType: "Poison" }).status, "calculated", "poison that hurts once does not overlap");
});

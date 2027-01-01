import assert from "node:assert/strict";
import test from "node:test";
import { removeRaceEvolutionAdjustments, appliedRaceEvolutionAdjustments, applyRaceEvolutionTransition, emptyRaceEvolutionTransition, normalizeRaceEvolutionTransition, RACE_EVOLUTION_STEP_FIELDS } from "./race-evolution-transition";
import { getCharacterHp } from "@/features/characters/character-rules";
const before = { attributes: [{ attributeKey: "STR", value: 30 }, { attributeKey: "CON", value: 30 }], hpMultiplierSteps: 2, baseMovementSteps: 1, baseMagicSteps: 3 };
test("authored add/set adjustments permanently change the saved steps", () => {
  const after = applyRaceEvolutionTransition({ ...emptyRaceEvolutionTransition(), hpMultiplierSteps: { operation: "add", value: 2 }, baseMovementSteps: { operation: "set", value: 0 } }, before);
  assert.equal(after.hpMultiplierSteps, 4); assert.equal(after.baseMagicSteps, 3); assert.equal(after.baseMovementSteps, 0);
  assert.ok(getCharacterHp(30, 4) > getCharacterHp(30, 2)); assert.equal(before.hpMultiplierSteps, 2);
  assert.deepEqual(applyRaceEvolutionTransition(null, before), before);
});
test("a Race Evolution never changes an actual Attribute, even on an older path that lists one", () => {
  for (const [operation, value] of [["add", 10], ["add", -5], ["set", 90]] as const) {
    const older = { ...emptyRaceEvolutionTransition(), attributes: [{ key: "STR" as const, operation, value }, { key: "DEX" as const, operation, value }], baseMagicSteps: { operation: "add" as const, value: 1 } };
    assert.deepEqual(applyRaceEvolutionTransition(older, before), { ...before, baseMagicSteps: 4 });
    assert.equal(normalizeRaceEvolutionTransition(older).attributes.length, 2, "what the path says is kept");
  }
});
test("history snapshots actual deltas, including signed decreases, unchanged values and Set differences", () => {
  const original = { ...before, attributes: [...before.attributes, { attributeKey: "CHR", value: 30 }] };
  // An event from before an Evolution stopped changing Attributes.
  const after = { ...original, attributes: [{ attributeKey: "STR", value: 40 }, { attributeKey: "CON", value: 30 }, { attributeKey: "CHR", value: 25 }], hpMultiplierSteps: 0, baseMagicSteps: 4 };
  const applied = appliedRaceEvolutionAdjustments(original, after);
  assert.deepEqual(applied, { attributeAdjustments: { STR: 10, CON: 0, CHR: -5 }, hpMultiplierStepsAdjustment: -2, baseMovementStepsAdjustment: 0, baseMagicStepsAdjustment: 1 });
});
test("explicit zero adjustments preserve saved mechanics and every negative step result rejects without mutating the input", () => {
  const zero = { operation: "add" as const, value: 0 };
  const profile = { ...emptyRaceEvolutionTransition(), hpMultiplierSteps: zero, baseMovementSteps: zero, baseMagicSteps: zero };
  assert.deepEqual(applyRaceEvolutionTransition(profile, before), before);
  const original = structuredClone(before);
  for (const key of RACE_EVOLUTION_STEP_FIELDS) {
    assert.throws(() => applyRaceEvolutionTransition({ ...profile, [key]: { operation: "add", value: -before[key] - 1 } }, before), /Nothing will be clamped/);
    assert.deepEqual(before, original);
  }
});
test("invalid keys, duplicates, unknown fields, nonfinite values, negative outcomes and fractional steps fail closed", () => {
  for (const value of [Infinity, NaN, -Infinity]) assert.throws(() => normalizeRaceEvolutionTransition({ ...emptyRaceEvolutionTransition(), attributes: [{ key: "STR", operation: "add", value }] }));
  assert.throws(() => normalizeRaceEvolutionTransition({ ...emptyRaceEvolutionTransition(), hpMultiplierSteps: { operation: "add", value: .5 } }));
  assert.throws(() => normalizeRaceEvolutionTransition({ ...emptyRaceEvolutionTransition(), attributes: [{ key: "STR", operation: "add", value: 1 }, { key: "STR", operation: "set", value: 2 }] }), /at most once/);
});

test("Return removes signed contributions from current values, retaining later gains and validating every saved field",()=>{
  const current={attributes:['STR','DEX','CON','INT','WIS','CHR'].map(attributeKey=>({attributeKey,value:45})),hpMultiplierSteps:4,baseMovementSteps:2,baseMagicSteps:5};
  const applied={attributeAdjustments:{STR:10,CON:-15},hpMultiplierStepsAdjustment:-2,baseMovementStepsAdjustment:0,baseMagicStepsAdjustment:2};
  const restored=removeRaceEvolutionAdjustments(current,applied);
  assert.equal(restored.attributes[0].value,35);assert.equal(restored.attributes[2].value,60);assert.equal(restored.hpMultiplierSteps,6);assert.equal(restored.baseMagicSteps,3);assert.equal(current.attributes[0].value,45);
  for(const value of [NaN,Infinity,-Infinity,null]) assert.throws(()=>removeRaceEvolutionAdjustments(current,{...applied,attributeAdjustments:{STR:value as number}}),/valid/);
  for(const value of [0.5,NaN,Infinity,6]) assert.throws(()=>removeRaceEvolutionAdjustments(current,{...applied,baseMagicStepsAdjustment:value}));
  assert.throws(()=>removeRaceEvolutionAdjustments(current,{...applied,attributeAdjustments:{STR:46}}),/nothing will be clamped/);
  assert.throws(()=>removeRaceEvolutionAdjustments({...current,attributes:current.attributes.slice(1)},applied),/one saved STR/);
});

test("legacy reversal evidence must contain finite saved values, unique Attributes and valid whole steps",()=>{
  for(const value of [NaN,Infinity,null]) assert.throws(()=>appliedRaceEvolutionAdjustments({...before,attributes:[{attributeKey:'STR',value:value as number}]},before),/invalid/);
  assert.throws(()=>appliedRaceEvolutionAdjustments({...before,hpMultiplierSteps:0.5},before),/invalid/);
  assert.throws(()=>appliedRaceEvolutionAdjustments({...before,attributes:[...before.attributes,before.attributes[0]]},before),/invalid/);
});

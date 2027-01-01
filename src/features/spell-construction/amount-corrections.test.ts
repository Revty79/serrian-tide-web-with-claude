import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { imported, named } from "../../../tests/fixtures/imported-spell";
import { amountCorrections, amountState, bonusCorrections, correctAmounts } from "./amount-corrections";
import { calculateSpell } from "./engine/calculateSpell";
import { resolveProgressiveSpellForLevel } from "./engine/progressiveSpell";
import { validateSpell } from "./engine/validateSpell";
import { PRACTITIONER_LEVELS } from "./models/rules";
import { adaptSpellToMechanicalEffects } from "./mechanical-effects-adapter";
import { analyzeSpellTargetGroups } from "./spell-target-groups";
import { parseSpellDocument } from "./spellDocumentCodec";

function dealt(spell: ReturnType<typeof imported>) {
  const adapted = adaptSpellToMechanicalEffects(spell);
  assert.ok(adapted.valid);
  const cast = adapted.effects.filter(({ definition }) => definition.effect.kind === "health.damage"), { groups, groupByEffectId } = analyzeSpellTargetGroups(spell, cast);
  return cast.map(({ spellEffectId, definition, damageType }) => [definition.effect.kind === "health.damage" && definition.effect.amount, damageType ?? null, groups.find(({ id }) => id === groupByEffectId.get(spellEffectId))?.kind]);
}

test("every Spell on the list goes from waiting to done, and only once", () => {
  assert.equal(amountCorrections.length, 81);
  assert.equal(new Set(amountCorrections.map(({ id }) => id)).size, 81);
  for (const correction of [...amountCorrections, ...bonusCorrections]) {
    const before = imported(correction), untouched = structuredClone(before);
    assert.equal(amountState(before, correction), "waiting", correction.name);
    const after = parseSpellDocument(JSON.stringify(correctAmounts(before, correction)));
    assert.deepEqual(before, untouched);
    assert.equal(amountState(after, correction), "done", correction.name);
    assert.deepEqual(validateSpell(after).issues.filter(({ id }) => id.startsWith("empty-container")), [], correction.name);
  }
});

test("a Spell that someone has changed since is left alone", () => {
  const correction = named("Scorching Ray"), spell = imported(correction), [effect] = spell.containers[0].effects;
  effect.quantity = 7;
  assert.equal(amountState(spell, correction), "changed");
  Object.assign(effect, { quantity: 1, damageType: "Cold" });
  assert.equal(amountState(spell, correction), "changed");
  assert.equal(amountState({ ...imported(correction), id: "another" }, correction), "changed");
});

test("the damage reaches the people in the text", () => {
  const corrected = (name: string) => dealt(correctAmounts(imported(named(name)), named(name)));
  assert.deepEqual(corrected("Cataclysm"), [[8, "Fire", "aoe"], [8, null, "aoe"], [6, "Blunt", "aoe"]]);
  // Aimed at the caster before.
  assert.deepEqual(corrected("Seismic Fury"), [[9, null, "aoe"]]);
  // 2 for the first target and 1 for three more.
  const chain = correctAmounts(imported(named("Lightning Chain")), named("Lightning Chain"));
  assert.deepEqual(chain.containers.map(({ effects, multiTarget }) => [effects[0].quantity, multiTarget?.additionalTargets ?? 0]), [[2, 0], [1, 2]]);
  // The made-up target is gone. Its range and duration stay with the area.
  const [storm, ...rest] = correctAmounts(imported(named("Storm Nexus")), named("Storm Nexus")).containers;
  assert.deepEqual([rest.length, storm.containerRuleId, storm.rangeRuleId, storm.durations.length], [0, "aoe", "long", 1]);
});

test("a bonus for a weapon and damage that comes later are not dealt by casting", () => {
  const sigil = correctAmounts(imported(named("Edge Sigil")), named("Edge Sigil")), buried = correctAmounts(imported(named("Avalanche")), named("Avalanche"));
  assert.deepEqual(dealt(sigil), []);
  assert.deepEqual(dealt(buried), [[4, null, "target"]]);
  const told = (spell: typeof sigil) => { const adapted = adaptSpellToMechanicalEffects(spell); assert.ok(adapted.valid); return adapted.effects.flatMap(({ definition: { effect } }) => effect.kind === "manual" ? [effect.description] : []); };
  assert.match(told(sigil)[0], /^Adds 6 damage to each hit with the chosen weapon while the Spell lasts\.\nResonant, each hit: one weapon$/);
  assert.match(told(buried)[0], /^1 damage, only when this happens\. .*\nEach Round until freed: those who are buried$/);
});

// The Spells a new site starts with.
const { records } = JSON.parse(readFileSync("data/canon/source/serrian-tide-spell-seed.json", "utf8")) as { records: { spell: { id: string } }[] };
const starting = (id: string) => parseSpellDocument(JSON.stringify(records.find(({ spell }) => spell.id === id)!.spell));
const starter = (name: string) => starting(named(name).id);

test("a bonus or penalty is what the text says: +5% gives 5%, not 25% (owner's ruling)", () => {
  assert.equal(bonusCorrections.length, 41);
  for (const { name, parts } of bonusCorrections) for (const { was, now } of parts) {
    // Half is 50%: of 10 damage from fire, 5 is left.
    const [, sign, number, percent] = /^([+−])(\d+)(%?)/.exec(now!.description.replace(/^Halves /, "+50% "))!;
    // The rules count +5% or +1 for each.
    assert.deepEqual([now!.quantity * (percent ? 5 : 1), now!.ruleId, now!.ruleId], [Number(number), sign === "+" ? "buff" : "debuff", was!.ruleId], `${name}: ${now!.description}`);
  }
  const buckler = bonusCorrections.find(({ name }) => name === "Force Buckler")!, before = starting(buckler.id), after = correctAmounts(before, buckler);
  assert.match(before.description, /^Buff: \+10% to defense/);
  assert.deepEqual([before, after].map(spell => [spell.containers[0].effects[0].quantity * 5, calculateSpell(spell).baseSpellManaCost]), [[50, 15], [10, 7]]);
});

test("correcting a bonus keeps who it is for", () => {
  const field = bonusCorrections.find(({ name }) => name === "Biofeedback Field")!, spell = starting(field.id);
  spell.containers[0].effects.forEach((effect, i) => { effect.affects = i ? "enemies" : "allies"; });
  assert.deepEqual(correctAmounts(spell, field).containers[0].effects.map(({ quantity, affects }) => [quantity, affects]), [[2, "allies"], [1, "enemies"]]);
});

test("the five whose amounts were only in their notes say what they do", () => {
  // One extra damage on each hit, not two at once to whoever holds the weapon.
  const spark = starter("Weapon Spark"), [weapon] = spark.containers;
  assert.deepEqual([dealt(spark), weapon.effects.filter(({ ruleId }) => ruleId === "damage").map(({ quantity, damageApplication }) => [quantity, damageApplication])], [[], [[1, "weapon-hits"]]]);
  assert.match(spark.description, /fire, frost, lightning or arcane/);
  // A step is 5%, so +10% is 2 steps and −25% is 5.
  const steps = (name: string) => starter(name).containers.flatMap(({ effects }) => effects.filter(({ ruleId }) => ["buff", "debuff"].includes(ruleId)).map(({ quantity }) => quantity));
  assert.deepEqual(["Pale Legion", "Crown of Thorns", "Hive Dominion"].map(steps), [[2], [2, 2], [5, 5]]);
  // Obeying costs nothing. Everyone in the hive is drained, not one chosen person.
  assert.deepEqual([dealt(starter("Crown of Thorns")), dealt(starter("Hive Dominion"))], [[], [[1, null, "aoe"]]]);
  assert.deepEqual(starter("Hive Dominion").containers.map(({ containerRuleId, effects }) => [containerRuleId, effects.some(({ ruleId }) => ruleId === "transfer-life-force")]), [["target", false], ["aoe", true], ["control", false]]);
});

test("Vital Wellspring grows with its caster", () => {
  const spell = starter("Vital Wellspring");
  const at = PRACTITIONER_LEVELS.map(level => {
    const { resolvedSpell, validation, castingCalculation } = resolveProgressiveSpellForLevel(spell, level), { groups: [group] } = analyzeSpellTargetGroups(resolvedSpell, adaptSpellToMechanicalEffects(resolvedSpell).effects), [heal] = resolvedSpell.containers[0].effects;
    assert.deepEqual(validation.issues.filter(({ severity }) => severity === "ERROR"), [], level); assert.equal(castingCalculation.baseSpellManaCost, 13);
    return [heal.quantity, resolvedSpell.containers[0].containerRuleId, group.capacity, heal.affects ?? null];
  });
  assert.deepEqual(at, [[1, "target", 1, null], [2, "target", 1, null], [3, "target", 3, null], [5, "aoe", null, "allies"], [10, "aoe", null, "allies"]]);
});

test("only a damage part can say when it applies", () => {
  const spell = imported(named("Cellular Mend"));
  assert.throws(() => parseSpellDocument({ ...spell, containers: [{ ...spell.containers[0], effects: [{ ...spell.containers[0].effects[0], damageApplication: "later" }] }] }));
  const ray = imported(named("Scorching Ray"));
  assert.throws(() => parseSpellDocument({ ...ray, containers: [{ ...ray.containers[0], effects: [{ ...ray.containers[0].effects[0], damageApplication: "sometimes" }] }] }));
});

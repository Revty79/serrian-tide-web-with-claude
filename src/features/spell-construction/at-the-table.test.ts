import assert from "node:assert/strict";
import test from "node:test";
import { castAtTable, changeOf, changesAtTable, everyPart, inSuccessesKey, openAtTable, resized, resizedPart, settleAtTable, tablePrice, withChange } from "./at-the-table";
import { calculateSpell } from "./engine/calculateSpell";
import { validateSpell } from "./engine/validateSpell";
import { adaptSpellToMechanicalEffects } from "./mechanical-effects-adapter";
import { createEmptySpell } from "./utilities/spellFactory";
import type { EffectSelection, SpellContainer, SpellDocument } from "./models/spell";

const part = (id: string, ruleId: string, quantity = 1, more: Partial<EffectSelection> = {}): EffectSelection => ({ id, ruleId, quantity, ...more });
const box = (effects: EffectSelection[], more: Partial<SpellContainer> = {}): SpellContainer => ({ id: "box", containerRuleId: "target", rangeRuleId: "touch", effects, modifiers: [],
  durations: [{ id: "lasts", ruleId: "combat-round", quantity: 0 }], children: [], ...more });
const spell = (container: SpellContainer, more: Partial<SpellDocument> = {}): SpellDocument => ({ ...createEmptySpell(), id: "flame", name: "Flame Dart", sphere: "Fire", containers: [container], ...more });
// Target 1, Touch 2, Combat Round 5, 3 damage 7, +10% attack 3: 18 Mana.
const attack = withChange(part("bold", "buff", 2), "attack", "Flame Dart");
const dart = spell(box([part("burn", "damage", 3, { damageType: "Fire" }), attack]));
const edit = (from: SpellDocument, change: (copy: SpellDocument) => void) => { const copy = structuredClone(from); change(copy); return copy; };

test("taking a part out of a known Spell lowers its cost by what that part cost, and a new part costs what the Spell creator asks", () => {
  assert.equal(calculateSpell(dart).totalMana, 18);
  const without = edit(dart, copy => { copy.containers[0]!.effects.pop(); });
  assert.equal(tablePrice(without, dart, "Novice").baseSpellManaCost, 15);
  assert.deepEqual(changesAtTable(dart, without), [{ kind: "removed", text: "Buff 2", mana: -3 }]);
  const more = edit(dart, copy => {
    copy.containers[0]!.effects[0]!.quantity = 5;
    copy.containers[0]!.rangeRuleId = "long";
    copy.modifiers.push({ id: "add", ruleId: "include-target", quantity: 2 });
  });
  assert.deepEqual(changesAtTable(dart, more), [{ kind: "changed", text: "Damage: 3 → 5", mana: 4 }, { kind: "changed", text: "Touch → Long (120 ft)", mana: 5 }, { kind: "added", text: "Include Target 2", mana: 3 }]);
  assert.equal(tablePrice(more, dart, "Novice").baseSpellManaCost, 30);
  assert.equal(tablePrice(more, null, "Novice").baseSpellManaCost, 30, "the same Spell made from nothing costs the same");
});

test("Concentration takes 2 Mana off and adds 2 Initiative for each point, as in the Spell creator", () => {
  const slow = edit(dart, copy => { copy.modifiers.push({ id: "mind", ruleId: "concentration", quantity: 3 }); });
  assert.deepEqual(tablePrice(slow, dart, "Novice"), { baseSpellManaCost: 12, baseSpellMastery: "Novice", castingTimeAdjustment: 6 });
  const cast = castAtTable(slow, dart, "Novice", "have-spell");
  assert.deepEqual([cast.finalCastingMana, cast.finalCombatCastingTime], [12, 12]);
  assert.deepEqual(changesAtTable(slow, dart), [{ kind: "removed", text: "Concentration 3", mana: 6 }]);
});

test("a Spell made on the fly follows the rules for casting a Spell that one doesn't have", () => {
  const costs = (["have-framework", "no-framework", "no-open-framework-slot"] as const).map(circumstance => castAtTable(dart, null, "Novice", circumstance).finalCastingMana);
  assert.deepEqual(costs, [22, 27, 31]);
  assert.equal(castAtTable(dart, dart, "Novice", "have-spell").finalCastingMana, 18);
});

test("a growing Spell opens as it is at the caster's level, and keeps the price it has there", () => {
  const grows = edit(dart, copy => {
    copy.modifiers.push({ id: "grows", ruleId: "progressive-spell", quantity: 1 });
    copy.progressive.enabled = true;
    copy.progressive.milestones.find(({ level }) => level === "Master")!.changes = [{ kind: "set-effect", containerId: "box", effect: part("burn", "damage", 9, { damageType: "Fire" }) }];
  });
  const opened = openAtTable(grows, "Master");
  assert.equal(opened.containers[0]!.effects[0]!.quantity, 9);
  assert.deepEqual([opened.modifiers, opened.progressive.enabled], [[], false]);
  assert.equal(openAtTable(grows, "Novice").containers[0]!.effects[0]!.quantity, 3);
  // The growing Spell costs 21 at every level. Only the change counts: 1 more damage is 2 Mana.
  assert.equal(tablePrice(opened, grows, "Master").baseSpellManaCost, 21);
  assert.equal(tablePrice(edit(opened, copy => { copy.containers[0]!.effects[0]!.quantity = 10; }), grows, "Master").baseSpellManaCost, 23);
});

test("what a bonus gives follows its size", () => {
  const amount = (effect: EffectSelection) => { const does = effect.runtimeApplication?.effect; return does?.kind === "modifier.apply" ? does.amount : null; };
  assert.equal(amount(attack), 10);
  assert.equal(amount(resized(attack, 3, "Flame Dart")), 15);
  assert.equal(amount(resized(attack, 3, "Flame Dart", attack)), 15);
  assert.deepEqual([amount(withChange(part("x", "debuff", 2), "STR", "")), amount(withChange(part("x", "decelerate-slow", 2), "initiative", ""))], [-2, -2]);
  assert.equal(changeOf(withChange(attack, "", "")), "", "the G.O.D. applies it");
  // A known Spell of 2 steps that gives +1: 3 steps would be one and a half.
  const odd = { ...attack, runtimeApplication: { ...attack.runtimeApplication!, effect: { ...attack.runtimeApplication!.effect, amount: 1 } } } as EffectSelection;
  assert.equal(resized(odd, 3, "Flame Dart", odd).runtimeApplication, undefined);
  assert.equal(amount(resized(odd, 4, "Flame Dart", odd)), 2);
});

test("only what the price pays for counts, whatever someone sends", () => {
  const cheat = edit(dart, copy => {
    copy.name = "Something else";
    copy.containers[0]!.effects[1]!.runtimeApplication!.effect = { ...attack.runtimeApplication!.effect, amount: 95 } as never;
    copy.containers[0]!.effects.push({ ...withChange(part("new", "debuff", 1), "defense", "x"), damageApplication: "weapon-hits" });
    copy.containers[0]!.effects[2]!.runtimeApplication!.effect = { ...copy.containers[0]!.effects[2]!.runtimeApplication!.effect, amount: -95, duration: { kind: "until-removed", value: null } } as never;
    copy.modifiers.push({ id: "grows", ruleId: "progressive-spell", quantity: 1 });
  });
  const settled = settleAtTable(cheat, dart), [burn, bold, fresh] = settled.containers[0]!.effects;
  assert.equal(settled.name, "Flame Dart");
  assert.deepEqual(settled.modifiers, []);
  assert.deepEqual([burn, bold], dart.containers[0]!.effects);
  assert.deepEqual(fresh, withChange(part("new", "debuff", 1), "defense", "Flame Dart"));
  const made = settleAtTable({ ...cheat, name: " My Spell " }, null);
  assert.deepEqual([made.name, made.containers[0]!.effects[1]!.runtimeApplication?.effect], ["My Spell", { ...attack.runtimeApplication!.effect, label: "My Spell" }]);
  for (const settledSpell of [settled, made]) {
    assert.deepEqual(validateSpell(settledSpell).issues.filter(({ severity }) => severity === "ERROR"), []);
    assert.equal(adaptSpellToMechanicalEffects(settledSpell).valid, true);
  }
});

test("who a part is for, and what it does, shows as a change without a price", () => {
  const sided = edit(dart, copy => { copy.containers[0]!.effects[1]!.affects = "allies"; copy.containers[0]!.effects[0]!.damageType = "Cold"; });
  assert.deepEqual(changesAtTable(dart, sided).map(({ text, mana }) => [text, mana]), [["Damage: Cold", 0], ["Buff: allies only, Attack rolls", 0]]);
});

test("the full body costs double at the table too, and the server keeps it", () => {
  const whole = edit(dart, copy => { copy.containers[0]!.effects[0]!.fullBody = true; }), hurt = everyPart(dart)[0]!, mana = calculateSpell(dart).breakdown.find(({ id }) => id === hurt.id)!.cost;
  assert.deepEqual(changesAtTable(dart, whole).map(({ text, mana: more }) => [text, more]), [[`Damage: ${[hurt.damageType, "the whole body"].filter(Boolean).join(", ")}`, mana]]);
  assert.deepEqual(changesAtTable(whole, dart).map(({ text, mana: less }) => [text, less]), [[`Damage: ${[hurt.damageType, "one part"].filter(Boolean).join(", ")}`, -mana]]);
  assert.equal(tablePrice(whole, dart, "Novice").baseSpellManaCost - tablePrice(dart, dart, "Novice").baseSpellManaCost, mana);
  assert.equal(everyPart(settleAtTable(whole, dart))[0]!.fullBody, true);
});

test("a bonus in successes costs twice as much as the same one in percent (owner, January 1, 2027)", () => {
  const percent = spell(box([attack])), successes = spell(box([withChange(attack, inSuccessesKey("attack"), "Flame Dart")]));
  const [does] = everyPart(successes);
  assert.deepEqual(does!.runtimeApplication!.effect, { kind: "modifier.apply", label: "Flame Dart", channel: "roll", targetKey: "successes:attack", amount: 2, duration: { kind: "combat-steps", value: 1 } });
  // Target 1, Touch 2, Combat Round 5. Two increments of a Buff cost 3, or 6 in successes.
  assert.deepEqual([calculateSpell(percent).totalMana, calculateSpell(successes).totalMana], [11, 14]);
  assert.equal(inSuccessesKey(changeOf(does!)), "attack", "and back again");
  assert.equal(inSuccessesKey("damage"), "", "only rolls have successes");
  assert.deepEqual(everyPart(settleAtTable(successes, null))[0], does, "the server keeps it");
});

test("morale, resistance and the others without a number on the sheet are a condition with its size in the name", () => {
  const afraid = withChange(part("fear", "debuff", 2), "morale", "Dread Song");
  assert.deepEqual(afraid.runtimeApplication, { effect: { kind: "condition.apply", name: "−10% morale", description: "Dread Song", duration: { kind: "combat-steps", value: 1 } }, harmful: true, durationSource: "construction" });
  assert.equal(changeOf(afraid), "morale");
  assert.equal(calculateSpell(spell(box([afraid]))).totalMana, 11, "it costs what any Debuff of 2 does");
});

test("in the Spell creator the amount follows the increments, until someone sets another", () => {
  const long = { ...attack, runtimeApplication: { ...attack.runtimeApplication!, durationSource: "explicit" as const, effect: { ...attack.runtimeApplication!.effect, duration: { kind: "combat-rounds" as const, value: 3 } } } };
  const grown = resizedPart(long, 4).runtimeApplication!;
  assert.deepEqual([grown.effect, grown.durationSource], [{ ...long.runtimeApplication.effect, amount: 20 }, "explicit"]);
  const own = { ...attack, runtimeApplication: { ...attack.runtimeApplication!, effect: { ...attack.runtimeApplication!.effect, amount: 7 } } } as EffectSelection;
  assert.deepEqual(resizedPart(own, 4), { ...own, quantity: 4 });
});

test("one part changes one thing, so a second one in it is pointed out", () => {
  const two = { ...attack, runtimeApplication: { ...attack.runtimeApplication!, also: [attack.runtimeApplication!.effect] } };
  const warned = (effect: EffectSelection) => validateSpell(spell(box([effect]))).issues.some(({ id }) => id === "effect-several-changes:bold");
  assert.deepEqual([warned(two), warned(attack), warned({ ...two, runtimeApplication: { ...two.runtimeApplication, also: [{ kind: "condition.apply", name: "Slow", description: "", duration: { kind: "scene", value: null } }] } })], [true, false, false]);
});

import assert from "node:assert/strict";
import test from "node:test";

import { castingTerms, usingComponents } from "./casting-terms";
import { calculateSpell } from "./engine/calculateSpell";
import type { ModifierSelection, SpellDocument } from "./models/spell";
import { createContainer, createEmptySpell } from "./utilities/spellFactory";

const uses = (ruleId: string, quantity = 1, description?: string): ModifierSelection => ({ id: ruleId + quantity, ruleId, quantity, description });
/** One damage part, with these modifiers on the whole Spell and these inside its container. */
function spell(modifiers: ModifierSelection[], inside: ModifierSelection[] = []): SpellDocument {
  const container = createContainer("target");
  return { ...createEmptySpell(), modifiers, containers: [{ ...container, modifiers: inside, effects: [{ id: "burn", ruleId: "damage", quantity: 8, damageType: "Fire" }] }] };
}

test("only what a Spell was made with counts when it is cast", () => {
  assert.deepEqual(castingTerms(spell([])), {});
  assert.deepEqual(castingTerms(spell([uses("concentration", 2), uses("backlash-risk", 0)])), {});
  assert.deepEqual(castingTerms(spell([uses("release-delayed"), uses("backlash-risk", 2)])), { delayed: true, backlash: true });
  assert.deepEqual(castingTerms(spell([uses("environmental-dependency", 1, "Weaker in the rain")], [uses("environmental-dependency")])), { surroundings: { about: "Weaker in the rain" } });
  assert.deepEqual(castingTerms(spell([uses("component-requirement", 1, "Ash")], [uses("component-requirement", 2, "Oil")])), { components: { count: 3, about: "Ash · Oil" } });
});

test("each component that isn't used puts its 2 Mana back, and nothing else changes", () => {
  const whole = spell([uses("concentration", 1), uses("component-requirement", 2)], [uses("component-requirement", 1)]), price = (used: number) => calculateSpell(usingComponents(whole, used)).totalMana;
  const all = price(3);
  assert.deepEqual([price(2), price(1), price(0)], [all + 2, all + 4, all + 6]);
  assert.deepEqual(usingComponents(whole, 3), whole);
  const none = usingComponents(whole, 0);
  assert.deepEqual([none.modifiers.map(({ ruleId }) => ruleId), none.containers[0].modifiers, none.containers[0].effects], [["concentration"], [], whole.containers[0].effects]);
  for (const wrong of [-1, 4, 0.5]) assert.throws(() => usingComponents(whole, wrong), /Use up to 3 components/);
  assert.throws(() => usingComponents(spell([]), 1), /has no component/);
});

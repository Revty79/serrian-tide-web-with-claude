import assert from "node:assert/strict";
import test from "node:test";
import { abilityRoll } from "@/features/tabletop-operations/ability-roll";

test("an Ability with nothing written about a roll just works", () => {
  assert.equal(abilityRoll(null, "Sees in the dark.", ""), "automatic");
  assert.equal(abilityRoll({ resolutionMode: "automatic", fixedRollTarget: null }, "On a successful roll, it burns."), "automatic");
});

test("a written roll is asked for", () => {
  assert.equal(abilityRoll({ resolutionMode: "fixed-roll", fixedRollTarget: 65 }), "fixed-roll");
  assert.equal(abilityRoll({ resolutionMode: "manual", fixedRollTarget: null }), "manual");
  assert.equal(abilityRoll(null, "", "On a successful roll, the attribute rises."), "manual");
  assert.equal(abilityRoll(null, "Requires a control check."), "manual");
  assert.equal(abilityRoll(null, "A scroll, a checkerboard and a troll."), "automatic");
});

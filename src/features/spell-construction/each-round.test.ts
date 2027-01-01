import assert from "node:assert/strict";
import test from "node:test";

import { describeEachRound, eachRound, longest } from "./each-round";

const round = (description: string, steps = 0) => [{ id: "a", ruleId: "combat-round", quantity: 0, description }, ...steps ? [{ id: "b", ruleId: "lingering", quantity: steps, description }] : []];

test("how long a Spell acts each Round is read from its own words", () => {
  const says = "Each Round: everyone in the area";
  assert.deepEqual(eachRound(says, round("Combat Round")), { rounds: 1 });
  // The number in parentheses is what the Round costs in Mana.
  assert.deepEqual(eachRound(says, round("Combat Round (5)")), { rounds: 1 });
  assert.deepEqual(eachRound(says, round("2 Combat Rounds")), { rounds: 2 });
  assert.deepEqual(eachRound(says, round("3 Combat Rounds + Lingering (10 steps)", 10)), { rounds: 3, more: 10 });
  assert.deepEqual(eachRound(says, round("Lingering (3 rounds)", 3)), { rounds: 3 });
  assert.deepEqual(eachRound(says, round("Combat Round + Lingering (2 steps)", 2)), { rounds: 1, more: 2 });
  assert.deepEqual(eachRound(says, round("Combat Round (renewable)")), { rounds: 1, open: true });
  assert.deepEqual(eachRound("Each Round until freed: those who are buried", round("Combat Round")), { rounds: 1, open: true });
  assert.deepEqual(eachRound(says, []), { rounds: 1 });
  assert.deepEqual(eachRound(says, [{ id: "a", ruleId: "one-scene", quantity: 0, description: "" }]), { rounds: 1, open: true });
});

test("what happens once doesn't come back", () => {
  for (const says of [undefined, "", "Once: everyone in the area", "Once, after the Spell ends", "+5% for a Round"]) assert.equal(eachRound(says, round("3 Combat Rounds")), undefined);
});

test("the Spell creator says what it understood", () => {
  assert.equal(describeEachRound({ rounds: 1 }), "Acts each Round · 1 Round");
  assert.equal(describeEachRound({ rounds: 3, more: 10 }), "Acts each Round · 3 Rounds, may linger 10 more");
  assert.equal(describeEachRound({ rounds: 1, open: true }), "Acts each Round · 1 Round, then until the G.O.D. ends it");
});

test("a Spell goes on for as long as its longest part", () => {
  assert.equal(longest([]), undefined);
  assert.deepEqual(longest([{ rounds: 1, more: 2 }, { rounds: 3 }]), { rounds: 3, more: 2 });
  assert.deepEqual(longest([{ rounds: 1, open: true }, { rounds: 2 }]), { rounds: 2, open: true });
});

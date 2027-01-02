import assert from "node:assert/strict";
import test from "node:test";

import { modifierChange } from "@/features/mechanical-effects/summaries";

import { isForNextRoll, modifierName, rollModifiersFor, withTemporaryAttributes, type RollModifierSource } from "./roll-modifiers";

const roll = (targetKey: string, amount: number, label = targetKey): RollModifierSource => ({ channel: "roll", targetKey, amount, label });
const counts = (modifiers: RollModifierSource[], kind: "attack" | "defense" | "other", skillIds?: number[]) =>
  rollModifiersFor(modifiers, { kind, skillIds }).map(({ label }) => label);

test("a bonus counts for the rolls it names, and they add up (ruling 46)", () => {
  const all = [roll("all", 10), roll("attack", 15), roll("defense", -5), roll("next:all", 20), roll("next:defense", 5), { channel: "skill", targetKey: "skill:7", amount: 5, label: "Skill" }];
  assert.deepEqual(counts(all, "attack"), ["all", "attack", "next:all"]);
  assert.deepEqual(counts(all, "defense"), ["all", "defense", "next:all", "next:defense"]);
  assert.deepEqual(counts(all, "other"), ["all", "next:all"]);
  assert.deepEqual(counts(all, "other", [7]), ["all", "next:all", "Skill"]);
  assert.deepEqual(counts(all, "other", [70]), ["all", "next:all"]);
  assert.deepEqual(rollModifiersFor([roll("all", 10), roll("all", -5), roll("all", 0)], { kind: "attack" }), [
    { kind: "bonus", label: "all", magnitude: 10 }, { kind: "penalty", label: "all", magnitude: 5 }]);
});

test("a bonus for Dodge rolls counts for a Dodge, and for no Block or Parry", () => {
  const steady = [roll("dodge", 5), roll("defense", 10)], names = (dodge: boolean) => rollModifiersFor(steady, { kind: "defense", dodge }).map(({ label }) => label);
  assert.deepEqual([names(true), names(false), counts(steady, "attack")], [["dodge", "defense"], ["defense"], []]);
  assert.equal(modifierChange(steady[0]! as never), "+5% · dodge rolls");
});

test("a bonus in successes counts for its rolls and says so", () => {
  const more = [roll("successes:attack", 2, "Battle Hymn"), roll("successes:all", -1, "Dread"), roll("attack", 10)];
  assert.deepEqual(rollModifiersFor(more, { kind: "attack" }), [{ kind: "bonus", label: "Battle Hymn", magnitude: 2, successes: true }, { kind: "penalty", label: "Dread", magnitude: 1, successes: true },
    { kind: "bonus", label: "attack", magnitude: 10 }]);
  assert.deepEqual(counts(more, "defense"), ["Dread"]);
  assert.deepEqual([modifierChange(more[0]! as never), modifierChange(more[1]! as never)], ["+2 successes · attack rolls", "−1 success · every roll"]);
});

test("only a bonus for the next roll is used up by it", () => {
  assert.deepEqual([roll("next:attack", 5), roll("attack", 5), { ...roll("next:attack", 5), channel: "skill" }].map(isForNextRoll), [true, false, false]);
});

test("damage, Soak and Attributes are never added to a roll", () => {
  assert.deepEqual(counts(["damage", "soak", "initiative", "attribute"].map(channel => ({ channel, targetKey: "all", amount: 5, label: channel })), "attack"), []);
});

test("the source is named once", () => {
  assert.equal(modifierName({ from: "Whispered Fate", label: "Whispered Fate" }), "Whispered Fate");
  assert.equal(modifierName({ from: "Old Ring", label: "Steady hand" }), "Old Ring: Steady hand");
  assert.equal(modifierName({ label: "Steady hand" }), "Steady hand");
});

test("a Spell can lower an Attribute, but not below 0", () => {
  const changes = [{ channel: "attribute", targetKey: "STR", amount: -2 }, { channel: "attribute", targetKey: "DEX", amount: -9 }, { channel: "attribute", targetKey: "CHR", amount: 2 }, { channel: "soak", targetKey: "STR", amount: 5 }];
  const own = { STR: 30, DEX: 5, CON: 20 };
  assert.deepEqual(withTemporaryAttributes(own, changes), { STR: 28, DEX: 0, CON: 20 });
  assert.deepEqual(own, { STR: 30, DEX: 5, CON: 20 });
});

test("what a bonus changes, in words", () => {
  const say = (channel: "roll" | "attribute" | "initiative" | "soak" | "damage" | "movement", targetKey: string, amount: number) => modifierChange({ channel, targetKey, amount });
  assert.deepEqual([say("roll", "attack", 10), say("roll", "next:all", -5), say("attribute", "STR", -2), say("initiative", "self", 3), say("soak", "self", 1), say("damage", "self", -4), say("movement", "movement:Land", 5)],
    ["+10% · attack rolls", "−5% · the next roll", "−2 STR", "+3 Initiative", "+1 Soak", "−4 damage", "+5 Land Movement"]);
});

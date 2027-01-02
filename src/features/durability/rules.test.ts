import assert from "node:assert/strict";
import { test } from "node:test";
import type { IncomingEffectResolution } from "@/features/incoming-effects/models";
import { absorbed, defenseWear, durability, durabilityText, shotWear, strikesWithBody, strikingPart, weaponWear } from "./rules";

test("A weapon loses the more of what is past twice its own damage and what was soaked", () => {
  // The owner's six examples: total damage, the weapon's own, what was soaked, what it loses.
  for (const [total, base, soaked, lost] of [[6, 1, 0, 4], [6, 1, 2, 4], [6, 1, 5, 5], [11, 6, 0, 0], [11, 6, 5, 5], [11, 6, 7, 7]]) assert.equal(weaponWear(total, base, soaked), lost, `${total} ${base} ${soaked}`);
  assert.deepEqual([weaponWear(3, 6, 0), weaponWear(11, 6, 1.2), weaponWear(11, 6, 0.1 + 0.2)], [0, 2, 1]);
});

test("Blocking costs half of what was stopped, rounded up, and a shot costs 1 or 2", () => {
  assert.deepEqual([0, 1, 6, 7].map(defenseWear), [0, 1, 3, 4]);
  assert.deepEqual(["Bow", "Crossbow", "Handgun", "Rifle", "Shotgun"].map(shotWear), [1, 1, 2, 2, 2]);
});

test("Without a Durability nothing wears, and broken only counts where the rule is used", () => {
  assert.deepEqual([durability(null, 4), durability(0, 4)], [null, null]);
  assert.deepEqual(durability(10, 4), { left: 6, of: 10, broken: false }); assert.deepEqual(durability(10, 12), { left: 0, of: 10, broken: true }); assert.equal(durability(10, 10, false)!.broken, false);
  assert.deepEqual([durabilityText(durability(10, 4)!), durabilityText(durability(10, 10)!)], ["6/10", "0/10 · broken"]);
});

test("Each worn piece answers for what it took itself, and natural protection counts for the weapon only", () => {
  const entry = (operation: string, before: number, after: number, sourceId?: string) => ({ operation, before, after, sourceId });
  const resolution = { stages: [{ entries: [entry("subtract-worn-soak", 11, 9, "instance:4"), entry("subtract-worn-soak", 9, 6, "stack:7"), entry("subtract-natural", 6, 5), entry("multiply", 5, 10)] }] } as unknown as IncomingEffectResolution;
  assert.deepEqual(absorbed(resolution), { worn: { "instance:4": 2, "stack:7": 3 }, total: 6 });
});

test("A natural attack is told from a weapon by its name, and strikes with the part it is named for", () => {
  assert.deepEqual([strikesWithBody("Bite", "melee"), strikesWithBody("Claw", null), strikesWithBody("Rusty Axe", "melee"), strikesWithBody("Short Bow", null), strikesWithBody("Spit", "ranged")], [true, true, false, false, false]);
  const parts = ["Head", "Chest", "Left Arm", "Right Leg", "Tail"].map(name => ({ name })), at = (attack: string) => strikingPart(attack, parts)?.name;
  assert.deepEqual(["Bite", "Punch", "Kick", "Tail Slap", "Slam"].map(at), ["Head", "Left Arm", "Right Leg", "Tail", "Chest"]); assert.equal(strikingPart("Bite", []), undefined);
});

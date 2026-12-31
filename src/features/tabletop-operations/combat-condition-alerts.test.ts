import assert from "node:assert/strict";
import test from "node:test";
import { combatConditionAlerts } from "./combat-condition-alerts";

test("G.O.D. receives every condition alert, Players receive only their own; receipts are stable after refresh and healing", () => {
  const limb = { poolKey: "leftArm", name: "Left Arm", sourceEffectId: 44, incapacitatedAt: "2026-09-09T12:00:00Z" };
  const actors = [
    { participantId: 1, name: "Ysra", local: { limbConditions: [limb] } },
    { participantId: -10, name: "Bull", local: { combatCondition: { status: "dead", history: [{ request: { status: "dead", requestKey: "death-1", reason: "Head HP reached -1." }, recordedAt: "2026-09-09T12:01:00Z" }] } } },
    { participantId: 2, name: "Other Player", local: { combatCondition: { status: "incapacitated", history: [{ request: { status: "incapacitated", requestKey: "head-0", reason: "Head HP reached 0.", evidence: { unconscious: true } } }] } } },
  ];
  const god = combatConditionAlerts(actors, { authority: "god-owner" });
  assert.equal(god.length, 3); assert.ok(god.some((entry) => entry.title === "Unconscious"));
  assert.deepEqual(combatConditionAlerts(actors, { authority: "god-owner" }), god);
  const own = combatConditionAlerts(actors, { authority: "player", characterId: 1 });
  assert.equal(own.length, 1); assert.equal(own[0].actorName, "Ysra");
  const recovered = combatConditionAlerts([{ ...actors[0], local: { limbConditions: [{ ...limb, recoveredAt: "2026-09-09T12:02:00Z" }] } }], { authority: "player", characterId: 1 });
  assert.equal(recovered[0].id, own[0].id); assert.match(recovered[0].detail, /since recovered/);
  assert.deepEqual(combatConditionAlerts(actors, { authority: "player", characterId: 99 }), []);
});

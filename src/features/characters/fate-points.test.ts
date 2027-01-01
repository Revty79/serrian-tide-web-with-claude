import assert from "node:assert/strict";
import test from "node:test";
import { fatePointsFromRoll, keptFatePoints, normalizeFateSetup, rolledFatePoints, rollsFatePoints } from "./fate-points";

test("a 7 gives 7, 4 or 3: full, half rounded up, half rounded down", () => {
  assert.deepEqual([fatePointsFromRoll(7, "full", null), fatePointsFromRoll(7, "half", "up"), fatePointsFromRoll(7, "half", "down")], [7, 4, 3]);
  assert.deepEqual([1, 2, 9, 10].map((roll) => [fatePointsFromRoll(roll, "half", "up"), fatePointsFromRoll(roll, "half", "down")]), [[1, 0], [1, 1], [5, 4], [5, 5]]);
  for (const roll of [0, 11, 2.5, Number.NaN]) assert.throws(() => fatePointsFromRoll(roll, "full", null), /1 to 10/);
  assert.throws(() => fatePointsFromRoll(7, "half", null), /rounded up or down/);
});

test("a Campaign keeps only the choices its method uses, and must make them", () => {
  const setup = (method: string, assigned: number | null, share: string | null, rounding: string | null) => normalizeFateSetup({ method, assigned, share, rounding });
  assert.deepEqual(setup("Assigned", 3, "half", "up"), { fatePointMethod: "Assigned", assignedFatePoints: 3, fatePointShare: null, fatePointRounding: null });
  assert.deepEqual(setup("Rolled", 3, "full", "up"), { fatePointMethod: "Rolled", assignedFatePoints: null, fatePointShare: "full", fatePointRounding: null });
  assert.deepEqual(setup("Rolled", null, "half", "down"), { fatePointMethod: "Rolled", assignedFatePoints: null, fatePointShare: "half", fatePointRounding: "down" });
  assert.throws(() => setup("Assigned", null, null, null), /whole number/);
  assert.throws(() => setup("Assigned", 1.5, null, null), /whole number/);
  assert.throws(() => setup("Rolled", null, null, null), /full Fate Point roll counts/);
  assert.throws(() => setup("Rolled", null, "half", null), /rounded up or down/);
  assert.throws(() => setup("Dealt", 1, null, null), /given or rolled/);
});

test("the site rolls only once the G.O.D. has chosen how", () => {
  assert.equal(rollsFatePoints({ fatePointMethod: "Rolled", fatePointShare: "half" }), true);
  assert.equal(rollsFatePoints({ fatePointMethod: "Rolled", fatePointShare: null }), false);
  assert.equal(rollsFatePoints({ fatePointMethod: "Assigned", fatePointShare: null }), false);
});

test("only the G.O.D. changes a rolled result, and the roll itself is always there to go back to", () => {
  const rolled = { fatePointMethod: "Rolled", assignedFatePoints: null } as const, given = { fatePointMethod: "Assigned", assignedFatePoints: 3 } as const;
  assert.equal(keptFatePoints(rolled, { god: false, stored: 4, written: 10 }), 4);
  assert.equal(keptFatePoints(rolled, { god: false, stored: null, written: 10 }), null);
  assert.equal(keptFatePoints(rolled, { god: true, stored: 4, written: 1 }), 1);
  // A sheet that was open during the roll has nothing written. That doesn't take the roll away.
  assert.equal(keptFatePoints(rolled, { god: true, stored: 4, written: null }), 4);
  // What the G.O.D. changed stays when the Player saves next.
  assert.equal(keptFatePoints(given, { god: false, stored: 9, written: 10 }), 9);
  assert.equal(keptFatePoints(given, { god: false, stored: null, written: 10 }), 3);
  assert.equal(rolledFatePoints({ fatePointShare: "half", fatePointRounding: "up" }, 7), 4);
  assert.deepEqual([rolledFatePoints({ fatePointShare: "full", fatePointRounding: null }, null), rolledFatePoints({ fatePointShare: null }, 7)], [null, null]);
});

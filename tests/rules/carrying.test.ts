// Carrying too much, checked against the owner's rulings 34 and 35 of December 31.
import assert from "node:assert/strict";
import { test } from "node:test";
import { carryingLoad, loadedMovement, overloadLabel } from "@/features/characters/carrying";

test("each 10% over what someone can carry takes 20% of normal Movement, down to nothing", () => {
  assert.deepEqual([0, 100, 110, 120, 130, 140, 150, 160, 400].map((carried) => carryingLoad(carried, 100).movementPercent), [100, 100, 80, 60, 40, 20, 0, 0, 0]);
  // Strength 25 carries 250 lb. 275 is exactly 10% over.
  assert.equal(carryingLoad(275, 250).movementPercent, 80);
  assert.equal(carryingLoad(3.3, 3).movementPercent, 80, "a fraction of a pound does not lose the step");
});

test("between two steps the last one reached counts, and the result says so", () => {
  assert.deepEqual(carryingLoad(105, 100), { percentOver: 5, movementPercent: 100, betweenSteps: true });
  assert.deepEqual(carryingLoad(119, 100).movementPercent, 80);
  assert.equal(carryingLoad(119, 100).betweenSteps, true);
  assert.equal(carryingLoad(120, 100).betweenSteps, false);
});

test("Movement 7 becomes 5.6, 4.2, 2.8, 1.4 and 0, and is never below 0", () => {
  assert.deepEqual([80, 60, 40, 20, 0].map((percent) => loadedMovement(7, percent)), [5.6, 4.2, 2.8, 1.4, 0]);
});

test("the sheet names the overload only when there is one", () => {
  assert.equal(overloadLabel(250, 250), "");
  assert.equal(overloadLabel(300, 250), "20% over · Movement 60%");
  assert.equal(overloadLabel(300, null), "");
});

import assert from "node:assert/strict";
import test from "node:test";
import { highestAllowed, holdToLimits, sheetLimits } from "./creation-limits";

test("the limits hold for the G.O.D. too, until they set them aside", () => {
  const sheet = { god: true, isNpc: false, completed: false, setAside: undefined };
  assert.equal(sheetLimits(sheet), "creation");
  assert.equal(sheetLimits({ ...sheet, setAside: true }), "none");
  assert.equal(sheetLimits({ ...sheet, completed: true }), "maximum");
  assert.equal(sheetLimits({ ...sheet, completed: true, setAside: true }), "none");
  assert.equal(sheetLimits({ ...sheet, isNpc: true }), "none");
  // A player can't set them aside, whatever their page sends.
  assert.equal(sheetLimits({ ...sheet, god: false, setAside: true }), "creation");
});

test("a score stops when the points run out", () => {
  assert.deepEqual(holdToLimits(90, 25, { left: 25, most: null }), { value: 50, stop: "points" });
  assert.deepEqual(holdToLimits(26, 25, { left: 0, most: null }), { value: 25, stop: "points" });
  assert.deepEqual(holdToLimits(50, 25, { left: 25, most: null }), { value: 50, stop: null });
});

test("a score stops at the Race's maximum, also with points to spare", () => {
  assert.deepEqual(holdToLimits(90, 25, { left: 100, most: 60 }), { value: 60, stop: "most" });
  assert.deepEqual(holdToLimits(61, 60, { left: 100, most: 60 }), { value: 60, stop: "most" });
});

test("points can always be taken back, also when there are already too many", () => {
  assert.deepEqual(holdToLimits(70, 80, { left: -30, most: 60 }), { value: 70, stop: null });
  assert.deepEqual(holdToLimits(81, 80, { left: -30, most: 60 }), { value: 80, stop: "most" });
  assert.deepEqual(holdToLimits(-5, 10, { left: 0, most: null }), { value: 0, stop: null });
});

test("what Quintessence bought past the maximum stays when the sheet is saved", () => {
  assert.equal(highestAllowed(50, 53), 53);
  assert.equal(highestAllowed(50, 40), 50);
  assert.equal(highestAllowed(null, 40), null);
});

import assert from "node:assert/strict";
import test from "node:test";
import { aimPoints, calledShotPenalty } from "./called-shot";

test("a called shot costs 5% for arms and legs, 10% for the head and nothing for the chest (owner's ruling)", () => {
  assert.deepEqual(["Left Arm", "Right Arm", "Left Leg", "Right Leg", "Head", "Chest", "Torso"].map(calledShotPenalty), [5, 5, 5, 5, 10, 0, 0]);
  // The same for bodies that have other parts: what works like a limb, and a neck, which follows the head.
  assert.deepEqual(["Left Front Limb", "Tail", "Right Wing", "Left Claw", "Neck", "Cephalothorax", "Abdomen", "Shell and Torso"].map(calledShotPenalty), [5, 5, 5, 5, 10, 10, 0, 0]);
});

test("each part is offered once, and a place without Health isn't", () => {
  const body = [{ result: 3, name: "Chest", poolKey: "torso" }, { result: 0, name: "Head", poolKey: "head" }, { result: 4, name: "Chest", poolKey: "torso" }, { result: 9, name: "Halo", poolKey: null }, { result: 5, name: "Left Arm", poolKey: "left" }];
  assert.deepEqual(aimPoints(body), [{ location: 0, name: "Head", penalty: 10 }, { location: 3, name: "Chest", penalty: 0 }, { location: 5, name: "Left Arm", penalty: 5 }]);
});

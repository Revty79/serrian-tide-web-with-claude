import assert from "node:assert/strict";
import test from "node:test";
import { describeLimit, usesLeft } from "./ability-limits";

const limit = (refreshScope: "round" | "encounter" | "scene" | "never" | "manual" | "event", maximumUses = 1, refreshKey: string | null = null) => ({ refreshScope, maximumUses, refreshKey });
const now = { encounter: 5, scene: 2, round: 3 };
const use = (id: number, change: Partial<typeof now> = {}) => ({ id, ...now, ...change });

test("each limit counts only the uses it is about", () => {
  const uses = [use(1, { encounter: 4 }), use(2, { round: 1 }), use(3), use(4, { encounter: 1, scene: 1, round: 3 })];
  const left = (scope: Parameters<typeof limit>[0]) => usesLeft([limit(scope, 9)], uses, now)?.left;
  assert.deepEqual([left("round"), left("encounter"), left("scene"), left("never"), left("manual"), left("event")], [8, 7, 6, 5, 5, 5]);
});

test("the tightest limit decides, and no limit means no limit", () => {
  assert.deepEqual(usesLeft([limit("encounter", 3), limit("round")], [use(1, { round: 2 })], now), { left: 1, rule: "once each Round" });
  assert.deepEqual(usesLeft([limit("encounter", 2), limit("round")], [use(1), use(2, { round: 2 })], now)?.left, 0);
  assert.equal(usesLeft([], [use(1)], now), undefined);
});

test("limits read as a sentence", () => {
  assert.deepEqual([limit("encounter"), limit("round", 2), limit("never", 3), limit("event", 1, "the next full moon")].map(describeLimit),
    ["once in a fight", "twice each Round", "3 times in all", "once, until the next full moon"]);
});

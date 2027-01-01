import assert from "node:assert/strict";
import test from "node:test";

import { hitPointsForMissingMana, MANA_FOR_LIFE, requireLifeAmount } from "./life-for-mana";

test("a hit point is worth 25 Mana and a point of Constitution 50", () => {
  assert.deepEqual(MANA_FOR_LIFE, { "hit-points": 25, constitution: 50 });
  assert.deepEqual([0, 1, 25, 26, 100].map(hitPointsForMissingMana), [0, 1, 1, 2, 4]);
});

test("life is given in whole points", () => {
  assert.equal(requireLifeAmount("hit-points", 3), 3);
  for (const amount of [0, -1, 1.5, Number.NaN]) assert.throws(() => requireLifeAmount("constitution", amount), /whole number/);
  assert.throws(() => requireLifeAmount("blood" as never, 1), /Choose hit points or Constitution/);
});

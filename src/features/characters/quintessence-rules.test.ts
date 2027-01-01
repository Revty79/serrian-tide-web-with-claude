import assert from "node:assert/strict";
import test from "node:test";

import {
  getBaseMagicStepsAfterPurchase,
  getBaseMovementStepsAfterPurchase,
  getHpMultiplierStepsAfterPurchase,
  getExperienceFromQuintessence,
  getAttributePointsPastMaximum,
  getMaximumQuintessenceAttributeIncrease,
  getQuintessenceCost,
  getQuintessenceSpendingLedger,
} from "./quintessence-rules";

test("Quintessence charges 5 Q per Attribute point and 10 Q per Fate Point", () => {
  assert.equal(getQuintessenceCost("attribute", 3), 15);
  assert.equal(getQuintessenceCost("fatePoints", 2), 20);
});

test("HP multiplier advancement costs exactly 25 Q per quarter-step", () => {
  assert.equal(getQuintessenceCost("hpMultiplier", 1), 25);
  assert.equal(getQuintessenceCost("hpMultiplier", 2), 50);
  assert.equal(getQuintessenceCost("hpMultiplier", 4), 100);
});

test("Base Movement and Base Magic cost exactly 25 Q per quarter-step", () => {
  assert.equal(getQuintessenceCost("baseMovement", 1), 25);
  assert.equal(getQuintessenceCost("baseMovement", 2), 50);
  assert.equal(getQuintessenceCost("baseMovement", 4), 100);
  assert.equal(getQuintessenceCost("baseMagic", 1), 25);
  assert.equal(getQuintessenceCost("baseMagic", 2), 50);
  assert.equal(getQuintessenceCost("baseMagic", 4), 100);
});

test("each Quintessence spent on Experience grants 10 XP", () => {
  assert.equal(getQuintessenceCost("experience", 4), 4);
  assert.equal(getExperienceFromQuintessence(4), 40);
});

test("Quintessence purchases reject zero, negative, and fractional quantities", () => {
  assert.equal(getQuintessenceCost("attribute", 0), Number.POSITIVE_INFINITY);
  assert.equal(getQuintessenceCost("fatePoints", -1), Number.POSITIVE_INFINITY);
  assert.equal(getQuintessenceCost("experience", 1.5), Number.POSITIVE_INFINITY);
  assert.equal(getQuintessenceCost("hpMultiplier", 0), Number.POSITIVE_INFINITY);
  assert.equal(getQuintessenceCost("hpMultiplier", -1), Number.POSITIVE_INFINITY);
  assert.equal(getQuintessenceCost("hpMultiplier", 1.5), Number.POSITIVE_INFINITY);
  assert.equal(getQuintessenceCost("baseMovement", 0), Number.POSITIVE_INFINITY);
  assert.equal(getQuintessenceCost("baseMovement", -1), Number.POSITIVE_INFINITY);
  assert.equal(getQuintessenceCost("baseMovement", 1.5), Number.POSITIVE_INFINITY);
  assert.equal(getQuintessenceCost("baseMagic", 0), Number.POSITIVE_INFINITY);
  assert.equal(getQuintessenceCost("baseMagic", -1), Number.POSITIVE_INFINITY);
  assert.equal(getQuintessenceCost("baseMagic", 1.5), Number.POSITIVE_INFINITY);
});

test("HP multiplier steps only advance by a positive whole purchase quantity", () => {
  assert.equal(getHpMultiplierStepsAfterPurchase(4, 3), 7);
  assert.equal(getHpMultiplierStepsAfterPurchase(1_000_000, 1), 1_000_001);
  assert.throws(() => getHpMultiplierStepsAfterPurchase(0, 0), /positive whole number/);
  assert.throws(() => getHpMultiplierStepsAfterPurchase(0, -1), /positive whole number/);
  assert.throws(() => getHpMultiplierStepsAfterPurchase(0, 1.5), /positive whole number/);
});

test("Base Movement and Base Magic steps only accept positive whole purchases and have no cap", () => {
  assert.equal(getBaseMovementStepsAfterPurchase(4, 3), 7);
  assert.equal(getBaseMagicStepsAfterPurchase(4, 3), 7);
  assert.equal(getBaseMovementStepsAfterPurchase(1_000_000, 1), 1_000_001);
  assert.equal(getBaseMagicStepsAfterPurchase(1_000_000, 1), 1_000_001);
  assert.throws(() => getBaseMovementStepsAfterPurchase(0, 0), /positive whole number/);
  assert.throws(() => getBaseMovementStepsAfterPurchase(0, -1), /positive whole number/);
  assert.throws(() => getBaseMovementStepsAfterPurchase(0, 1.5), /positive whole number/);
  assert.throws(() => getBaseMagicStepsAfterPurchase(0, 0), /positive whole number/);
  assert.throws(() => getBaseMagicStepsAfterPurchase(0, -1), /positive whole number/);
  assert.throws(() => getBaseMagicStepsAfterPurchase(0, 1.5), /positive whole number/);
});

test("HP multiplier purchases preserve the Quintessence lifetime ledger", () => {
  assert.deepEqual(getQuintessenceSpendingLedger({
    purchaseType: "hpMultiplier",
    quantity: 2,
    quintessence: 80,
    totalQuintessence: 12,
    experience: 8,
    totalExperience: 50,
  }), {
    quintessence: 30,
    totalQuintessence: 62,
    experience: 8,
    totalExperience: 50,
  });
  assert.throws(() => getQuintessenceSpendingLedger({
    purchaseType: "hpMultiplier",
    quantity: 2,
    quintessence: 49,
    totalQuintessence: 12,
    experience: 8,
    totalExperience: 50,
  }), /costs 50 Quintessence, but only 49 is available/);
});

test("Base Movement and Base Magic purchases preserve the Quintessence lifetime ledger", () => {
  for (const purchaseType of ["baseMovement", "baseMagic"] as const) {
    assert.deepEqual(getQuintessenceSpendingLedger({
      purchaseType,
      quantity: 2,
      quintessence: 80,
      totalQuintessence: 12,
      experience: 8,
      totalExperience: 50,
    }), {
      quintessence: 30,
      totalQuintessence: 62,
      experience: 8,
      totalExperience: 50,
    });
    assert.throws(() => getQuintessenceSpendingLedger({
      purchaseType,
      quantity: 2,
      quintessence: 49,
      totalQuintessence: 12,
      experience: 8,
      totalExperience: 50,
    }), /costs 50 Quintessence, but only 49 is available/);
  }
});

test("Attribute and Fate purchases add actual Q spending to Lifetime Quintessence", () => {
  assert.deepEqual(getQuintessenceSpendingLedger({
    purchaseType: "attribute",
    quantity: 2,
    quintessence: 20,
    totalQuintessence: 7,
    experience: 8,
    totalExperience: 50,
  }), {
    quintessence: 10,
    totalQuintessence: 17,
    experience: 8,
    totalExperience: 50,
  });
  assert.deepEqual(getQuintessenceSpendingLedger({
    purchaseType: "fatePoints",
    quantity: 2,
    quintessence: 25,
    totalQuintessence: 12,
    experience: 8,
    totalExperience: 50,
  }), {
    quintessence: 5,
    totalQuintessence: 32,
    experience: 8,
    totalExperience: 50,
  });
});

test("Q to XP increases available XP and Lifetime Q but not Lifetime XP", () => {
  assert.deepEqual(getQuintessenceSpendingLedger({
    purchaseType: "experience",
    quantity: 2,
    quintessence: 5,
    totalQuintessence: 12,
    experience: 8,
    totalExperience: 50,
  }), {
    quintessence: 3,
    totalQuintessence: 14,
    experience: 28,
    totalExperience: 50,
  });
});

test("points past the maximum cost 10 Quintessence each, and there is no end to them", () => {
  // The owner's words: "if your natural max is 50, 10 quin will get you to 51".
  const buy = (currentAttributeValue: number, quantity: number, maximum: number | null) => {
    const pastMaximum = getAttributePointsPastMaximum({ currentAttributeValue, quantity, maximum });
    return getQuintessenceCost("attribute", quantity, pastMaximum);
  };
  assert.equal(buy(50, 1, 50), 10);
  assert.equal(buy(16, 2, 18), 10);
  assert.equal(buy(17, 2, 18), 15);
  assert.equal(buy(60, 5, 50), 50);
  assert.equal(buy(18, 2, null), 10);
  assert.equal(buy(17.5, 1, 18), 10);
});

test("how many points someone can buy counts both prices", () => {
  const most = (quintessence: number, currentAttributeValue: number, maximum: number | null) =>
    getMaximumQuintessenceAttributeIncrease({ quintessence, currentAttributeValue, maximum });
  assert.equal(most(5, 10, 18), 1);
  assert.equal(most(20, 16, 18), 3);
  assert.equal(most(25, 17, 18), 3);
  assert.equal(most(20, 18, 18), 2);
  assert.equal(most(9, 18, 18), 0);
  assert.equal(most(20, 18, null), 4);
});

test("a purchase past the maximum takes the whole price and nothing when it can't be paid", () => {
  const spend = (quintessence: number) => getQuintessenceSpendingLedger({
    purchaseType: "attribute",
    quantity: 2,
    pastMaximum: 1,
    quintessence,
    totalQuintessence: 7,
    experience: 8,
    totalExperience: 50,
  });
  assert.deepEqual(spend(20), { quintessence: 5, totalQuintessence: 22, experience: 8, totalExperience: 50 });
  assert.throws(() => spend(14), /costs 15 Quintessence, but only 14/);
});

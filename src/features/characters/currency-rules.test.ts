import assert from "node:assert/strict";
import test from "node:test";

import {
  convertCreditsToDerivedUnits,
  formatCampaignMoney,
  formatCampaignPurse,
  getCanonicalCreditsFromHoldings,
  getPurseAfterCoinEdit,
  getCampaignMoneyBreakdown,
  getStoredCampaignMoneyBreakdown,
  roundCredits,
  splitMoney,
} from "./currency-rules";
import type { CharacterCampaignRules } from "./models";

const currencies: CharacterCampaignRules["derivedCurrencies"] = [
  { id: 1, campaignId: 12, name: "Penny", description: "Copper coin", creditsPerUnit: 0.01, sortOrder: 0 },
  { id: 2, campaignId: 12, name: "Nickel", description: "Silver coin", creditsPerUnit: 0.05, sortOrder: 1 },
  { id: 3, campaignId: 12, name: "Dime", description: "Small silver coin", creditsPerUnit: 0.1, sortOrder: 2 },
  { id: 4, campaignId: 12, name: "Quarter", description: "Large silver coin", creditsPerUnit: 0.25, sortOrder: 3 },
  { id: 5, campaignId: 12, name: "Dollar", description: "One bill", creditsPerUnit: 1, sortOrder: 4 },
  { id: 6, campaignId: 12, name: "Five Dollar Bill", description: "Five bill", creditsPerUnit: 5, sortOrder: 5 },
];

test("canonical balances distribute into whole configured denominations", () => {
  const result = getCampaignMoneyBreakdown(12.41, "Derived Currency", currencies);
  assert.equal(result.leftover, null);
  assert.equal(
    result.formatted,
    "2 Five Dollar Bill, 2 Dollar, 1 Quarter, 1 Dime, 1 Nickel, 1 Penny",
  );
  assert.deepEqual(
    result.entries.map(({ name, quantity }) => ({ name, quantity })),
    [
      { name: "Five Dollar Bill", quantity: 2 },
      { name: "Dollar", quantity: 2 },
      { name: "Quarter", quantity: 1 },
      { name: "Dime", quantity: 1 },
      { name: "Nickel", quantity: 1 },
      { name: "Penny", quantity: 1 },
    ],
  );
});

test("money is shared out in whole coins and nothing is lost", () => {
  assert.deepEqual(splitMoney(10, 3, [0.25, 1, 5]), [3.5, 3.25, 3.25]);
  assert.deepEqual(splitMoney(0.17, 2, [0.05, 1]), [0.12, 0.05], "what is smaller than a coin stays with the first");
  assert.deepEqual(splitMoney(100, 3, []), [34, 33, 33], "without coins whole Credits are shared");
  assert.deepEqual(splitMoney(2, 3, []), [1, 1, 0]);
  for (const [credits, people] of [[999999999.99, 7], [0.01, 4], [1234.56, 5]] as const) {
    assert.equal(roundCredits(splitMoney(credits, people, [0.01, 1]).reduce((sum, part) => sum + part, 0)), credits);
  }
});

test("Credits are used only when they are the Campaign currency", () => {
  assert.equal(formatCampaignMoney(12.5, "Credits", []), "12.5 Credits");
  assert.equal(convertCreditsToDerivedUnits(400, 5), 80);
});

test("public price formatting needs only denomination identity, name, rate, and order", () => {
  assert.equal(formatCampaignMoney(7, "Derived Currency", [
    { id: 1, name: "Crowns", creditsPerUnit: 2.5, sortOrder: 0 },
    { id: 2, name: "Bits", creditsPerUnit: 0.25, sortOrder: 1 },
  ]), "2 Crowns, 8 Bits");
});

const mark = [{ ...currencies[0], id: 9, name: "Mark", creditsPerUnit: 1 }];
const gold = [{ ...currencies[0], id: 1, name: "Gold", creditsPerUnit: 100 }, { ...currencies[0], id: 2, name: "Silver", creditsPerUnit: 10 }];

test("change too small for a coin is kept and shown", () => {
  const purse = getCampaignMoneyBreakdown(99.85, "Derived Currency", mark);
  assert.deepEqual(purse.entries.map(({ quantity }) => quantity), [99]);
  assert.deepEqual(purse.leftover, { credits: 0.85, label: "0.85 Mark" });
  assert.equal(purse.formatted, "99 Mark · 0.85 Mark left over");
  assert.equal(formatCampaignPurse(122, "Derived Currency", gold), "1 Gold, 2 Silver · 0.2 Silver left over");
  assert.equal(formatCampaignPurse(120, "Derived Currency", gold), "1 Gold, 2 Silver");
  assert.equal(formatCampaignPurse(12.125, "Credits", []), "12.125 Credits");
  assert.equal(formatCampaignPurse(5, "Derived Currency", []), "Currency not configured");
});

test("a price smaller than a coin is written with that coin", () => {
  assert.equal(formatCampaignMoney(0.15, "Derived Currency", mark), "0.15 Mark");
  assert.equal(formatCampaignMoney(122, "Derived Currency", gold), "1 Gold, 2.2 Silver");
  assert.equal(formatCampaignMoney(100.5, "Derived Currency", gold), "1 Gold, 0.05 Silver");
  assert.equal(formatCampaignMoney(100, "Derived Currency", gold), "1 Gold");
});

test("an amount that isn't an exact part of a coin says so", () => {
  const thirds = [{ ...mark[0], name: "Tress", creditsPerUnit: 3 }];
  assert.equal(formatCampaignPurse(10, "Derived Currency", thirds), "3 Tress · about 0.33 Tress left over");
  assert.equal(formatCampaignMoney(10, "Derived Currency", thirds), "about 3.33 Tress");
  assert.equal(getCampaignMoneyBreakdown(10, "Derived Currency", thirds).leftover?.credits, 1);
  assert.equal(formatCampaignPurse(6.01, "Derived Currency", thirds), "2 Tress · less than 0.01 Tress left over");
});

test("a saved purse shows what its coins can't, and says when the coins are worth too much", () => {
  const purse = (credits: number, quantity: number) => getStoredCampaignMoneyBreakdown(credits, "Derived Currency", mark, [{ currencyId: 9, quantity }]);
  assert.equal(purse(99.85, 99).formatted, "99 Mark · 0.85 Mark left over");
  assert.equal(purse(99.85, 99).balanced, true);
  assert.deepEqual([purse(98, 99).balanced, purse(98, 99).leftover], [false, null]);
  assert.equal(getStoredCampaignMoneyBreakdown(5, "Derived Currency", mark, [{ currencyId: 4, quantity: 5 }]).formatted, "Currency holdings need attention");
});

test("buying cheap things a thousand times loses nothing", () => {
  let purse = 200;
  for (let i = 0; i < 1000; i++) purse = roundCredits(purse - 0.15);
  assert.equal(purse, 50);
  assert.equal(roundCredits(0.1 + 0.2), 0.3);
});

test("a G.O.D. can save a sheet whose purse the coins can't fully show, without losing the rest", () => {
  const coins = [
    { ...currencies[0], id: 1, name: "Gold", creditsPerUnit: 100, sortOrder: 0 },
    { ...currencies[0], id: 2, name: "Silver", creditsPerUnit: 10, sortOrder: 1 },
  ];
  const purse = (gold: number, silver: number) => [{ currencyId: 1, quantity: gold }, { currencyId: 2, quantity: silver }];
  const after = (credits: number, stored: ReturnType<typeof purse>, edited: ReturnType<typeof purse>) =>
    getPurseAfterCoinEdit(credits, "Derived Currency", coins, stored, edited);
  assert.equal(after(122, purse(1, 2), purse(1, 2)), 122); // nothing changed
  assert.equal(after(122, purse(1, 2), purse(1, 0)), 102); // two Silver taken away
  assert.equal(after(120, purse(1, 2), purse(2, 2)), 220);
  assert.equal(after(500, [], []), 500); // money from before the Campaign had coins
  assert.equal(after(500, [], purse(5, 1)), 510);
});

test("saved denomination quantities are preserved", () => {
  const holdings = [{ currencyId: 5, quantity: 10 }];
  const purse = getStoredCampaignMoneyBreakdown(
    10,
    "Derived Currency",
    currencies,
    holdings,
  );
  assert.equal(purse.formatted, "10 Dollar");
  assert.equal(
    purse.entries.find((entry) => entry.name === "Five Dollar Bill")?.quantity,
    0,
  );
  assert.equal(getCanonicalCreditsFromHoldings(currencies, holdings), 10);
});

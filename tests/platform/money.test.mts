// Prices smaller than a coin in a live Shop: the exact balance is kept, and what
// no coin can show is left over. The ruling is question 8 in docs/rules.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { loadEnvironment } from "../../tools/lib/database.mjs";
import { createTestDatabase } from "../../tools/test-database.mjs";

process.env.DATABASE_URL = await createTestDatabase("money", loadEnvironment());
const { db, pool } = await import("@/db");
const { completeGodOverridePurchaseInTransaction, giveCharacterMoneyInTransaction } = await import("@/features/tabletop-operations/shop-commerce-service");
const { formatCampaignPurse } = await import("@/features/characters/currency-rules");

const god = { userId: "god", roles: ["god"] as const };
const rows = async <T = Record<string, unknown>,>(text: string, values: unknown[] = []) => (await pool.query(text, values)).rows as T[];
const insert = async (table: string, values: Record<string, unknown>) => (await rows<{ id: number }>(
  `insert into ${table} (${Object.keys(values)}) values (${Object.keys(values).map((_, i) => "$" + (i + 1))}) returning *`, Object.values(values)))[0].id;

/** A Campaign with one Character who has 10 credits, and a Shop that sells one thing. */
async function shop(system: "Credits" | "Derived Currency", coins: { name: string; credits_per_unit: number }[], price: number) {
  const campaign = await insert("campaign", { name: system + " " + coins.length, created_by_user_id: "god", attribute_points: 150, skill_points: 50, max_starting_skill: 25,
    points_to_unlock_next_tier: 25, max_points_in_skill: 100, starting_credit_amount: 10, currency_system: system, fate_point_method: "Assigned", assigned_fate_points: 1 });
  for (const [i, coin] of coins.entries()) await insert("campaign_derived_currency", { campaign_id: campaign, ...coin, description: "", sort_order: i });
  await insert("campaign_player", { campaign_id: campaign, user_id: "ann" });
  const character = await insert("campaign_character", { campaign_id: campaign, player_user_id: "ann", name: "Ann" });
  await insert("campaign_character_profile", { character_id: character, race_id: 1, credits_remaining: 10 });
  const [{ id: item }] = await rows<{ id: number }>("select id from items where archived_at is null and record_type<>'Service' order by id limit 1");
  await insert("campaign_inventory_item", { campaign_id: campaign, item_id: item });
  const place = await insert("shop", { campaign_id: campaign, name: "Stall", category: "General", storefront_state: "open" });
  const offering = await insert("shop_offering", { shop_id: place, campaign_id: campaign, item_id: item, selling_price_override_credits: price });
  const balance = async () => Number((await rows<{ n: number }>("select credits_remaining n from campaign_character_profile where character_id=$1", [character]))[0].n);
  return {
    balance,
    buy: (quantity: number) => db.transaction(tx => completeGodOverridePurchaseInTransaction(tx, { campaignId: campaign, shopId: place, characterId: character, overrideReason: "Test", submissionKey: randomUUID(),
      lines: [{ offeringId: offering, quantity, expectedOfferingVersion: 0, quotedUnitPriceCredits: price, quotedFulfillmentKind: "inventory-transfer" }] }, god)),
    give: (amountCredits: number) => db.transaction(tx => giveCharacterMoneyInTransaction(tx, { campaignId: campaign, characterId: character, amountCredits, reason: "Test", submissionKey: randomUUID() }, god)),
    purse: async () => {
      const held = await rows<{ id: number; name: string; creditsPerUnit: number; quantity: number }>("select c.id, c.name, c.credits_per_unit \"creditsPerUnit\", coalesce(h.quantity,0) quantity from campaign_derived_currency c left join campaign_character_currency_holding h on h.currency_id=c.id and h.character_id=$1 where c.campaign_id=$2 order by c.credits_per_unit desc", [character, campaign]);
      return { coins: held.map(h => Number(h.quantity)), text: formatCampaignPurse(await balance(), system, held.map((h, sortOrder) => ({ ...h, creditsPerUnit: Number(h.creditsPerUnit), sortOrder }))) };
    },
  };
}

before(async () => {
  for (const [id, role] of [["god", "god"], ["ann", "player"]] as const) {
    await rows(`insert into "user" (id, name, email, username, display_username) values ($1,$1,$2,$1,$1)`, [id, id + "@example.test"]);
    await insert("user_role", { user_id: id, role });
  }
});
after(() => pool.end());

test("something that costs part of a coin can be bought, and the rest is left over", async () => {
  const mark = await shop("Derived Currency", [{ name: "Mark", credits_per_unit: 1 }], 0.15);
  await mark.buy(1);
  assert.equal(await mark.balance(), 9.85);
  assert.deepEqual(await mark.purse(), { coins: [9], text: "9 Mark · 0.85 Mark left over" });
  // What is left over is real money: it becomes a coin again as soon as there is enough of it.
  await mark.give(0.15);
  assert.equal(await mark.balance(), 10);
  assert.deepEqual(await mark.purse(), { coins: [10], text: "10 Mark" });
});

test("many small purchases never lose or invent money", async () => {
  const silver = await shop("Derived Currency", [{ name: "Gold", credits_per_unit: 5 }, { name: "Silver", credits_per_unit: 0.5 }], 0.1);
  for (let i = 0; i < 30; i++) await silver.buy(1);
  assert.equal(await silver.balance(), 7);
  assert.deepEqual((await silver.purse()).coins, [1, 4]);
  await silver.buy(7);
  assert.equal(await silver.balance(), 6.3);
  assert.deepEqual(await silver.purse(), { coins: [1, 2], text: "1 Gold, 2 Silver · 0.6 Silver left over" });
});

test("a Campaign that counts in Credits keeps parts of a Credit, and nobody can overspend by one", async () => {
  const credits = await shop("Credits", [], 0.15);
  await credits.buy(66);
  assert.equal(await credits.balance(), 0.1);
  await assert.rejects(credits.buy(1));
  assert.equal(await credits.balance(), 0.1);
});

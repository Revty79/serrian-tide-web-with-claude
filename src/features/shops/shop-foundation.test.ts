import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

function read(relativePath: string): string {
  return readFileSync(path.join(process.cwd(), relativePath), "utf8");
}

const schema = read("src/db/shop-schema.ts");

test("the schema has the normalized Shop root, staff, and offering tables with restrictive relationships", () => {
  assert.match(schema, /shop_id_campaign_uq/);
  assert.match(schema, /shop_staff_assignment_shop_campaign_fk/);
  assert.match(schema, /shop_staff_assignment_npc_campaign_fk/);
  assert.match(schema, /shop_staff_assignment_shop_npc_uq/);
  assert.match(schema, /shop_staff_assignment_one_primary_uq/);
  assert.match(schema, /shop_offering_shop_campaign_fk/);
  assert.match(schema, /shop_offering_shop_item_uq/);
});

test("new staff and offerings reject archived or cross-Campaign sources at service boundaries", () => {
  assert.match(read("src/features/campaigns/definition-constructor-service.ts"), /This Item already has a listing in the Shop/);
});

test("Campaign inventory removal reports the active Shop dependency before deleting authorization", () => {
  const campaignActions = read("src/app/heavens/campaigns/actions.ts");
  const campaignDeletePlan = read("src/features/lifecycle/campaign-delete-plan.ts");
  const dependencyIndex = campaignActions.indexOf("shopDependencies");
  const deleteIndex = campaignActions.indexOf("await tx.delete(campaignInventoryItem)");
  assert.ok(dependencyIndex >= 0 && dependencyIndex < deleteIndex);
  assert.match(campaignActions, /eq\(shopOffering\.enabled, true\)/);
  assert.match(campaignActions, /isNull\(shop\.archivedAt\)/);
  assert.match(campaignActions, /Disable or remove the Shop offering first/);
  assert.match(campaignActions, /onConflictDoUpdate/);
  assert.ok(
    campaignDeletePlan.indexOf('{ tableName: "shop_offering"')
      < campaignDeletePlan.indexOf('{ tableName: "campaign_inventory_item"'),
    "Campaign graph deletion must remove Shop offerings before Campaign Item authorization.",
  );
});

test("Shop authoring is retired from Heavens with a guarded Worlds bookmark redirect", () => {
  const heavens = read("src/app/heavens/page.tsx");
  const navigation = read("src/features/navigation/authenticated-navigation.ts");
  const page = read("src/app/heavens/shops/page.tsx");
  assert.doesNotMatch(heavens, /title: "SHOP BUILDER"/);
  assert.doesNotMatch(navigation, /label: "Shops", href: "\/heavens\/shops"/);
  assert.match(page, /requireGodOrAdminAccessContext/);
  assert.match(page, /redirect\("\/worlds\/towns\?section=shops"\)/);
  assert.doesNotMatch(page, /<ShopWorkspace/);
});

test("the Shop authoring foundation remains normalized while placement is lifecycle-aware", () => {
  assert.doesNotMatch(schema, /townId|shopTown|shop_town/i);
  const combined = schema;
  for (const forbidden of [
    /shopTransaction|shop_transaction|transactionLedger/i,
    /profit|payroll|tax|automaticRestock|operatingSchedule/i,
  ]) assert.doesNotMatch(combined, forbidden);
});

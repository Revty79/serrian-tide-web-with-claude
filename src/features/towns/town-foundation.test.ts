import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { resolve } from "node:path";

const root = process.cwd();
const read = (path: string) => readFileSync(resolve(root, path), "utf8");
const schema = read("src/db/town-schema.ts");
const navigation = read("src/features/navigation/authenticated-navigation.ts");
const campaignPlan = read("src/features/lifecycle/campaign-delete-plan.ts");
const lifecycle = read("src/features/lifecycle/lifecycle-service.ts");

test("the schema has normalized Campaign Town, Shop membership, NPC association, and owned Place tables", () => {
  assert.match(schema, /uniqueIndex\("town_shop_membership_shop_uq"\)\.on\(table\.shopId\)\.where/);
  assert.match(schema, /town_shop_membership_shop_campaign_fk[\s\S]*?\.onDelete\("restrict"\)/);
  assert.match(schema, /town_npc_association_npc_campaign_fk[\s\S]*?\.onDelete\("restrict"\)/);
  assert.match(schema, /town_place_town_campaign_fk[\s\S]*?\.onDelete\("cascade"\)/);
});

test("Shop and NPC deletion surfaces Town dependencies and Campaign deletion is child-first", () => {
  assert.match(lifecycle, /label: "Town associations", blocking: true/);
  const npcLink = campaignPlan.indexOf('{ tableName: "town_npc_association"');
  const npcParent = campaignPlan.indexOf('{ tableName: "campaign_character", scope: "campaign" }');
  const shopLink = campaignPlan.indexOf('{ tableName: "town_shop_membership"');
  const shopParent = campaignPlan.indexOf('{ tableName: "shop", scope: "campaign" }');
  const place = campaignPlan.indexOf('{ tableName: "town_place"');
  const town = campaignPlan.indexOf('{ tableName: "town", scope: "campaign" }');
  assert.ok(npcLink >= 0 && npcLink < npcParent);
  assert.ok(shopLink >= 0 && shopLink < shopParent);
  assert.ok(place >= 0 && place < town);
});

test("Town authoring moves to Worlds while the Campaign runtime remains", () => {
  const heavensPage = read("src/app/heavens/page.tsx");
  assert.doesNotMatch(navigation, /label: "Towns", href: "\/heavens\/towns"/);
  assert.doesNotMatch(heavensPage, /title: "TOWN BUILDER"/);
  assert.match(read("src/app/heavens/towns/page.tsx"), /redirect\("\/worlds\/towns"\)/);
  assert.doesNotMatch(heavensPage, /title: "NPCS"/);
  assert.ok(read("src/features/worlds/world-registry.tsx").includes('href="/worlds/npcs"'));
});

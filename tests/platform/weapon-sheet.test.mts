// The owner's weapon sheet of January 1, 2027. See docs/rules/weapon-sheet-2027-01-01.md.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { Member } from "@/platform/authority/core";
import sheet from "../../data/weapons/sheet.json" with { type: "json" };
import { openTable } from "../fixtures/table.mjs";

const table = await openTable("weapon_sheet"), { campaign, character, db, insert, lands, open, order, pool, rows, seen, start } = table;
const { inspectSource, list } = await import("@/features/tabletop-battle/source"), { prepareCharacterFirearm } = await import("@/features/items/firearm-setup-service");
const { applyWeaponSheet, weaponSheet, weaponSheetSize } = await import("@/platform/system/weapon-sheet"), { authorityOf } = await import("@/platform/authority/core");
type Use = Parameters<typeof inspectSource>[4];
after(() => pool.end());

const member = async (id: string): Promise<Member> => ({ id, name: id, username: id, email: id + "@example.test", ...await authorityOf(db, id) });
const item = async (name: string) => (await rows<{ id: number }>("select id from items where name=$1", [name]))[0].id;
/** Damage, attack, draw, reload and durability. */
const numbers = async (name: string) => Object.values((await rows("select p.damage, p.initiative_cost a, p.draw_initiative_cost b, p.reload_initiative_cost c, i.durability d from items i join weapon_profiles p on p.item_id=i.id where i.name=$1", [name]))[0]);
/** The starter library has other Items by some of these names. */
const aside = (name: string) => rows("update items set name=name||' (starter)' where name=$1", [name]);
/** One of the starter Items, as the owner's library has the weapon of this name. */
const imported = async (from: string, { id, name, ...parts }: { id: string; name: string } & Record<string, unknown>) => {
  const was = (part: string, otherwise: unknown = null) => (parts[part] as number[] | undefined)?.[0] ?? otherwise, own = await item(from); await aside(name);
  await rows("update items set canonical_id=$2, name=$3, durability=$4 where id=$1", [own, id, name, was("durability", 60)]);
  await rows("update weapon_profiles set damage=$2, initiative_cost=$3, draw_initiative_cost=$4, reload_initiative_cost=$5 where item_id=$1", [own, String(was("damage", "")), was("attack", 1), was("draw"), was("reload")]);
};
const entry = (name: string) => (sheet as unknown as ({ id: string; name: string } & Record<string, unknown>)[]).find(row => row.name === name)!;

test("the sheet corrects what is still as it was imported, by ID and name, once", async () => {
  await rows("insert into user_role (user_id, role) values ('bob','admin')");
  // The starter Items are other Items under the same IDs. None of them is taken for one on the sheet.
  assert.deepEqual(await weaponSheet(), []); await assert.rejects(applyWeaponSheet(await member("bob")), /already has the numbers/);
  await rows("update items set canonical_id='OLD-'||canonical_id where canonical_id=any($1)", [["Great Axe", "Recurve Bow", ".17 HMR Standard Cartridge", "Rapier"].map(name => entry(name).id)]);
  await imported("Battleaxe", entry("Great Axe")); await imported("Bo Staff", entry("Recurve Bow")); await imported("Dagger", entry(".17 HMR Standard Cartridge")); await imported("Gladius", entry("Rapier"));
  // Someone has given the Great Axe its own durability since.
  await rows("update items set durability=99 where name='Great Axe'");
  const before = await weaponSheet(); assert.deepEqual(before.map(({ name, changes, own }) => [name, changes.length, own.map(({ part }) => part)]), [[".17 HMR Standard Cartridge", 1, []], ["Great Axe", 3, ["durability"]], ["Rapier", 4, []], ["Recurve Bow", 4, []]]);
  let backups = 0; const backUp = async () => { backups++; return "site-20270101000000"; };
  await assert.rejects(applyWeaponSheet(await member("god"), backUp), /Only an administrator/);
  await assert.rejects(applyWeaponSheet(await member("bob"), async () => { throw new Error("full"); }), /no weapon was changed/);
  assert.equal(await applyWeaponSheet(await member("bob"), backUp), 4); assert.equal(backups, 1);
  assert.deepEqual([await numbers("Great Axe"), await numbers("Recurve Bow"), (await numbers(".17 HMR Standard Cartridge"))[0]], [["12", 12, 7, null, 99], ["", 3, 3, 3, 700], "2"]);
  // Owner's ruling where the site and the sheet differ: "always go with he sheet".
  assert.equal((await numbers("Rapier"))[0], "5");
  assert.ok((await weaponSheet()).every(({ changes }) => !changes.length)); await assert.rejects(applyWeaponSheet(await member("bob"), backUp), /already has the numbers/);
  const [{ n }] = await rows<{ n: number }>("select count(*)::int n from admin_event where action='system.weapon-sheet-used'"); assert.equal(n, 1);
});

test("on a site with only some of the records, an Item from the original site is known by its ID alone", async () => {
  // Owner's words: "Match weapons by their Item ID, and check that it still works on a server where I only brought over some of the records."
  const [axe, other] = [entry("Arming Sword"), entry("Longsword")], own = await item("Scimitar"), starter = await item("Quarterstaff"), from = (id: number, checksum: string) => rows("insert into transfer_record (table_name, record_key, checksum) values ('items',$1,$2)", [JSON.stringify([String(id)]), checksum]);
  const listed = async () => (await weaponSheet()).filter(({ id }) => [own, starter].includes(id)), { id: _, name: __, ...parts } = axe; void _; void __;
  await rows("update items set canonical_id='OLD-'||canonical_id where canonical_id=any($1)", [[axe.id, other.id]]);
  await imported("Scimitar", axe); await rows("update items set name='Sword of the Ford' where id=$1", [own]); await rows("update items set canonical_id=$2 where id=$1", [starter, other.id]);
  assert.deepEqual(await listed(), []); // Two Items made here. Their IDs are a coincidence.
  await from(starter, "not-chosen"); await from(own, "0123"); // One came over and was renamed. The other was left out of the transfer.
  assert.deepEqual((await listed()).map(({ name, listed, changes }) => [name, listed, changes.length]), [["Sword of the Ford", "Arming Sword", Object.keys(parts).length]]);
  assert.ok((await weaponSheet()).length < weaponSheetSize);
  assert.equal(await applyWeaponSheet(await member("bob"), async () => "site-20270101000003"), 1);
  assert.deepEqual([(await numbers("Sword of the Ford"))[0], (await listed())[0].changes], [String((axe.damage as number[])[1]), []]);
});

test("Durability is five times the sheet's, armor's five times its own, and what had a decimal is rounded up, once", async () => {
  // Owner's words: "enter 5x the ammount on the sheet please", for armor "same", and "tell him to round them up".
  const gun = await item("Blunderbuss"), [shirt, round, cell] = ["Spear", "Handaxe", "Torch"];
  const become = async (from: string, { id, name }: { id: string; name: string }, durability: number) => { await aside(name); await rows("update items set canonical_id='OLD-'||canonical_id where canonical_id=$1", [id]); await rows("update items set canonical_id=$2, name=$3, durability=$4 where name=$1", [from, id, name, durability]); };
  const rifle = entry("LR-2 Burst Laser Rifle"), chain = entry("Chain Shirt"), cartridge = entry("6.5 PRC Standard Cartridge"), battery = entry("Laser Rifle Power Cell (30 charges)");
  const [{ id: profile }] = await rows<{ id: number }>("select id from weapon_profiles where item_id=$1", [gun]);
  await become("Blunderbuss", rifle, 60); await become(shirt, chain, 75); await become(round, cartridge, 10); await become(cell, battery, 35);
  await rows("delete from weapon_firing_modes where weapon_profile_id=$1", [profile]);
  for (const [n, [name, cost]] of ([["Single", 0.5], ["Burst", 1.5], ["Automatic", 2.5]] as const).entries()) await insert("weapon_firing_modes", { weapon_profile_id: profile, name, normalized_name: name.toLowerCase(), sort_order: n, base_cycling_initiative_cost: 0, base_recoil_reset_initiative_cost: cost, delivery_cadence: "per-trigger", rounds_per_cadence: 1, mechanics_review_required: false });
  await rows("update weapon_profiles set ammunition_recoil_reset_initiative_modifier=0.25 where item_id=(select id from items where name=$1)", [cartridge.name]);
  await rows("insert into magazine_profiles (item_id, capacity_rounds, fill_initiative_cost_per_round) select id, 30, 0.5 from items where name=$1", [battery.name]);
  assert.ok((await applyWeaponSheet(await member("bob"), async () => "site-20270101000001")) >= 4);
  const durability = async (name: string) => (await rows<{ d: number }>("select durability d from items where name=$1", [name]))[0].d;
  assert.deepEqual([await durability(rifle.name), await durability(chain.name)], [300, 375]);
  assert.deepEqual((await rows<{ c: number }>("select base_recoil_reset_initiative_cost c from weapon_firing_modes where weapon_profile_id=$1 order by sort_order", [profile])).map(({ c }) => c), [1, 2, 3]);
  assert.equal((await rows<{ c: number }>("select ammunition_recoil_reset_initiative_modifier c from weapon_profiles p join items i on i.id=p.item_id where i.name=$1", [cartridge.name]))[0].c, 1);
  assert.equal((await rows<{ c: number }>("select fill_initiative_cost_per_round c from magazine_profiles p join items i on i.id=p.item_id where i.name=$1", [battery.name]))[0].c, 1);
  // Pressing it again can't multiply anything again.
  await assert.rejects(applyWeaponSheet(await member("bob"), async () => "site-20270101000002"), /already has the numbers/); assert.deepEqual([await durability(rifle.name), await durability(chain.name)], [300, 375]);
  // The list itself: five times what the sheet says, and nothing that changes has a decimal left.
  const now = (sheet as unknown as Record<string, unknown>[]).flatMap(({ modes, ...parts }) => [...Object.entries(parts).filter(([key]) => key !== "id" && key !== "name").map(([, pair]) => pair), ...Object.values(modes ?? {})] as number[][]).map(([, next]) => next);
  await rows("update items set name='Blunderbuss' where id=$1", [gun]); await rows("delete from weapon_firing_modes where weapon_profile_id=$1 and name<>'Single'", [profile]);
  assert.ok(now.length > 1000 && now.every(Number.isInteger)); assert.deepEqual([entry("Longsword").durability, entry("Arming Sword").durability].map(pair => (pair as number[])[1] % 5), [0, 0]);
});

/** Ann with a bow or a crossbow that is loaded, and someone to shoot at. */
async function shooter(kind: "Bow" | "Crossbow", { reload, lever, capacity }: { reload: number; lever: number; capacity: number }) {
  const gun = await item("Blunderbuss"), ann = await character("Ann", "ann", { DEX: 40, CON: 60 }), guard = await character("Guard", "god", { CON: 60 }, true);
  const [profile] = await rows<{ id: number; shells: number }>(`update weapon_profiles set weapon_type=$2, draw_initiative_cost=4, reload_initiative_cost=$3::int, reload_type='Single', capacity_rounds=$4, readiness_mode='draw-is-ready', initiative_cost=$3::int,
    range_mode='ranged', distance_unit='ft', short_range_distance=30, medium_range_distance=60, long_range_distance=90 where item_id=$1 returning id, ammunition_item_id shells`, [gun, kind, reload, capacity]);
  await rows("update weapon_profiles set damage='3' where item_id=$1", [profile.shells]);
  const [{ id: mode }] = await rows<{ id: number }>("update weapon_firing_modes set name='Single', normalized_name='single', base_cycling_initiative_cost=$2, base_recoil_reset_initiative_cost=0, delivery_cadence='per-trigger', rounds_per_cadence=1, mechanics_review_required=false where weapon_profile_id=$1 returning id", [profile.id, lever]);
  await insert("campaign_character_item", { character_id: ann, item_id: profile.shells, quantity: 9, unit_cost_credits: 1 });
  await insert("campaign_character_weapon_override", { campaign_id: campaign, character_id: ann, item_id: gun, weapon_profile_id: profile.id, attribute_key: "DEX", reason: "Plain aim", updated_by_user_id: "god" });
  const copy = await insert("campaign_character_item_instance", { character_id: ann, item_id: gun, current_charges: 0, unit_cost_credits: 1 });
  for (const more of [{ operation: "initialize" as const, firingModeId: mode }, { operation: "load" as const, rounds: capacity, expectedVersion: 1 }])
    await db.transaction(tx => prepareCharacterFirearm(tx, "ann", { characterId: ann, instanceId: copy, requestKey: `${more.operation} ${copy}`, ...more }));
  await rows("update campaign_character_item_instance set equipment_state='wielded' where id=$1", [copy]);
  await open(ann, guard); await start({ character: ann, side: "ally" }, { character: guard, side: "enemy" });
  for (const id of [ann, guard]) await order({ op: "balance", actor: id, value: 60, reason: "First" });
  const names = async () => (await seen((tx, c, b) => list(tx, c, b, ann))).options.filter(o => o.name.includes("Blunderbuss")).map(o => o.name);
  const cost = (key: string, more: Partial<Use> = {}) => seen((tx, c, b) => inspectSource(tx, c, b, ann, { key, target: ann, ...more })).then(({ review }) => review);
  const key = async (name: string) => (await seen((tx, c, b) => list(tx, c, b, ann))).options.find(o => o.name.startsWith(name))!.key;
  return { ann, names, cost, key, async shoot() {
    const use = { key: await key("Blunderbuss"), target: guard, distance: 20, firingMode: mode };
    await order({ op: "range", actor: ann, selection: use }, { id: ann, user: "ann" });
    await order({ op: "distance", request: (await table.battle()).distances!.at(-1)!.id, accept: true, reason: "Yes" });
    const review = await cost(use.key, use); await order({ op: "choose", actor: ann, pick: { source: "authored", use: { ...use, review: review.review } } }, { id: ann, user: "ann" });
    await lands(ann); return review.cost;
  } };
}

test("a bow's whole shot is one cost, and laying on the next arrow is part of it", async () => {
  const bow = await shooter("Bow", { reload: 3, lever: 0, capacity: 1 });
  assert.equal(await bow.shoot(), 3);
  const names = await bow.names(); assert.ok(!names.some(name => name.startsWith("Prepare")), names.join("\n"));
  assert.equal((await bow.cost(await bow.key("Load"), { rounds: 1 })).cost, 0);
});

test("a crossbow with a lever costs 1 to shoot, and its lever before the next shot", async () => {
  const crossbow = await shooter("Crossbow", { reload: 5, lever: 3, capacity: 6 });
  assert.equal(await crossbow.shoot(), 1);
  assert.equal((await crossbow.cost(await crossbow.key("Prepare next shot"))).cost, 3);
  const plain = await shooter("Crossbow", { reload: 10, lever: 0, capacity: 1 });
  assert.equal(await plain.shoot(), 1);
  const names = await plain.names(); assert.ok(!names.some(name => name.startsWith("Prepare")), names.join("\n"));
  assert.equal((await plain.cost(await plain.key("Load"), { rounds: 1 })).cost, 10);
});

// Weapons and armor wear out in fights. See docs/rules/durability-2027-01-01.md.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
import { dice, horse, openTable, who } from "../fixtures/table.mjs";

const table = await openTable("durability"), { battle, campaign, character, db, health, insert, lands, log, open, order, pool, rows, seen, start } = table;
const { inspectSource, list } = await import("@/features/tabletop-battle/source"), { prepareCharacterFirearm } = await import("@/features/items/firearm-setup-service");
const { inventory, checkHandling } = await import("@/features/tabletop-battle/inventory"), { runtime } = await import("@/features/tabletop-battle/clock"), { ordinary } = await import("@/features/tabletop-battle/state"), { carries } = await import("@/features/tabletop-interaction/inventory");
const { deeds } = await import("@/features/tabletop-battle/deeds"), { interactions } = await import("@/features/tabletop-interaction/records");
const { setStackEquipmentStateInTransaction } = await import("@/features/items/equipment-state-service"), { wearOfPlan } = await import("@/features/durability/attack-wear");
type Use = Parameters<typeof inspectSource>[4];
after(() => pool.end());

const item = async (name: string) => (await rows<{ id: number }>("select id from items where name=$1 and created_by_user_id is null", [name]))[0].id;
const first = (id: number, value = 60) => order({ op: "balance", actor: id, value, reason: "First" });
const hurt = async (id: number) => (await health(id)).state.totalDamage;
const spot = async (id: number, name = "Chest") => (await health(id)).anatomy.hitLocations.find(l => l.name === name)!.result;
const player = async (id: number) => { const user = (await battle()).actors.find(a => a.id === id)!.player; return user ? { id, user } : undefined; };
const sources = (id: number) => seen(async (tx, c, b) => (await list(tx, c, b, id)).options.filter(o => !o.preparation));
const look = (id: number, use: Use) => seen((tx, c, b) => inspectSource(tx, c, b, id, use)).then(({ review }) => review);
const end = async () => { await order({ op: "finish", reason: "Enough" }); await order({ op: "reconcile", reason: "Enough" }); };
/** What someone's copies of an Item have lost, and how many pieces are still in the stack. */
const lost = async (id: number, what: number) => (await rows<{ n: number }>("select durability_lost n from campaign_character_item_instance where character_id=$1 and item_id=$2 and retired_at is null order by id", [id, what])).map(({ n }) => n);
const stacked = async (id: number, what: number) => (await rows<{ n: number }>("select quantity n from campaign_character_item where character_id=$1 and item_id=$2", [id, what]))[0]?.n ?? 0;
const sword = await item("Gladius"), [vest, plate] = (await rows<{ id: number }>("select i.id from items i join armor_profiles a on a.item_id=i.id where a.coverage='Torso' order by i.id limit 2")).map(({ id }) => id);
const [blade] = await rows<{ id: number }>("update weapon_profiles set initiative_cost=4, range_mode='melee', distance_unit='ft', reach_distance=5 where item_id=$1 returning id", [sword]);
await rows("delete from item_armor_damage_modifiers where item_id=any($1)", [[vest, plate]]); await rows("update armor_profiles set armor_layer=case item_id when $1 then 'Padding' else 'Plate' end where item_id=any($2)", [vest, [vest, plate]]);
const durable = (what: number, durability: number) => rows("update items set durability=$2 where id=$1", [what, durability]);
await durable(sword, 1100); await durable(vest, 375); await durable(plate, 375);

/** Gives someone swords in hand, as a stack or as copies, and lets them fight with Strength. */
async function armed(id: number, { copies = 0, stack = 0, worn = 0 } = {}) {
  await insert("campaign_character_weapon_override", { campaign_id: campaign, character_id: id, item_id: sword, weapon_profile_id: blade.id, attribute_key: "STR", reason: "Plain", updated_by_user_id: "god" });
  for (let i = 0; i < copies; i++) await insert("campaign_character_item_instance", { character_id: id, item_id: sword, current_charges: 0, unit_cost_credits: 1, equipment_state: "wielded", durability_lost: worn });
  if (stack) {
    await insert("campaign_character_item", { character_id: id, item_id: sword, quantity: stack, unit_cost_credits: 1 });
    await db.transaction(tx => setStackEquipmentStateInTransaction(tx, { characterId: id, itemId: sword, state: "wielded", quantity: 1 }));
  }
}
async function clad(id: number, what: number, soak: number, quantity = 1) {
  await rows("update armor_profiles set base_soak=$2 where item_id=$1", [what, soak]); await insert("campaign_character_item", { character_id: id, item_id: what, quantity, unit_cost_credits: 1 });
  await db.transaction(tx => setStackEquipmentStateInTransaction(tx, { characterId: id, itemId: what, state: "worn", quantity: 1 }));
}
/** Ann swings her sword once, for exactly this much, at the guard's chest. With Strength 40 three of it come from her arm. */
async function swing(ann: number, guard: number, { base, total, answer }: { base: number; total: number; answer?: string }) {
  await rows("update weapon_profiles set damage=$2 where item_id=$1", [sword, String(base)]);
  await open(ann, guard); await start({ character: ann, side: "ally" }, { character: guard, side: "enemy" }); for (const id of [ann, guard]) await first(id);
  const { key } = (await sources(ann)).find(o => o.name.startsWith("Gladius"))!, use: Use = { key, target: guard, distance: 3 }, review = await look(ann, use);
  await order({ op: "choose", actor: ann, pick: { source: "authored", use: { ...use, review: review.review } } }, await player(ann));
  const extra = total - base - 3; assert.ok(extra >= 0); dice.length = 0; dice.push(Math.ceil(review.targetNumber! / 10) * 10 + extra * 10 + await spot(guard));
  if (answer) dice.push(99);
  const before = await hurt(guard), could = await lands(ann, answer ? { [guard]: answer } : {}); dice.length = 0;
  return { dealt: await hurt(guard) - before, could: could[guard] };
}
const guard = (name = "Guard", more = {}) => character(name, "god", { CON: 90, ...more }, true);

test("A weapon loses the damage past twice its own, or what was soaked, whichever is more", async () => {
  // The owner's six examples: damage of the weapon, total damage, what is soaked, damage dealt, Durability lost.
  for (const [base, total, soak, dealt, loss] of [[1, 6, 0, 6, 4], [1, 6, 2, 4, 4], [1, 6, 5, 1, 5], [6, 11, 0, 11, 0], [6, 11, 5, 6, 5], [6, 11, 7, 4, 7]]) {
    const ann = await character("Ann", "ann", { STR: 40 }), target = await guard();
    await armed(ann, { copies: 1 }); if (soak) await clad(target, vest, soak);
    const result = await swing(ann, target, { base, total });
    assert.deepEqual([result.dealt, await lost(ann, sword)], [dealt, [loss]], `${base} of ${total}, ${soak} soaked`);
    // The armor loses what it absorbed.
    assert.deepEqual([await lost(target, vest), await stacked(target, vest)], [soak ? [soak] : [], 0]);
    await end();
  }
  // Protection that stops everything still wears the weapon.
  const ann = await character("Ann", "ann", { STR: 40 }), target = await guard(); await armed(ann, { copies: 1 }); await clad(target, vest, 50);
  assert.equal((await swing(ann, target, { base: 6, total: 11 })).dealt, 0); assert.deepEqual([await lost(ann, sword), await lost(target, vest)], [[11], [11]]);
});

test("Each layer of armor loses what it absorbed itself", async () => {
  const ann = await character("Ann", "ann", { STR: 40 }), target = await guard(); await armed(ann, { copies: 1 }); await clad(target, vest, 2); await clad(target, plate, 4);
  assert.equal((await swing(ann, target, { base: 6, total: 11 })).dealt, 5);
  assert.deepEqual([await lost(target, vest), await lost(target, plate), await lost(ann, sword)], [[2], [4], [6]]);
});

test("One piece out of several wears alone, keeps it for the next Session, and the library stays as it is", async () => {
  const ann = await character("Ann", "ann", { STR: 40 }), target = await guard(); await armed(ann, { stack: 3 }); await clad(target, vest, 5, 2);
  await swing(ann, target, { base: 6, total: 11 });
  assert.deepEqual([await lost(ann, sword), await stacked(ann, sword), await lost(target, vest), await stacked(target, vest)], [[5], 2, [5], 1]);
  const plan = (await battle()).work.find(w => w.actor === ann)!.plan!;
  // Whatever is sent twice counts once.
  await db.transaction(tx => wearOfPlan(tx, { campaignId: campaign, encounterId: table.turn, planId: plan })); assert.deepEqual(await lost(ann, sword), [5]);
  const mine = (await log()).filter(line => line.includes("Durability")); assert.deepEqual(mine.length, 2, mine.join("\n")); assert.ok(mine.some(line => line === "Ann · Gladius · 5 Durability lost, 1095 of 1100 left."), mine.join("\n"));
  await end();
  // The same sword is in her hand in the next fight. The other two are as good as new.
  await swing(ann, target, { base: 6, total: 11 });
  assert.deepEqual([await lost(ann, sword), await stacked(ann, sword), await lost(target, vest)], [[10], 2, [10]]);
  assert.ok((await sources(ann)).some(o => o.name.startsWith("Gladius") && o.uses === "Durability 1090/1100"));
  assert.deepEqual(await rows("select durability from items where id=any($1) order by durability", [[sword, vest]]), [{ durability: 375 }, { durability: 1100 }]);
  const [{ n }] = await rows<{ n: number }>("select count(*)::int n from campaign_character_item_wear where character_id=$1", [ann]); assert.equal(n, 2);
});

test("A weapon that blocks or parries loses half of what it stopped, rounded up, and the attacker's loses nothing", async () => {
  for (const [answer, total, loss] of [["Parry", 11, 6], ["Block", 10, 5]] as const) {
    const ann = await character("Ann", "ann", { STR: 40 }), target = await guard("Guard", { STR: 60 }); await armed(ann, { copies: 1 }); await armed(target, { copies: 1 });
    assert.equal((await swing(ann, target, { base: 6, total, answer: answer + " · Gladius" })).dealt, 0);
    assert.deepEqual([await lost(target, sword), await lost(ann, sword)], [[loss], [0]]); await end();
  }
});

test("At 0 a piece is broken and stays: armor protects nobody, and a weapon neither strikes nor parries until it is repaired", async () => {
  const ann = await character("Ann", "ann", { STR: 40 }), target = await guard("Guard", { STR: 60 }); await armed(ann, { copies: 1, worn: 1097 }); await armed(target, { copies: 1, worn: 1100 }); await clad(target, vest, 5);
  await durable(vest, 4);
  // The blow that breaks a piece still counts as it was worked out.
  const { dealt, could } = await swing(ann, target, { base: 6, total: 11 }); assert.equal(dealt, 6);
  assert.ok(!could.some(label => label.includes("Gladius")), could.join());
  assert.deepEqual([await lost(ann, sword), await lost(target, vest)], [[1100], [4]]);
  const all = await log(); for (const line of ["Ann · Gladius breaks.", "Guard · " + (await rows<{ name: string }>("select name from items where id=$1", [vest]))[0].name + " breaks."]) assert.ok(all.includes(line), all.join("\n"));
  const views = await table.views(), ofAnn = views[1]; assert.ok(ofAnn?.kind === "battle"); const text = JSON.stringify(ofAnn.events);
  assert.ok(text.includes("Gladius breaks.") && text.includes("3 Durability lost") && !text.includes("4 Durability lost"), "she reads about her own gear, and sees what breaks");
  const broken = (await sources(ann)).find(o => o.name.startsWith("Gladius"))!; assert.match(broken.unavailable!, /^Broken\./); await assert.rejects(look(ann, { key: broken.key, target, distance: 3 }), /unavailable|broken/);
  // The G.O.D. repairs the sword. The vest stays broken, so the next blow lands in full.
  const [{ id: copy }] = await rows<{ id: number }>("select id from campaign_character_item_instance where character_id=$1 and item_id=$2", [ann, sword]), fix = { op: "durability" as const, actor: ann, item: sword, instance: copy, left: 800, reason: "A smith" };
  await assert.rejects(order(fix, { id: ann, user: "ann" }), /./, "a player can't"); await assert.rejects(order({ ...fix, left: 1101 }), /0 to 1100/);
  await order(fix); assert.deepEqual(await lost(ann, sword), [300]); await end();
  assert.equal((await swing(ann, target, { base: 6, total: 11 })).dealt, 11); assert.deepEqual([await lost(ann, sword), await lost(target, vest)], [[300], [4]]);
  await durable(vest, 375);
});

test("What armor absorbs of a punch or a bite comes back to whoever struck it, with the rule on or off", async () => {
  await rows(`update creature_attacks set attack_name='Kick', damage='8', damage_type='Blunt', special_effect='', attack_percentage=50, authoring_json='{"schemaVersion":1,"mode":"melee","initiativeCost":3,"range":{"reach":5,"short":null,"medium":null,"long":null,"unit":"ft"}}' where creature_id=$1`, [horse]);
  for (const wears of [true, false]) {
    await rows("update campaign set gear_wears=$2 where id=$1", [campaign, wears]);
    const ann = await character("Ann", "ann", { CON: 90 }); await clad(ann, vest, 5); await open(ann); await start({ character: ann, side: "ally" }, { creature: horse, side: "enemy" });
    const beast = who(await battle(), "Horse").id; await first(beast);
    const pick = await table.strike(beast, ann); dice.length = 0; dice.push(90 + await spot(ann)); await order(pick); await lands(beast); dice.length = 0;
    const line = (await log()).find(text => text.includes("hurt by the armor they struck")); assert.match(line ?? "", /^Horse 1 · hurt by the armor they struck · 5 damage · .*leg\./, (await log()).join("\n"));
    assert.deepEqual([await lost(ann, vest), await stacked(ann, vest)], wears ? [[5], 0] : [[], 1]); await end();
    // A Character who punches gets it back in the arm they used.
    const bo = await character("Bo", "ann", { STR: 40, CON: 90 }), target = await guard(); await clad(target, vest, 1); await open(bo, target); await start({ character: bo, side: "ally" }, { character: target, side: "enemy" }); await first(bo);
    const punch = (await sources(bo)).find(o => o.name.startsWith("Punch"))!, use: Use = { key: punch.key, target, distance: 3 }, review = await look(bo, use);
    await order({ op: "choose", actor: bo, pick: { source: "authored", use: { ...use, review: review.review } } }, await player(bo)); dice.push(90 + await spot(target)); await lands(bo); dice.length = 0;
    const { state, anatomy } = await health(bo); assert.deepEqual(state.pools.filter(p => p.damage > 0).map(p => [anatomy.pools.find(({ key }) => key === p.poolKey)!.name, p.damage]), [[punch.name.includes("left") ? "Left Arm" : "Right Arm", 1]]); await end();
  }
  await rows("update campaign set gear_wears=true where id=$1", [campaign]);
});

test("Armor that wears while its owner takes something from a pack doesn't stop them, and a worn piece goes on with its wear to someone else", async () => {
  const torch = await item("Torch"), dagger = await item("Dagger"), ann = await character("Ann", "ann", { STR: 40 }), target = await guard(); await armed(ann, { copies: 1, worn: 7 }); await clad(target, vest, 5, 2);
  // Any Item can be made a container. This one takes 20 Initiative to get something out of.
  await rows("insert into container_profiles (item_id, retrieve_initiative_cost) values ($1, 20)", [dagger]); const pack = await insert("campaign_character_item_instance", { character_id: target, item_id: dagger, current_charges: 0, unit_cost_credits: 1 });
  await insert("campaign_character_item", { character_id: target, item_id: torch, quantity: 2, unit_cost_credits: 1 }); await rows("insert into inventory_stack_location (character_id, item_id, container_instance_id, container_item_id, quantity) values ($1,$2,$3,$4,2)", [target, torch, pack, dagger]);
  await rows("update weapon_profiles set damage='6' where item_id=$1", [sword]); await open(ann, target); await start({ character: ann, side: "ally" }, { character: target, side: "enemy" }); await first(ann); await first(target, 61);
  const { key } = (await seen((tx, c, b) => inventory(tx, target, "god", b.encounter))).options.find(o => o.name.startsWith("Retrieve"))!, get = { key, target, gear: { quantity: 1 } };
  const checked = await seen(async (tx, c, b) => checkHandling(tx, b, await runtime(tx, c, b.encounter), { userId: "god", authority: "god-owner" }, target, get)); assert.ok(checked.kind !== "cost");
  await order({ op: "choose", actor: target, pick: { source: "authored", use: { ...get, review: checked.review.review } } });
  const use: Use = { key: (await sources(ann)).find(o => o.name.startsWith("Gladius"))!.key, target, distance: 3 }, review = await look(ann, use); dice.length = 0; dice.push(90 + await spot(target));
  // Everyone has chosen now, so her roll is made at once.
  await order({ op: "choose", actor: ann, pick: { source: "authored", use: { ...use, review: review.review } } }, await player(ann)); await lands(ann); dice.length = 0; assert.deepEqual([await lost(target, vest), await stacked(target, vest)], [[5], 1]);
  const loose = async () => (await seen((tx) => carries(tx, target))).find(i => i.item === torch)?.quantity ?? 0; assert.equal(await loose(), 0);
  for (let i = 0; i < 40 && !await loose(); i++) { const b = await battle(), idle = ordinary(b)[0]; if (idle) await order({ op: "choose", actor: idle, pick: { source: "hold" } }, await player(idle)); else await order({ op: b.engine.pendingActions.some(p => p.status === "completed" && b.work.some(w => w.id === p.id && !w.settled)) ? "resolve" : "step" }); }
  assert.equal(await loose(), 1); await order({ op: "resolve" }); assert.ok((await log()).some(line => /Retrieve .* completed/.test(line)), (await log()).join("\n"));
  // Ann's sword has lost 12 by now. Whoever has it next has it like that.
  const [was] = await lost(ann, sword); assert.ok(was > 7); const option = (await seen((tx, c, b) => deeds(tx, c, b, ann))).options.find(o => o.label.startsWith("Give something to Guard"))!, [{ id: copy }] = await rows<{ id: number }>("select id from campaign_character_item_instance where character_id=$1 and item_id=$2", [ann, sword]);
  await order({ op: "ask", actor: ann, key: option.key, cargo: { item: sword, instance: copy, amount: 1 } }, await player(ann)); await order({ op: "allow", request: (await battle()).asks![0].id, allow: true, cost: 0 });
  await order({ op: "choose", actor: ann, pick: { source: (await battle()).offers.find(o => o.actor === ann && o.deed)!.id } }, await player(ann)); assert.deepEqual([await lost(ann, sword), await lost(target, sword)], [[], [was]]);
  await end(); await rows("delete from inventory_stack_location where container_item_id=$1", [dagger]); await rows("delete from campaign_character_item_instance where id=$1", [pack]); await rows("delete from container_profiles where item_id=$1", [dagger]);
});

test("With the rule off nothing wears, and what was broken works", async () => {
  await rows("update campaign set gear_wears=false where id=$1", [campaign]);
  const ann = await character("Ann", "ann", { STR: 40 }), target = await guard("Guard", { STR: 60 }); await armed(ann, { copies: 1, worn: 1100 }); await clad(target, vest, 5);
  assert.equal((await swing(ann, target, { base: 6, total: 11 })).dealt, 6); assert.deepEqual([await lost(ann, sword), await lost(target, vest), await stacked(target, vest)], [[1100], [], 1]);
  assert.ok(!(await log()).some(line => line.includes("Durability"))); await end(); await rows("update campaign set gear_wears=true where id=$1", [campaign]);
});

/** Ann with something that shoots, loaded with six, and a guard to shoot at. */
async function shooter(type: string, rounds = 1) {
  const gun = await item("Blunderbuss"), ann = await character("Ann", "ann", { DEX: 40, CON: 60 }), target = await guard("Guard", { STR: 60 }); await durable(gun, 300);
  const [profile] = await rows<{ id: number; shells: number }>(`update weapon_profiles set weapon_type=$2, draw_initiative_cost=1, reload_initiative_cost=1, reload_type='Single', capacity_rounds=$3, readiness_mode='draw-is-ready', initiative_cost=1,
    range_mode='ranged', distance_unit='ft', short_range_distance=30, medium_range_distance=60, long_range_distance=90 where item_id=$1 returning id, ammunition_item_id shells`, [gun, type, type === "Bow" ? rounds : 6]);
  await rows("update weapon_profiles set damage='3' where item_id=$1", [profile.shells]);
  const [{ id: mode }] = await rows<{ id: number }>("update weapon_firing_modes set base_cycling_initiative_cost=0, base_recoil_reset_initiative_cost=0, delivery_cadence='per-trigger', rounds_per_cadence=$2, mechanics_review_required=false where weapon_profile_id=$1 returning id", [profile.id, rounds]);
  await insert("campaign_character_item", { character_id: ann, item_id: profile.shells, quantity: 9, unit_cost_credits: 1 });
  await insert("campaign_character_weapon_override", { campaign_id: campaign, character_id: ann, item_id: gun, weapon_profile_id: profile.id, attribute_key: "DEX", reason: "Plain aim", updated_by_user_id: "god" });
  const copy = await insert("campaign_character_item_instance", { character_id: ann, item_id: gun, current_charges: 0, unit_cost_credits: 1 });
  for (const more of [{ operation: "initialize" as const, firingModeId: mode }, { operation: "load" as const, rounds: type === "Bow" ? rounds : 6, expectedVersion: 1 }])
    await db.transaction(tx => prepareCharacterFirearm(tx, "ann", { characterId: ann, instanceId: copy, requestKey: `${more.operation} ${copy}`, ...more }));
  await rows("update campaign_character_item_instance set equipment_state='wielded' where id=$1", [copy]);
  const fire = async (roll: number, answers: Record<number, string> = {}) => {
    const use: Use = { key: (await sources(ann)).find(o => o.name.startsWith("Blunderbuss"))!.key, target, distance: 20, firingMode: mode };
    await order({ op: "range", actor: ann, selection: use }, { id: ann, user: "ann" }); await order({ op: "distance", request: (await battle()).distances!.at(-1)!.id, accept: true, reason: "Yes" });
    const before = await hurt(target), { review } = await look(ann, use); dice.length = 0; dice.push(roll, 99);
    await order({ op: "choose", actor: ann, pick: { source: "authored", use: { ...use, review } } }, { id: ann, user: "ann" }); await lands(ann, answers); dice.length = 0; return await hurt(target) - before;
  };
  return { ann, target, gun, mode, copy, shells: profile.shells, fire, async load(more: { rounds: number } | null) {
    const [{ version }] = await rows<{ version: number }>("select version from campaign_character_firearm_state where item_instance_id=$1", [copy]);
    await db.transaction(tx => prepareCharacterFirearm(tx, "ann", { characterId: ann, instanceId: copy, operation: more ? "load" : "unload", rounds: more?.rounds, expectedVersion: version, requestKey: randomUUID() }));
  }, async shoot(roll: number, answers: Record<number, string> = {}) {
    await open(ann, target); await start({ character: ann, side: "ally" }, { character: target, side: "enemy" }); for (const id of [ann, target]) await first(id);
    return fire(roll, answers);
  } };
}

test("A bow or crossbow loses 1 for each shot, and any other gun 2 for each round, hit or miss", async () => {
  for (const [type, rounds, loss] of [["Bow", 1, 1], ["Crossbow", 1, 1], ["Handgun", 1, 2], ["Rifle", 3, 6]] as const) {
    const { ann, target, gun, shoot } = await shooter(type, rounds), chest = await spot(target);
    const dealt = await shoot(80 + chest); assert.ok(dealt > 0); assert.deepEqual(await lost(ann, gun), [loss], type);
    // Ordinary shots add their extra successes. In a burst each of them is another bullet.
    if (rounds === 1) assert.ok(dealt > 3, type + " " + dealt); else assert.equal(dealt % 3, 0); await end();
    if (type === "Handgun") { assert.equal(await shoot(20), 0); assert.deepEqual(await lost(ann, gun), [loss * 2]); await end(); }
  }
});

/** What lies in the Scene to pick up. Each fight here has its own Scene. */
const lying = async () => (await db.transaction(tx => interactions(tx, table.at()))).data.targets.flatMap(t => t.lots.map(l => `${l.label} × ${l.quantity}`));
/** Takes what begins like this from the ground. */
async function take(id: number, label: string) {
  const option = (await seen((tx, c, b) => deeds(tx, c, b, id))).options.find(o => o.label.startsWith("Take " + label)); assert.ok(option, label);
  await order({ op: "ask", actor: id, key: option.key }, await player(id)); const { id: request } = (await battle()).asks![0];
  await order({ op: "allow", request, allow: true, cost: 0 }); await order({ op: "choose", actor: id, pick: { source: (await battle()).offers.find(o => o.actor === id && o.deed)!.id } }, await player(id));
}

test("A weapon that can't shoot yet says what it needs, before anybody is asked how far away the target is", async () => {
  const { ann, target, copy, load } = await shooter("Crossbow"), says = async () => (await sources(ann)).find(o => o.instanceId === copy)?.unavailable;
  await load(null); await open(ann, target); await start({ character: ann, side: "ally" }, { character: target, side: "enemy" }); for (const id of [ann, target]) await first(id);
  assert.equal(await says(), "Not loaded. Load it first."); await end();
  await load({ rounds: 1 }); await rows("update campaign_character_firearm_state set requires_cycling=true where item_instance_id=$1", [copy]);
  await open(ann, target); await start({ character: ann, side: "ally" }, { character: target, side: "enemy" }); for (const id of [ann, target]) await first(id);
  assert.equal(await says(), "Prepare the next shot first."); await rows("update campaign_character_firearm_state set requires_cycling=false where item_instance_id=$1", [copy]);
  assert.equal(await says(), undefined); await end();
});

test("An arrow wears like a sword, lies where it was shot, and can be shot again until it breaks", async () => {
  const { ann, target, shells, load, shoot } = await shooter("Bow"); await durable(shells, 12); await clad(target, vest, 5); const shot = 80 + await spot(target), name = (await rows<{ name: string }>("select name from items where id=$1", [shells]))[0].name;
  assert.equal(await stacked(ann, shells), 8);
  // Three of its own and what the extra successes add. Five of it are soaked, more than what is past twice its own.
  const dealt = await shoot(shot), loss = Math.max(5, dealt + 5 - 6); assert.ok(dealt > 0);
  assert.deepEqual([await lost(ann, shells), await stacked(ann, shells), await lying()], [[loss], 8, [`${name} · ${12 - loss}/12 × 1`]]);
  assert.ok((await log()).some(line => line.includes(`${name} · ${loss} Durability lost, ${12 - loss} of 12 left.`))); assert.equal((await rows("select 1 from campaign_character_item_wear where reason='Struck with it' and character_id=$1", [ann])).length, 1);
  await take(ann, name); assert.deepEqual(await lying(), []); await end();
  // Fresh arrows are loaded first. Without any the worn one is, and it goes back to the pack as it was.
  await load({ rounds: 1 }); assert.deepEqual([await lost(ann, shells), await stacked(ann, shells)], [[loss], 7]); await load(null); assert.equal(await stacked(ann, shells), 8);
  await rows("delete from campaign_character_item where character_id=$1 and item_id=$2", [ann, shells]);
  await load({ rounds: 1 }); assert.deepEqual([await lost(ann, shells), await stacked(ann, shells)], [[], 0]); await load(null); assert.deepEqual([await lost(ann, shells), await stacked(ann, shells)], [[loss], 0]);
  await load({ rounds: 1 }); await shoot(shot); assert.deepEqual([await lost(ann, shells), await stacked(ann, shells)], [[Math.min(12, loss * 2)], 0]); await end();
  // At nothing it is broken. It is still theirs, and can't be loaded until it is repaired.
  await rows("update campaign_character_item_instance set durability_lost=12 where character_id=$1 and item_id=$2", [ann, shells]); await rows("delete from inventory_instance_custody where character_id=$1", [ann]);
  await assert.rejects(load({ rounds: 1 }), /./); await rows("update campaign_character_item_instance set durability_lost=11 where character_id=$1 and item_id=$2", [ann, shells]); await load({ rounds: 1 });
});

test("Arrows that hit nothing are as good as new and lie together, and what lies on the ground can't be loaded", async () => {
  const { ann, shells, load, shoot, fire } = await shooter("Crossbow"), name = (await rows<{ name: string }>("select name from items where id=$1", [shells]))[0].name; await durable(shells, 12);
  assert.equal(await stacked(ann, shells), 3); assert.equal(await shoot(20), 0); assert.deepEqual(await lying(), [`${name} × 1`]); assert.equal(await fire(20), 0); assert.deepEqual([await lost(ann, shells), await stacked(ann, shells), await lying()], [[], 5, [`${name} × 2`]]);
  await take(ann, name); const left = await lying(); assert.ok(left.length < 2, left.join()); await end();
  await rows("update campaign_character_item set quantity=1 where character_id=$1 and item_id=$2", [ann, shells]); await assert.rejects(load({ rounds: 1 }), /./); await rows("update campaign_character_item set quantity=2 where character_id=$1 and item_id=$2", [ann, shells]); await load({ rounds: 1 });
});

test("Bullets are used up, and so are arrows where gear doesn't wear", async () => {
  const gun = await shooter("Handgun"); await durable(gun.shells, 12); assert.ok(await gun.shoot(80 + await spot(gun.target)) > 0); assert.deepEqual([await lost(gun.ann, gun.shells), await stacked(gun.ann, gun.shells), await lying()], [[], 3, []]); await end();
  await rows("update campaign set gear_wears=false where id=$1", [campaign]);
  const bow = await shooter("Bow"); await rows("delete from campaign_character_item where character_id=$1 and item_id=$2", [bow.ann, bow.shells]); await bow.load(null); await rows("delete from campaign_character_item where character_id=$1 and item_id=$2", [bow.ann, bow.shells]);
  await insert("campaign_character_item_instance", { character_id: bow.ann, item_id: bow.shells, current_charges: 0, unit_cost_credits: 1, durability_lost: 4 }); await bow.load({ rounds: 1 });
  assert.ok(await bow.shoot(80 + await spot(bow.target)) > 0); assert.deepEqual([await lost(bow.ann, bow.shells), await lost(bow.ann, bow.gun), await lying()], [[], [0], []]); await end(); await rows("update campaign set gear_wears=true where id=$1", [campaign]);
});

test("After a critical failure the G.O.D. says what the shot cost the weapon, before the fight can end", async () => {
  const { ann, gun, shoot } = await shooter("Crossbow"); assert.equal(await shoot(1), 0); assert.deepEqual(await lost(ann, gun), [0]);
  const [open] = (await battle()).strains!; assert.deepEqual([open.name, open.usual], ["Blunderbuss", 1]);
  const [ofGod, ofAnn] = await table.views(); assert.ok(ofGod?.kind === "battle" && ofGod.strains?.length === 1 && ofAnn?.kind === "battle" && ofAnn.strains === undefined);
  await assert.rejects(order({ op: "strain", id: open.id, amount: 0 }, { id: ann, user: "ann" }), /./); await order({ op: "finish", reason: "Enough" }); await assert.rejects(order({ op: "reconcile", reason: "Enough" }), /how much Durability Ann's Blunderbuss loses/);
  await order({ op: "strain", id: open.id, amount: 12 }); assert.deepEqual(await lost(ann, gun), [12]); await assert.rejects(order({ op: "strain", id: open.id, amount: 12 }), /decided already/); await order({ op: "reconcile", reason: "Enough" });
});

test("The same when the one they aimed at was too slow to answer", async () => {
  const { ann, gun, target, fire } = await shooter("Crossbow"); await open(ann, target); await start({ character: ann, side: "ally" }, { character: target, side: "enemy" });
  await first(ann); await order({ op: "balance", actor: target, value: 1, reason: "Slow" });
  assert.equal(await fire(1), 0); const [strain] = (await battle()).strains!; assert.deepEqual(await lost(ann, gun), [0]); await order({ op: "strain", id: strain.id, amount: 4 }); assert.deepEqual(await lost(ann, gun), [4]);
});

test("A sword that stops shots loses half of the damage of those it stopped", async () => {
  const { target, shoot } = await shooter("Handgun"); await armed(target, { copies: 1 }); const chest = await spot(target);
  // Three of its own and three for the extra successes: six were stopped.
  assert.equal(await shoot(80 + chest, { [target]: "Parry · Gladius" }), 0); assert.deepEqual(await lost(target, sword), [3]);
});

test("A fall or a fire wears the armor that takes something off it", async () => {
  const id = await guard("Climber"); await clad(id, vest, 2); await open(id); await start({ character: id, side: "ally" });
  await order({ op: "injure", actor: id, name: "Falling beam", amount: 5, type: "Blunt", location: await spot(id), protected: true, reason: "It came down" }); assert.deepEqual([await hurt(id), await lost(id, vest)], [3, [2]]);
  await order({ op: "injure", actor: id, name: "Falling beam", amount: 5, type: "Blunt", location: await spot(id), protected: false, reason: "Again" }); assert.deepEqual([await hurt(id), await lost(id, vest)], [8, [2]]);
});

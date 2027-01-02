// One attack that hits several people. See docs/rules/live-fight-gaps-2027-01-01.md.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { dice, horse, openTable, who } from "../fixtures/table.mjs";

const table = await openTable("one_for_many"), { battle, campaign, character, db, health, insert, lands, log, map, open, order, pool, rows, seen, start } = table;
const { candidate, inspectSource, list } = await import("@/features/tabletop-battle/source"), { ordinary } = await import("@/features/tabletop-battle/state"), { windows } = await import("@/features/tabletop-battle/response");
type Use = Parameters<typeof inspectSource>[4];
after(() => pool.end());

const item = async (name: string) => (await rows<{ id: number }>("select id from items where name=$1 and created_by_user_id is null", [name]))[0].id;
const first = (id: number, value = 60) => order({ op: "balance", actor: id, value, reason: "First" });
const hurt = async (id: number) => { const { state, anatomy } = await health(id); return state.pools.filter(({ damage }) => damage > 0).map(({ poolKey, damage }) => [anatomy.pools.find(({ key }) => key === poolKey)!.name, damage] as const); };
const player = async (id: number) => { const user = (await battle()).actors.find(a => a.id === id)!.player; return user ? { id, user } : undefined; };
const source = (id: number, name: string) => seen(async (tx, c, b) => (await list(tx, c, b, id)).options.find(o => o.name.startsWith(name) && !o.preparation)!);
const look = (id: number, use: Use) => seen((tx, c, b) => inspectSource(tx, c, b, id, use)).then(found => found.review);
const choose = async (id: number, use: Use) => order({ op: "choose", actor: id, pick: { source: "authored", use: { ...use, review: (await look(id, use)).review } } }, await player(id));
/** What a player asks before they attack, and what each of them is shown about it: the G.O.D. first, then the players. */
const ask = async (id: number, use: Use) => order({ op: "range", actor: id, selection: use }, await player(id));
const asked = async () => (await table.views()).map(view => view?.kind === "battle" ? view.distances?.map(({ others, hits, wide, about, accepted }) => ({ others, hits, wide, about, accepted })) ?? [] : []);
const allow = async (others?: number[], accept = true) => order({ op: "distance", request: (await battle()).distances!.at(-1)!.id, accept, others, reason: accept ? "They stand close together" : "Too far apart" });
/** Everyone who could defend themselves. */
const hit = (could: Record<number, string[]>) => Object.keys(could).map(Number).sort();
/** Ann with a sword, two guards beside her and one far away, on a map. */
async function swordfight() {
  const sword = await item("Gladius"), ann = await character("Ann", "ann", { STR: 40 }), left = await character("Left", "god", { CON: 60, DEX: 90 }, true), right = await character("Right", "god", { CON: 60 }, true), far = await character("Far", "god", { CON: 60, DEX: 90 }, true);
  const [profile] = await rows<{ id: number }>("update weapon_profiles set initiative_cost=4, damage='3', range_mode='melee', distance_unit='ft', reach_distance=5 where item_id=$1 returning id", [sword]);
  for (const character_id of [ann, left]) {
    await insert("campaign_character_weapon_override", { campaign_id: campaign, character_id, item_id: sword, weapon_profile_id: profile.id, attribute_key: "STR", reason: "Plain", updated_by_user_id: "god" });
    await insert("campaign_character_item_instance", { character_id, item_id: sword, current_charges: 0, unit_cost_credits: 1, equipment_state: "wielded" });
  }
  await open(ann, left, right, far); await map({ [ann]: { x: 20, y: 20 } });
  await start({ character: ann, side: "ally" }, { character: left, side: "enemy", at: { x: 21, y: 20 } }, { character: right, side: "enemy", at: { x: 20, y: 21 } }, { character: far, side: "enemy", at: { x: 24, y: 20 } });
  for (const id of [ann, left, right]) await first(id); const { key, rangeMode } = await source(ann, "Gladius");
  return { ann, left, right, far, use: { key, target: left, mode: rangeMode === "hybrid" ? "melee" : undefined } as Use };
}

test("A player asks to hit two with one swing, the G.O.D. agrees, and each of them defends themselves", async () => {
  const { ann, left, right, far, use } = await swordfight();
  await assert.rejects(look(ann, { ...use, others: [far] }), /Far is out of reach/); await assert.rejects(look(ann, { ...use, others: [left] }), /Choose everyone once/);
  await assert.rejects(look(ann, { ...use, others: [ann] }), /people who are here/); await assert.rejects(look(ann, { ...use, others: [right], called: 0 }), /can't be aimed at one part/);
  const both = { ...use, others: [right] };
  await assert.rejects(look(ann, both), /Ask the G\.O\.D\. to confirm this first/);
  await ask(ann, both); const waits = { others: [right], hits: undefined, wide: undefined, about: undefined, accepted: undefined };
  assert.deepEqual(await asked(), [[waits], [waits]]); await assert.rejects(ask(ann, both), /Already waiting/);
  await assert.rejects(order({ op: "distance", request: (await battle()).distances!.at(-1)!.id, accept: true, reason: "Yes" }, { id: ann, user: "ann" }), /./, "only the G.O.D. decides");
  await allow(); assert.deepEqual((await look(ann, both)).others, [right]);
  await choose(ann, both);
  // Left throws the same number with a better chance. Right just stands there.
  assert.deepEqual(hit(await lands(ann, { [left]: "Dodge" })), [left, right].sort());
  assert.deepEqual(await hurt(left), []); const [[part, damage]] = await hurt(right); assert.ok(damage > 0, part as string);
  assert.ok((await log()).some(line => line.includes("1 of them kept it off")), (await log()).join("\n"));
  assert.deepEqual(await hurt(far), []);
});

test("The G.O.D. has the last word on who it hits, and whoever has left by then isn't hit", async () => {
  const { ann, left, right, far, use } = await swordfight(), both = { ...use, others: [right] };
  await ask(ann, both); await allow(undefined, false); await assert.rejects(look(ann, both), /Ask the G\.O\.D\./);
  assert.deepEqual((await asked()).map(list => list.map(r => r.accepted)), [[], [false]]);
  // Asked again, they say who it really hits. A player isn't told whom the G.O.D. added.
  await ask(ann, both); await assert.rejects(allow([left]), /people who are here/); await assert.rejects(allow([ann]), /people who are here/);
  await allow([right, far]); assert.deepEqual((await look(ann, both)).others, [right, far]);
  assert.ok((await asked())[1].every(r => r.hits === undefined));
  await order({ op: "leave", actor: far, reason: "Runs away" }); assert.deepEqual((await look(ann, both)).others, [right]);
  // One target is still simply a swing with a sword, without asking.
  await choose(ann, use); assert.deepEqual(hit(await lands(ann)), [left]); assert.deepEqual([(await hurt(left)).length, await hurt(right)], [1, []]);
});

test("A player isn't told that someone they don't know about kept an attack off", async () => {
  const { ann, left, right, far, use } = await swordfight(), both = { ...use, others: [right] }; await first(far); await order({ op: "reveal", actor: far, visible: false });
  await ask(ann, both); await allow([right, far]); await choose(ann, both); await lands(ann, { [far]: "Dodge" });
  assert.deepEqual([(await hurt(left)).length, (await hurt(right)).length, (await hurt(far)).length], [1, 1, 0]);
  const [ofGod, ofAnn] = (await table.views()).map(view => view?.kind === "battle" ? view.events.map(({ summary }) => summary).filter(text => text.startsWith("Gladius · ")) : []);
  assert.ok(ofGod.some(text => text.includes("1 of them kept it off"))); assert.ok(ofAnn.length && !ofAnn.some(text => /kept it off|stopped/.test(text)), ofAnn.join("\n"));
});

test("The G.O.D. picks freely for those they play, and a block saves only the one who blocks", async () => {
  const { ann, left, right, use: { mode } } = await swordfight(), { key } = await source(left, "Gladius");
  await choose(left, { key, mode, target: ann, others: [right] });
  dice.push(95, 99); const could = await lands(left, { [ann]: "Block · Gladius" }); dice.length = 0;
  assert.deepEqual(hit(could), [ann, right].sort());
  assert.deepEqual(await hurt(ann), []); assert.equal((await hurt(right)).length, 1);
});

test("An attack that fills an area hits everyone the G.O.D. names, and its source as well if they say so", async () => {
  await rows(`update creature_attacks set damage='3', special_effect='', attack_percentage=50, authoring_json='{"schemaVersion":1,"mode":"aoe","initiativeCost":3,"range":{"reach":null,"short":null,"medium":null,"long":null,"unit":"ft"}}' where creature_id=$1`, [horse]);
  const ann = await character("Ann", "ann", { CON: 60 }), bob = await character("Bob", "bob", { CON: 60 });
  await open(ann, bob); await start({ character: ann, side: "enemy" }, { character: bob, side: "enemy" }, { creature: horse, side: "ally" });
  const beast = who(await battle(), "Horse").id; for (const id of [ann, bob, beast]) await first(id);
  const { key, name } = (await seen((tx, c, b) => list(tx, c, b, beast))).options.find(o => o.kind === "creature-attack")!;
  await assert.rejects(look(beast, { key, target: ann, called: 0 }), /can't be aimed at one part/, name);
  const { aimable } = await seen((tx, c, b) => candidate(tx, c, b, beast, { key, target: ann })); assert.deepEqual(aimable, []);
  await choose(beast, { key, target: ann, others: [bob, beast] });
  assert.deepEqual(hit(await lands(beast)), [ann, bob].sort());
  for (const id of [ann, bob]) assert.equal((await hurt(id)).length, 1, String(id));
  const [{ total }] = await rows<{ total: number }>("select (local_state_json->'health'->>'totalDamage')::float total from campaign_session_encounter_participant where encounter_id=$1 and character_id=$2", [(await battle()).encounter, beast]);
  assert.ok(total > 0, "what it does reaches itself too");
});

/** Ann with a launcher that holds two rounds, ready to fire. */
async function launcher(kind = "Explosive") {
  const gun = await item("Blunderbuss"), { prepareCharacterFirearm } = await import("@/features/items/firearm-setup-service"), ann = await character("Ann", "ann", { DEX: 40, CON: 60 });
  const [profile] = await rows<{ id: number; shells: number }>(`update weapon_profiles set weapon_type=$2, draw_initiative_cost=1, reload_initiative_cost=1, reload_type='Single', capacity_rounds=6, readiness_mode='draw-is-ready', initiative_cost=1,
    range_mode='ranged', distance_unit='ft', short_range_distance=30, medium_range_distance=60, long_range_distance=90 where item_id=$1 returning id, ammunition_item_id shells`, [gun, kind]);
  await rows("update weapon_profiles set damage='4', rules_text='It bursts within 10 ft.' where item_id=$1", [profile.shells]);
  const [{ id: mode }] = await rows<{ id: number }>("update weapon_firing_modes set base_cycling_initiative_cost=1, base_recoil_reset_initiative_cost=1, delivery_cadence='per-trigger', rounds_per_cadence=1, mechanics_review_required=false where weapon_profile_id=$1 returning id", [profile.id]);
  await insert("campaign_character_item", { character_id: ann, item_id: profile.shells, quantity: 9, unit_cost_credits: 1 });
  await insert("campaign_character_weapon_override", { campaign_id: campaign, character_id: ann, item_id: gun, weapon_profile_id: profile.id, attribute_key: "DEX", reason: "Plain aim", updated_by_user_id: "god" });
  const copy = await insert("campaign_character_item_instance", { character_id: ann, item_id: gun, current_charges: 0, unit_cost_credits: 1 });
  for (const more of [{ operation: "initialize" as const, firingModeId: mode }, { operation: "load" as const, rounds: 2, expectedVersion: 1 }])
    await db.transaction(tx => prepareCharacterFirearm(tx, "ann", { characterId: ann, instanceId: copy, requestKey: `${more.operation} ${copy}`, ...more }));
  await rows("update campaign_character_item_instance set equipment_state='wielded' where id=$1", [copy]);
  return { ann, mode };
}

test("A launcher's blast hits whoever the G.O.D. says, each with their own defense and armor", async () => {
  const { ann, mode } = await launcher(), { setStackEquipmentStateInTransaction } = await import("@/features/items/equipment-state-service");
  const [near, quick, clad, far] = await Promise.all(["Near", "Quick", "Clad", "Far"].map(name => character(name, "god", { CON: 60, DEX: name === "Quick" ? 90 : 25 }, true)));
  const [{ id: vest }] = await rows<{ id: number }>("select i.id from items i join armor_profiles a on a.item_id=i.id where a.coverage='Torso' order by i.id limit 1");
  await rows("delete from item_armor_damage_modifiers where item_id=$1", [vest]); await rows("update armor_profiles set base_soak=1 where item_id=$1", [vest]);
  await insert("campaign_character_item", { character_id: clad, item_id: vest, quantity: 1, unit_cost_credits: 1 });
  await db.transaction(tx => setStackEquipmentStateInTransaction(tx, { characterId: clad, itemId: vest, state: "worn", quantity: 1 }));
  await open(ann, near, quick, clad, far); await start({ character: ann, side: "ally" }, ...[near, quick, clad, far].map(character => ({ character, side: "enemy" as const })));
  for (const id of [ann, near, quick, clad, far]) await first(id);
  const option = await source(ann, "Blunderbuss"); assert.equal(option.blast, true);
  const use: Use = { key: option.key, target: near, distance: 20, firingMode: mode };
  await assert.rejects(look(ann, { ...use, others: [quick] }), /one target/, "a player doesn't say who is in it"); await assert.rejects(look(ann, { ...use, called: 0 }), /can't be aimed at one part/);
  await ask(ann, use);
  assert.deepEqual(await asked(), [{ about: "It bursts within 10 ft." }, {}].map(more => [{ others: undefined, hits: undefined, wide: true, about: undefined, accepted: undefined, ...more }]));
  await allow([quick, clad, ann]); const review = await look(ann, use); assert.deepEqual(review.others, [quick, clad, ann]);
  await choose(ann, use);
  const chest = (await health(near)).anatomy.hitLocations.find(({ name }) => name === "Chest")!.result; dice.push(90 + chest);
  assert.deepEqual(hit(await lands(ann, { [quick]: "Dodge" })), [near, quick, clad].sort()); dice.length = 0;
  // The round does 4, and every extra success adds 1, for each of them. The vest takes 1 of it.
  const [{ rolled, target }] = await rows<{ rolled: number; target: number }>("select result_total::int rolled, (mechanical_snapshot->'resolution'->>'finalTarget')::int target from campaign_session_roll where roller_character_id=$1 and purpose_kind='attack' order by id desc limit 1", [ann]);
  const full = 4 + Math.floor((rolled - target) / 10); assert.ok(full > 4, `${rolled} against ${target}`);
  assert.deepEqual([await hurt(near), await hurt(quick), await hurt(clad), await hurt(ann), await hurt(far)], [[["Torso", full]], [], [["Torso", full - 1]], [["Torso", full]], []], (await log()).join("\n"));
});

/** Time passes until this is done. Nobody answers it. */
async function pass(work: number) {
  for (let i = 0; i < 30 && (await battle()).engine.pendingActions.find(({ id }) => id === work)?.status !== "completed"; i++) {
    const [window] = await seen((tx, c, b) => windows(tx, b, c)), idle = ordinary(await battle())[0];
    if (window) await order({ op: "awareness", opportunity: window.id, allow: false, reason: "Too quick" }); else if (idle) await order({ op: "choose", actor: idle, pick: { source: "hold" } }, await player(idle)); else await order({ op: "step" });
  }
}

test("Someone caught in a blast who leaves while the shooter still aims doesn't end the shot, and the one aimed at does", async () => {
  for (const gone of [1, 0]) {
    const { ann, mode } = await launcher(), two = await Promise.all(["Near", "Side"].map(name => character(name, "god", { CON: 60 }, true))), [near, side] = two;
    await open(ann, near, side); await start({ character: ann, side: "ally" }, { character: near, side: "enemy" }, { character: side, side: "enemy" }); for (const id of [ann, near, side]) await first(id);
    const use: Use = { key: (await source(ann, "Blunderbuss")).key, target: near, distance: 20, firingMode: mode, aim: 3 };
    await ask(ann, use); await allow([side]); await choose(ann, use); for (const id of two) await order({ op: "choose", actor: id, pick: { source: "hold" } });
    await order({ op: "leave", actor: two[gone], reason: "Runs away" });
    const aim = (await battle()).work.find(w => w.actor === ann)!; assert.deepEqual([aim.aim, aim.away], [true, [{ id: two[gone] }]]);
    await pass(aim.id);
    const rule = { op: "ruleAway" as const, target: two[gone], lands: false, reason: "Already gone" }; await order({ ...rule, work: aim.id });
    if (gone) {
      await order({ op: "resolve" }); const shot = (await battle()).work.findLast(w => w.actor === ann)!; assert.notEqual(shot.id, aim.id); dice.push(90 + (await health(near)).anatomy.hitLocations.find(({ name }) => name === "Chest")!.result);
      // The shot itself asks about them once more.
      await pass(shot.id);
      await order({ ...rule, work: shot.id }); await lands(ann); dice.length = 0;
    } else assert.equal((await battle()).work.find(w => w.id === aim.id)!.settled, true);
    assert.deepEqual([(await hurt(near)).length, await hurt(side)], [gone, []]); assert.equal((await battle()).work.filter(w => w.actor === ann).length, 1 + gone);
  }
});

test("A launcher that misses hits nobody, and an ordinary gun never hits more than one", async () => {
  const { ann, mode } = await launcher(), near = await character("Near", "god", { CON: 60 }, true), side = await character("Side", "god", { CON: 60 }, true);
  await open(ann, near, side); await start({ character: ann, side: "ally" }, { character: near, side: "enemy" }, { character: side, side: "enemy" }); for (const id of [ann, near, side]) await first(id);
  const use: Use = { key: (await source(ann, "Blunderbuss")).key, target: near, distance: 20, firingMode: mode };
  await ask(ann, use); await allow([side]); await choose(ann, use); dice.push(12); await lands(ann); dice.length = 0;
  assert.deepEqual([await hurt(near), await hurt(side)], [[], []]);

  const plain = await launcher("Shotgun"); await open(plain.ann, near, side); await start({ character: plain.ann, side: "ally" }, { character: near, side: "enemy" }, { character: side, side: "enemy" }); await first(plain.ann);
  const { key, blast } = await source(plain.ann, "Blunderbuss"), shot: Use = { key, target: near, distance: 20, firingMode: plain.mode }; assert.equal(blast, false);
  await assert.rejects(look(plain.ann, { ...shot, others: [side] }), /one target/);
  await ask(plain.ann, shot); await assert.rejects(allow([side]), /one target/); await allow();
});

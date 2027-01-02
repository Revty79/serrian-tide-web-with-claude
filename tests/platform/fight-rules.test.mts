// The owner's fight rules of January 1, 2027: called shots and what followed. See docs/rules/owner-rulings-2027-01-01.md.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { horse, human, initiative, openTable, who } from "../fixtures/table.mjs";

const table = await openTable("fight_rules"), { battle, campaign, cast, caster, character, db, health, insert, land, log, open, order, pool, rows, seen, start } = table;
const { inspectSource, list } = await import("@/features/tabletop-battle/source"), { decisions } = await import("@/features/tabletop-battle/resolve"), { readLasting } = await import("@/features/tabletop-battle/lasting"), { landingAreas } = await import("@/features/tabletop-battle/state");
const { executeCommand } = await import("@/features/tabletop-session/service"), { authorize } = await import("@/features/tabletop-session/authority"), { secondRolls } = await import("@/features/tabletop-multiplayer/reroll");
type Battle = Awaited<ReturnType<typeof battle>>;
type Use = Parameters<typeof inspectSource>[4];
after(() => pool.end());

const item = async (name: string) => (await rows<{ id: number }>("select id from items where name=$1 and created_by_user_id is null", [name]))[0].id;
/** What someone sees before they commit to an attack. Their first source whose name begins like this, if there is one. */
const review = (actor: number, target: number, name = "", more: Partial<Use> = {}) => seen(async (tx, c, b) => {
  const source = (await list(tx, c, b, actor)).options.find(o => ["weapon", "creature-attack"].includes(o.kind) && !o.preparation && !o.unavailable && o.name.startsWith(name))!;
  const use: Use = { key: source.key, target, mode: source.rangeMode === "hybrid" ? "melee" : undefined, distance: 1, ...source.position ? { position: "Close enough" } : {}, ...more };
  const { review, ...rest } = await inspectSource(tx, c, b, actor, use);
  return { review, use: { ...use, review: review.review }, aimable: "aimable" in rest ? rest.aimable ?? [] : [] };
});
const attack = async (actor: number, target: number, name = "", more: Partial<Use> = {}, user?: string) => {
  const found = await review(actor, target, name, more);
  await order({ op: "choose", actor, pick: { source: "authored", use: found.use } }, user ? { id: actor, user } : undefined);
  return found;
};
/** What a roll of 95 has beyond its first success. */
const extra = (needed: number) => Math.floor((95 - needed) / 10);
const hurt = async (id: number) => { const { state, anatomy } = await health(id); return state.pools.filter(({ damage }) => damage > 0).map(({ poolKey, damage }) => [anatomy.pools.find(({ key }) => key === poolKey)!.name, damage]); };

test("M1: a called shot lands where it was aimed, and the roll is harder by the part's own number", async () => {
  await rows("update creature_attacks set damage='3', special_effect='' where creature_id=$1", [horse]);
  const id = await character("Target", "ann");
  await open(id); await start({ character: id, side: "enemy" }, { creature: horse, side: "ally" });
  const beast = who(await battle(), "Horse").id;
  await order({ op: "balance", actor: beast, value: 60, reason: "First" });
  const plain = await review(beast, id);
  const parts = Object.fromEntries(plain.aimable.map(({ name, penalty }) => [name, penalty]));
  assert.deepEqual([parts.Head, parts["Left Arm"], parts["Right Lower Leg"], parts.Chest], [10, 5, 5, 0], JSON.stringify(parts));
  for (const { location, name, penalty } of plain.aimable) {
    const { review: aimed } = await review(beast, id, "", { called: location });
    assert.equal(aimed.targetNumber! - plain.review.targetNumber!, penalty, name); assert.equal(aimed.called, name);
  }
  await assert.rejects(review(beast, id, "", { called: 9 + 1 as never }));
  // A 95 would hit place 5. The head is where they aimed.
  const head = plain.aimable.find(({ name }) => name === "Head")!;
  await attack(beast, id, "", { called: head.location }); await land(beast, id);
  // Up close it does no more damage than any other hit that rolled as well.
  assert.deepEqual(await hurt(id), [["Head", 3 + extra(plain.review.targetNumber! + 10)]]);
});

test("M1: a player aims a gun by the same numbers without asking, and the shot adds Dexterity once", async () => {
  const gun = await item("Blunderbuss"), { prepareCharacterFirearm } = await import("@/features/items/firearm-setup-service"), { getAttributeModifier } = await import("@/features/characters/character-rules");
  // The starter gun has no numbers for a live fight yet, and fires one shot at a time.
  const [profile] = await rows<{ id: number; shells: number }>(`update weapon_profiles set draw_initiative_cost=1, reload_initiative_cost=1, reload_type='Single', capacity_rounds=6, readiness_mode='draw-is-ready', initiative_cost=1,
    range_mode='ranged', distance_unit='ft', short_range_distance=30, medium_range_distance=60, long_range_distance=90 where item_id=$1 returning id, ammunition_item_id shells`, [gun]);
  await rows("update weapon_profiles set damage='2' where item_id=$1", [profile.shells]);
  const timing = { base_cycling_initiative_cost: 1, base_recoil_reset_initiative_cost: 1, delivery_cadence: "per-trigger", mechanics_review_required: false };
  const [single] = await rows<{ id: number }>("update weapon_firing_modes set base_cycling_initiative_cost=1, base_recoil_reset_initiative_cost=1, delivery_cadence='per-trigger', rounds_per_cadence=1, mechanics_review_required=false where weapon_profile_id=$1 returning id", [profile.id]);
  const burst = await insert("weapon_firing_modes", { weapon_profile_id: profile.id, name: "Burst", normalized_name: "burst", sort_order: 1, rounds_per_cadence: 3, ...timing });
  const rounds = async (mode: number, waits = false) => {
    const id = await character("Gunner", "ann", { DEX: 40 }), rival = await character("Rival", "god", { CON: 60 }, true);
    await insert("campaign_character_item", { character_id: id, item_id: profile.shells, quantity: 9, unit_cost_credits: 1 });
    await insert("campaign_character_weapon_override", { campaign_id: campaign, character_id: id, item_id: gun, weapon_profile_id: profile.id, attribute_key: "DEX", reason: "Plain aim", updated_by_user_id: "god" });
    const copy = await insert("campaign_character_item_instance", { character_id: id, item_id: gun, current_charges: 0, unit_cost_credits: 1 });
    const prepare = (operation: "initialize" | "load", more = {}) => db.transaction(tx => prepareCharacterFirearm(tx, "ann", { characterId: id, instanceId: copy, operation, requestKey: `${operation} ${copy}`, ...more }));
    await prepare("initialize", { firingModeId: mode }); await prepare("load", { rounds: 6, expectedVersion: 1 });
    await rows("update campaign_character_item_instance set equipment_state='wielded' where id=$1", [copy]);
    await open(id, rival); await start({ character: id, side: "ally" }, { character: rival, side: "enemy" });
    await order({ op: "balance", actor: id, value: 60, reason: "First" });
    if (waits) await order({ op: "choose", actor: id, pick: { source: "hold" } }, { id, user: "ann" });
    const source = (await seen((tx, c, b) => list(tx, c, b, id))).options.find(({ name }) => name.startsWith("Blunderbuss"))!;
    const use: Use = { key: source.key, target: rival, distance: 10, firingMode: mode };
    await order({ op: "range", actor: id, selection: use }, { id, user: "ann" });
    await order({ op: "distance", request: (await battle()).distances!.at(-1)!.id, accept: true, reason: "Yes" });
    const look = async (called?: number) => seen((tx, c, b) => inspectSource(tx, c, b, id, { ...use, called }));
    const plain = await look(), arm = ("aimable" in plain ? plain.aimable! : []).find(({ name }) => name === "Left Arm")!, aimed = await look(arm.location);
    assert.equal(aimed.review.targetNumber! - plain.review.targetNumber!, 5); assert.equal(aimed.review.called, "Left Arm");
    await order({ op: "choose", actor: id, pick: { source: "authored", use: { ...use, called: arm.location, review: aimed.review.review } } }, { id, user: "ann" });
    await land(id, rival);
    return { hurt: await hurt(rival), more: extra(aimed.review.targetNumber!) };
  };
  const dexterity = getAttributeModifier(40), one = await rounds(single.id), three = await rounds(burst, true);
  assert.ok(dexterity > 0 && one.more > 2);
  assert.deepEqual(one.hurt, [["Left Arm", 2 + dexterity + one.more]]);
  // Three bullets that hit, the Dexterity modifier once, and the successes left over.
  assert.deepEqual(three.hurt, [["Left Arm", 3 * 2 + dexterity + (three.more + 1 - 3)]]);
});

/** What the G.O.D. and then each player reads about who fell. */
const read = async () => (await table.views()).map(view => view?.kind === "battle" ? view.falls.map(({ name, title }) => `${name} · ${title}`) : []);

test("M6: an NPC who gives up stays where they are, stops acting, and their award can be given", async () => {
  const id = await character("Captor", "ann"), guard = await character("Guard", "god", {}, true);
  await open(id, guard); await start({ character: id, side: "ally" }, { character: guard, side: "enemy" }, { creature: horse, side: "enemy" });
  const beast = who(await battle(), "Horse").id;
  await order({ op: "balance", actor: guard, value: 60, reason: "First" });
  // Creatures don't yield, and a player's Character is the player's own.
  for (const actor of [beast, id]) await assert.rejects(order({ op: "yield", actor, reason: "Enough" }), /Only an NPC/);
  await assert.rejects(order({ op: "yield", actor: guard, reason: "Enough" }, { id, user: "ann" }));
  await order({ op: "yield", actor: guard, reason: "Drops the spear" });
  // Whoever is in the fight can't be archived from under it.
  const { archiveLifecycleEntityForActor } = await import("@/features/lifecycle/lifecycle-service");
  await assert.rejects(archiveLifecycleEntityForActor({ entityKind: "race-npc", entityId: guard }, { userId: "god", roles: ["god", "player"] }, "Tidying up"), /Guard is in a fight/);
  const view = async () => (await table.views()).map(v => v?.kind === "battle" ? v.participants.find(p => p.id === guard)?.state : undefined);
  assert.deepEqual(await view(), ["Gave up", "Gave up"]);
  assert.deepEqual((await battle()).actors.find(a => a.id === guard)!.absent, undefined);
  await assert.rejects(order({ op: "choose", actor: guard, pick: { source: "hold" } }));
  // They may take up arms again, and then there is nothing to award.
  const { npcRewardEvidence } = await import("@/features/tabletop-operations/combat-xp");
  const award = async () => !!npcRewardEvidence((await rows<{ local: unknown }>("select local_state_json local from campaign_session_encounter_participant where character_id=$1", [guard]))[0].local);
  assert.equal(await award(), true);
  await order({ op: "return", actor: guard, reason: "Picks it up again" });
  assert.equal(await award(), false); assert.ok(!(await view()).includes("Gave up"));
  await order({ op: "choose", actor: guard, pick: { source: "hold" } });
  await order({ op: "yield", actor: guard, reason: "Drops it for good" });
  await order({ op: "finish", reason: "Over" });
  await order({ op: "grant", reason: "A fair fight", reward: { kind: "npc", defeatedParticipantId: guard, recipientCharacterIds: [id], amountPerCharacter: 4, famePerCharacter: 1 } });
  await order({ op: "reconcile", reason: "Over" });
});

test("M7: the G.O.D. reads about everyone who falls, and a player only about their own Character", async () => {
  const id = await character("Anna", "ann"), other = await character("Bo", "bob");
  await open(id, other); await start(id, other, { creature: horse, side: "enemy" });
  const beast = who(await battle(), "Horse").id;
  assert.deepEqual(await read(), [[], [], []]);
  const { anatomy } = await health(id), arm = anatomy.hitLocations.find(({ name }) => name === "Left Arm")!, pool = anatomy.pools.find(({ key }) => key === arm.poolKey)!;
  await order({ op: "poison", actor: id, name: "Acid", amount: pool.maximumHp!, every: "combat-rounds", times: 1, first: "immediate", location: arm.result, checked: true, reason: "A splash" });
  await order({ op: "condition", actor: other, status: "incapacitated", treatment: "zero", reason: "Knocked out cold" });
  await order({ op: "condition", actor: beast, status: "dead", reason: "An arrow" });
  const [god, ann, bob] = await read();
  assert.deepEqual(god.sort(), ["Anna · Left Arm incapacitated", "Bo · Incapacitated", "Horse 1 · Death"]);
  assert.deepEqual([ann, bob], [["Anna · Left Arm incapacitated"], ["Bo · Incapacitated"]]);
});

test("M6: what was already on its way to someone who gives up still lands", async () => {
  const id = await character("Witness", "ann"), guard = await character("Sentry", "god", {}, true);
  await open(id, guard); await start({ character: id, side: "ally" }, { character: guard, side: "enemy" }, { creature: horse, side: "ally" });
  const beast = who(await battle(), "Horse").id;
  await order({ op: "balance", actor: beast, value: 60, reason: "First" });
  await attack(beast, guard);
  await order({ op: "yield", actor: guard, reason: "Too late" });
  await land(beast, guard);
  assert.equal((await hurt(guard)).length, 1);
  assert.ok((await battle()).actors.find(a => a.id === guard)!.yielded);
});

test("M6: someone who gave up can still be reached, and fights on after they left and came back", async () => {
  const id = await character("Avenger", "ann"), guard = await character("Turncoat", "god", {}, true);
  await open(id, guard); await start({ character: id, side: "ally" }, { character: guard, side: "enemy" }, { creature: horse, side: "ally" });
  const beast = who(await battle(), "Horse").id, { npcRewardEvidence } = await import("@/features/tabletop-operations/combat-xp"), { combatParticipationState } = await import("@/features/tabletop-operations/combat-participation-service");
  const stored = async () => (await rows<{ local: unknown }>("select local_state_json local from campaign_session_encounter_participant where character_id=$1", [guard]))[0].local;
  const strike = async () => { await order({ op: "balance", actor: beast, value: 60, reason: "First" }); await attack(beast, guard); await land(beast, guard); };
  await order({ op: "yield", actor: guard, reason: "Drops the spear" });
  await strike();
  const first = (await health(guard)).state.totalDamage;
  assert.ok(first > 0);
  // They go, and the record that they gave up goes with them. Coming back ends it.
  await order({ op: "leave", actor: guard, reason: "Led away" });
  assert.ok(npcRewardEvidence(await stored()));
  await order({ op: "return", actor: guard, reason: "Breaks free" });
  assert.deepEqual([combatParticipationState(await stored()).departed, !!npcRewardEvidence(await stored())], [false, false]);
  await strike();
  assert.ok((await health(guard)).state.totalDamage > first);
});

test("M2: changing from walking to flying costs 5 Initiative, and the new Initiative begins next Round", async () => {
  const id = await character("Winged", "ann"), friend = await character("Walker", "bob");
  await rows("insert into race_movement_modes (race_id, movement_mode, base_value, sort_order) values ($1, 'Fly', 6, 9)", [human]);
  const { resolveInitiativeCapacityOptionsInTransaction } = await import("@/features/tabletop-operations/initiative-capacity-service");
  const { movementModes } = await db.transaction(tx => resolveInitiativeCapacityOptionsInTransaction(tx, id, campaign));
  const [land, fly] = ["Land", "Fly"].map(name => movementModes.find(({ movementMode }) => movementMode === name)!);
  assert.ok(land && fly.normalTotalInitiative > land.normalTotalInitiative && fly.baseMovement > land.baseMovement);
  await open(id, friend); await start(id, friend);
  await order({ op: "balance", actor: id, value: 60, reason: "First" });
  const me = async () => { const view = (await table.views())[1]; return view?.kind === "battle" ? view.participants.find(p => p.id === id)! : undefined; };
  assert.deepEqual((await me())!.detail!.modes.map(({ movementMode }) => movementMode), ["Fly"]);
  for (const mode of ["Land", "Swim", undefined]) await assert.rejects(order({ op: "choose", actor: id, pick: { source: "mode", mode } }, { id, user: "ann" }));
  await order({ op: "choose", actor: id, pick: { source: "mode", mode: "Fly" } }, { id, user: "ann" });
  await until(async b => b.engine.pendingActions.some(a => a.actorCharacterId === id && a.status === "completed"), friend, "bob");
  const changed = initiative(await battle(), id);
  assert.deepEqual([changed.currentInitiative, changed.movementMode, changed.normalTotalInitiative], [55, "Fly", land.normalTotalInitiative]);
  const seen = (await me())!.detail!;
  assert.deepEqual([seen.movement, seen.speed, seen.newPool, seen.allocation], ["Fly", fly.baseMovement, true, land.normalTotalInitiative]);
  // Everyone passes, and the next Round brings the Initiative for flying.
  await order({ op: "choose", actor: id, pick: { source: "pass" } }, { id, user: "ann" });
  await until(async () => { const view = (await table.views())[0]; return view?.kind === "battle" && view.next === "Round"; }, friend, "bob");
  await order({ op: "round" });
  const then = initiative(await battle(), id);
  assert.deepEqual([then.currentInitiative, then.normalTotalInitiative], [55 + fly.normalTotalInitiative, fly.normalTotalInitiative]);
});
/** Lets time pass. Someone who isn't what this is about passes whenever they are asked. */
async function until(done: (b: Battle) => Promise<boolean>, other: number, user?: string) {
  const { ordinary } = await import("@/features/tabletop-battle/state");
  for (let i = 0; i < 60; i++) {
    const b = await battle();
    if (await done(b)) return;
    if (ordinary(b).includes(other)) await order({ op: "choose", actor: other, pick: { source: "pass" } }, user ? { id: other, user } : undefined); else await order({ op: "step" });
  }
  assert.fail("It never happens.");
}

/** A Horse next to someone kicks at them, and it's their turn to answer. They stand at 10, 10, and the Horse at 9, 10. */
const kicked = (id: number, ...others: Parameters<typeof start>) => kicks(id, false, others);
async function kicks(id: number, typed: boolean, others: Parameters<typeof start> = []) {
  await rows("update creature_attacks set damage='3', special_effect='' where creature_id=$1", [horse]);
  await start({ character: id, side: "ally" }, { creature: horse, side: "enemy", at: { x: 9, y: 10 } }, ...others);
  const beast = who(await battle(), "Horse").id;
  await order({ op: "balance", actor: beast, value: initiative(await battle(), id).currentInitiative + 1, reason: "First" });
  const { ordinary } = await import("@/features/tabletop-battle/state");
  if (!ordinary(await battle()).includes(beast)) await order({ op: "step" });
  // The kick hits with nothing to spare, so the Dodge alone decides.
  const { dice } = await import("../fixtures/table.mjs"), strike = await table.strike(beast, id);
  const enough = Math.ceil((await review(beast, id)).review.targetNumber!);
  if (!typed) dice.push(enough);
  assert.ok(strike.op === "choose");
  await order({ ...strike, pick: { ...strike.pick, dice: typed ? enough : undefined } });
  return { beast, enough, answering: await asked(id) };
}
/** The answer someone is asked for next. Everyone else passes. */
async function asked(id: number) {
  const { ordinary } = await import("@/features/tabletop-battle/state"), { windows } = await import("@/features/tabletop-battle/response");
  for (let i = 0; i < 20; i++) {
    await aside();
    const window = (await seen((tx, c, b) => windows(tx, b, c))).find(({ responder }) => responder === id), idle = ordinary(await battle())[0];
    if (window) return window.id;
    await order(idle ? { op: "choose", actor: idle, pick: { source: "hold" } } : { op: "step" });
  }
  assert.fail("Nobody asks them.");
}
/** Nobody but the one under attack has anything to say about it. */
async function aside() {
  const { windows } = await import("@/features/tabletop-battle/response");
  for (let window; window = (await seen((tx, c, b) => windows(tx, b, c))).find(({ responder, target }) => responder !== target);) await order({ op: "awareness", opportunity: window.id, allow: false, reason: "Not theirs" });
}
const place = async (id: number) => (({ x, y }) => [x, y])((await battle()).actors.find(a => a.id === id)!.at!);

test("M2: whoever dodges may move one Initiative's distance, and a failed Dodge is still hit", async () => {
  const { dice } = await import("../fixtures/table.mjs"), { prepareResponses, windows } = await import("@/features/tabletop-battle/response");
  const dodge = async (name: string, rolled: number) => {
    const id = await character(name, "ann");
    await open(id); await table.map({ [id]: { x: 10, y: 10 } });
    const { beast, answering } = await kicked(id), ann = { id, user: "ann" };
    const { reach } = await seen(async (tx, c, b) => prepareResponses(tx, c, b, (await windows(tx, b, c))[0]));
    assert.equal(reach!.feet, 3);
    const answer = (choice: string, ...path: { x: number; y: number }[]) => order({ op: "respond", actor: id, opportunity: answering, choice, path }, ann);
    await assert.rejects(answer("dodge", { x: 11, y: 10 }, { x: 12, y: 10 }), /up to 3 ft/);
    await assert.rejects(answer("dodge", { x: 11, y: 11 }), /up to 3 ft/);
    await assert.rejects(answer("dodge", { x: 9, y: 10 }), /unavailable/);
    await assert.rejects(answer("decline", { x: 11, y: 10 }), /Only a Dodge/);
    const before = initiative(await battle(), id).currentInitiative;
    dice.push(rolled);
    await answer("dodge", { x: 11, y: 10 });
    assert.deepEqual([await place(id), initiative(await battle(), id).currentInitiative], [[11, 10], before - 1]);
    assert.ok((await table.log()).includes(name + " moved 3 ft while dodging."));
    await until(async b => b.engine.pendingActions.some(a => a.actorCharacterId === beast && a.status === "completed"), id, "ann");
    await land(beast, id); dice.length = 0;
    return (await hurt(id)).length;
  };
  assert.equal(await dodge("Quick", 99), 0);
  assert.equal(await dodge("Slow", 2), 1);
});

test("M2: someone who can't move with what they carry is told so, and can still dodge where they stand", async () => {
  const { dice } = await import("../fixtures/table.mjs"), { prepareResponses, windows } = await import("@/features/tabletop-battle/response");
  const id = await character("Laden", "ann"); await open(id); await table.map({ [id]: { x: 10, y: 10 } });
  const { answering } = await kicked(id), ann = { id, user: "ann" };
  await order({ op: "load", actor: id, movement: 0, reason: "A whole raft" });
  const { reach } = await seen(async (tx, c, b) => prepareResponses(tx, c, b, (await windows(tx, b, c))[0]));
  assert.equal(reach!.stays, "Laden can't move with what they carry.");
  await assert.rejects(order({ op: "respond", actor: id, opportunity: answering, choice: "dodge", path: [{ x: 11, y: 10 }] }, ann), /can't move with what they carry/);
  dice.push(99); await order({ op: "respond", actor: id, opportunity: answering, choice: "dodge" }, ann); dice.length = 0;
  assert.deepEqual(await place(id), [10, 10]);
});

test("M2: a blow that stopped halfway follows whoever dodged it, and misses whoever simply walked off", async () => {
  const strike = async (name: string, moves: "dodging" | "walking") => {
    const id = await character(name, "ann"), ann = { id, user: "ann" };
    await open(id); await table.map({ [id]: { x: 10, y: 10 } });
    const { dice } = await import("../fixtures/table.mjs"), { beast, answering } = await kicked(id);
    dice.push(2);
    await order({ op: "respond", actor: id, opportunity: answering, choice: moves === "dodging" ? "dodge" : "decline", path: moves === "dodging" ? [{ x: 11, y: 10 }] : undefined }, ann);
    await order({ op: "freeze", actor: beast, aware: true, reason: "Venom" });
    if (moves === "walking") {
      await order({ op: "choose", actor: id, pick: { source: "move", path: [{ x: 11, y: 10 }] } }, ann);
      await order({ op: "step" });
    }
    assert.deepEqual(await place(id), [11, 10]);
    await order({ op: "recover", actor: beast, mayStop: false, reason: "Free again" });
    for (let i = 0; i < 20 && !(await battle()).work.some(w => w.actor === beast && (w.settled || w.contact !== undefined)); i++) {
      const { ordinary } = await import("@/features/tabletop-battle/state"), idle = ordinary(await battle())[0];
      await order(idle ? { op: "choose", actor: idle, pick: { source: "hold" } } : { op: "step" }, idle === id ? ann : undefined);
    }
    const contact = (await battle()).work.find(w => w.actor === beast)!.contact; dice.length = 0;
    return contact === id;
  };
  assert.equal(await strike("Ducker", "dodging"), true);
  assert.equal(await strike("Stroller", "walking"), false);
});

test("M2: two who dodge at the same moment roll for the square they both want", async () => {
  const id = await character("Left", "ann"), other = await character("Right", "bob"), { dice } = await import("../fixtures/table.mjs");
  const both = async (...rolls: number[]) => {
    const leaves = !rolls.length; await open(id, other); await table.map({ [id]: { x: 10, y: 10 }, [other]: { x: 12, y: 10 } });
    await start({ character: id, side: "ally" }, { character: other, side: "ally" }, { creature: horse, side: "enemy", at: { x: 9, y: 10 } }, { creature: horse, side: "enemy", at: { x: 13, y: 10 } });
    const beasts = (await battle()).actors.filter(({ id }) => id < 0).map(({ id }) => id), { ordinary } = await import("@/features/tabletop-battle/state");
    for (const one of [id, other]) await order({ op: "balance", actor: one, value: 20, reason: "Same moment" });
    for (const beast of beasts) await order({ op: "balance", actor: beast, value: 21, reason: "First" });
    if (!ordinary(await battle()).includes(beasts[0])) await order({ op: "step" });
    await order(await table.strike(beasts[0], id)); await order(await table.strike(beasts[1], other));
    const answering = [await asked(id), await asked(other)], answer = (actor: number, opportunity: number, user: string) =>
      order({ op: "respond", actor, opportunity, choice: "dodge", path: [{ x: 11, y: 10 }] }, { id: actor, user });
    dice.length = 0; dice.push(2, 2, ...rolls);
    await answer(id, answering[0], "ann");
    // Nobody sees where the first one goes until the other has answered too.
    assert.deepEqual(await place(id), [10, 10]);
    if (leaves) await order({ op: "leave", actor: id, reason: "Called away" });
    await answer(other, answering[1], "bob");
    dice.length = 0;
    return [await place(id), await place(other)];
  };
  assert.deepEqual(await both(80, 30), [[11, 10], [12, 10]]);
  assert.deepEqual(await both(50, 50), [[10, 10], [12, 10]]);
  // Someone who leaves the fight before the other has answered doesn't move any more, and takes no square.
  assert.deepEqual(await both(), [[10, 10], [11, 10]]);
});

test("M3: whoever holds steps in with their own attack, and it lands before the slower one's", async () => {
  await rows("update creature_attacks set damage='3', special_effect='' where creature_id=$1", [horse]);
  const id = await character("Bystander", "ann");
  await open(id); await start({ character: id, side: "neutral" }, { creature: horse, side: "ally" }, { creature: horse, side: "enemy" });
  const [quick, slow] = (await battle()).actors.filter(({ id }) => id < 0).map(({ id }) => id);
  for (const [actor, value] of [[id, 2], [quick, 15], [slow, 12]]) await order({ op: "balance", actor, value, reason: "Placed" });
  await order({ op: "step" });
  await order({ op: "choose", actor: quick, pick: { source: "hold" } });
  const [view] = await table.views(), { acts, options } = view?.kind === "battle" ? view.participants.find(p => p.id === quick)! : {};
  assert.deepEqual([acts, options?.map(({ source }) => source)], [true, ["pass", "Grapple"]]);
  await order({ op: "step" });
  await order(await table.strike(slow, id)); await aside();
  await order(await table.strike(quick, slow)); await aside();
  const spans = (await battle()).engine.pendingActions, [first, second] = [quick, slow].map(actor => spans.find(a => a.actorCharacterId === actor)!);
  assert.deepEqual([first.startInitiative, first.startTimelineInitiative, second.startInitiative], [15, 12, 12]);
  assert.ok(first.expectedCompletionInitiative > second.expectedCompletionInitiative);
  await order({ op: "step" });
  const done = (await battle()).engine.pendingActions.filter(a => a.status === "completed").map(a => a.actorCharacterId);
  assert.deepEqual([done, initiative(await battle(), quick).currentInitiative], [[quick], 15 - first.originalInitiativeCost]);
  // Time never runs backward for it.
  assert.ok((await battle()).engine.runtime.timelineInitiative <= 12);
});

test("M3: a player who holds goes before those whose turn it is, and the helper doesn't run on without them", async () => {
  const id = await character("Waiting", "ann"), other = await character("Busy", "bob"), ann = { id, user: "ann" }, bob = { id: other, user: "bob" };
  await open(id, other); await table.map({ [id]: { x: 10, y: 10 }, [other]: { x: 12, y: 10 } }); await start(id, other);
  for (const [actor, value] of [[id, 15], [other, 12]]) await order({ op: "balance", actor, value, reason: "Placed" });
  const { proposal } = await import("@/features/tabletop-battle/automation"), { blank } = await import("@/features/tabletop-battle/policy");
  const helper = () => seen((tx, c, b) => { b.control = { ...blank(), settings: { preset: "automatic", overrides: {} } }; return proposal(tx, c, b, 1); });
  await order({ op: "step" });
  const move = { op: "choose" as const, actor: id, pick: { source: "move" as const, path: [{ x: 11, y: 10 }] } };
  await order({ op: "choose", actor: id, pick: { source: "hold" } }, ann);
  const next = await helper();
  assert.deepEqual([next.kind, next.kind === "ready" && next.level, next.kind === "ready" && /Waiting is holding/.test(next.summary)], ["ready", "assisted", true]);
  await order({ op: "step" });
  // It's Busy's turn at 12. Whoever held their 15 still goes first.
  await order(move, ann);
  await assert.rejects(order({ op: "choose", actor: other, pick: { source: "pass" } }, bob));
  await order({ op: "step" });
  assert.deepEqual([await place(id), initiative(await battle(), id).currentInitiative, (await battle()).engine.runtime.timelineInitiative], [[11, 10], 14, 12]);
  // Both may choose now. Nobody steps in between choices that are already sealed.
  await order({ op: "choose", actor: id, pick: { source: "hold" } }, ann);
  await assert.rejects(order({ ...move, pick: { source: "move", path: [{ x: 10, y: 10 }] } }, ann));
  await order({ op: "choose", actor: other, pick: { source: "hold" } }, bob);
  await order({ ...move, pick: { source: "move", path: [{ x: 10, y: 10 }] } }, ann); await order({ op: "step" });
  assert.deepEqual(await place(id), [10, 10]);
  // Someone who passed is out for the Round.
  await order({ op: "choose", actor: other, pick: { source: "pass" } }, bob);
  await assert.rejects(order({ op: "choose", actor: other, pick: { source: "move", path: [{ x: 13, y: 10 }] } }, bob));
});

test("M3: someone whose Initiative was raised past the moment still defends themselves against whoever steps in", async () => {
  await rows("update creature_attacks set damage='3', special_effect='' where creature_id=$1", [horse]);
  const id = await character("Hastened", "ann", { CON: 60 }); await open(id); await start({ character: id, side: "enemy" }, { creature: horse, side: "ally" });
  const beast = who(await battle(), "Horse").id, set = (actor: number, value: number) => order({ op: "balance", actor, value, reason: "Placed" });
  await set(id, 12); await set(beast, 15); await order({ op: "step" }); await order({ op: "choose", actor: beast, pick: { source: "hold" } }); await order({ op: "step" });
  await set(id, 59); await set(beast, 60); assert.equal((await battle()).engine.runtime.timelineInitiative, 12);
  await order(await table.strike(beast, id));
  assert.ok((await table.lands(beast, { [id]: "Dodge" }))[id].includes("Dodge"));
});

test("M3: someone who reaches the moment an attack began at may answer it, or not, before they choose their own action", async () => {
  const { ordinary } = await import("@/features/tabletop-battle/state"), { windows } = await import("@/features/tabletop-battle/response");
  const pending = () => seen((tx, c, b) => windows(tx, b, c)), set = (actor: number, value: number) => order({ op: "balance", actor, value, reason: "Placed" });
  for (const answers of [false, true]) {
    const id = await character("Target", "ann", { CON: 60 }), friend = await character("Friend", "bob", { CON: 60 }); await open(id, friend); await start({ character: id, side: "enemy" }, { character: friend, side: "enemy" }, { creature: horse, side: "ally" });
    const beast = who(await battle(), "Horse").id;
    await set(beast, 12); await set(id, 11); await set(friend, 11); await order({ op: "step" });
    await order(await table.strike(beast, id)); assert.deepEqual(await pending(), []); await set(friend, 12);
    const [window] = await pending(); assert.deepEqual([window.responder, window.requiresReview, ordinary(await battle())], [friend, true, [friend]]);
    await order({ op: "awareness", opportunity: window.id, allow: answers, reason: "Close enough or not" });
    if (answers) await order({ op: "respond", actor: friend, opportunity: window.id, choice: "decline" }, { id: friend, user: "bob" });
    assert.deepEqual([await pending(), ordinary(await battle())], [[], [friend]]);
  }
});

test("M3: the G.O.D. says once that nobody else steps in, and whoever is aimed at or was let in still answers", async () => {
  const { windows } = await import("@/features/tabletop-battle/response"), pending = async () => (await seen((tx, c, b) => windows(tx, b, c))).map(w => [w.responder, w.requiresReview]).sort(([a], [b]) => Number(a) - Number(b));
  const set = (actor: number, value: number) => order({ op: "balance", actor, value, reason: "Placed" });
  for (const unseen of [false, true]) {
    const id = await character("Target", "ann", { CON: 60 }), friend = await character("Friend", "bob", { CON: 60 }), guard = await character("Guard", "god", { CON: 60 }, true); await open(id, friend, guard);
    await start({ character: id, side: "enemy" }, { character: friend, side: "enemy" }, { character: guard, side: "enemy" }, { creature: horse, side: "ally" });
    const beast = who(await battle(), "Horse").id;
    await set(beast, 12); for (const other of [id, friend, guard]) await set(other, 11); await order({ op: "step" });
    await order(await table.strike(beast, id)); if (unseen) await order({ op: "reveal", actor: beast, visible: false });
    await assert.rejects(order({ op: "nobodyElse" }), /Nobody else is waiting/);
    await order({ op: "step" });
    assert.deepEqual(await pending(), [[id, unseen], [friend, true], [guard, true]]);
    const views = await table.views(), shown = views.map(view => view?.kind === "battle" ? view.responses.map(r => [r.actor, r.bystander]).sort(([a], [b]) => Number(a) - Number(b)) : []);
    assert.deepEqual(shown, [[[id, false], [friend, true], [guard, true]], unseen ? [] : [[id, false]], []]);
    await assert.rejects(order({ op: "nobodyElse" }, { id: friend, user: "bob" }));
    if (!unseen) await order({ op: "awareness", opportunity: (await seen((tx, c, b) => windows(tx, b, c))).find(w => w.responder === friend)!.id, allow: true, reason: "Right beside them" });
    await order({ op: "nobodyElse" });
    assert.deepEqual(await pending(), unseen ? [[id, true]] : [[id, false], [friend, false]]);
    // Only the G.O.D. reads who could have stepped in.
    const told = new RegExp(unseen ? "Nobody else steps in: Friend, Guard\\." : "Nobody else steps in: Guard\\.");
    assert.deepEqual((await table.views()).map(view => told.test(JSON.stringify(view?.kind === "battle" && view.events))), [true, false, false]);
  }
});

test("M3: two attacks land at once, and whoever pays to answer the first one isn't waited for with the second", async () => {
  await rows("update creature_attacks set damage='3', special_effect='' where creature_id=$1", [horse]);
  const { windows } = await import("@/features/tabletop-battle/response"), all = () => seen((tx, c, b) => windows(tx, b, c)), set = (actor: number, value: number) => order({ op: "balance", actor, value, reason: "Placed" });
  for (const choice of ["decline", "dodge"]) {
    const id = await character("Target", "ann", { CON: 60 }), pending = async () => (await all()).filter(w => w.responder === id); await open(id); await start({ character: id, side: "enemy" }, { creature: horse, side: "ally" }, { creature: horse, side: "ally" });
    const beasts = (await battle()).actors.filter(({ id }) => id < 0).map(({ id }) => id);
    await set(id, 2); for (const beast of beasts) await set(beast, 20); await order({ op: "step" });
    for (const beast of beasts) await order(await table.strike(beast, id));
    // Their turn comes at the moment both of them land.
    const moment = Math.min(...(await battle()).engine.pendingActions.map(a => a.expectedCompletionInitiative)); assert.ok(moment < 20); await set(id, moment);
    while ((await battle()).engine.runtime.timelineInitiative > moment) await order({ op: "step" });
    const both = await pending(); assert.deepEqual(both.map(w => [w.responder, w.requiresReview]), [[id, false], [id, false]]);
    await order({ op: "respond", actor: id, opportunity: both[0].id, choice }, { id, user: "ann" });
    // Not answering costs nothing, and leaves them the other one. A Dodge took the Initiative of this moment.
    assert.deepEqual((await pending()).map(w => w.id), choice === "decline" ? [both[1].id] : []);
    if (choice === "decline") await order({ op: "respond", actor: id, opportunity: both[1].id, choice }, { id, user: "ann" });
    for (const other of await all()) await order({ op: "awareness", opportunity: other.id, allow: false, reason: "Too far away" });
    await order({ op: "resolve" });
  }
});

test("M3: what the G.O.D. has to settle is settled while others at the same moment still have to choose", async () => {
  await rows("update creature_attacks set damage='3', special_effect='' where creature_id=$1", [horse]);
  const { ordinary, unresolved } = await import("@/features/tabletop-battle/state"), { windows } = await import("@/features/tabletop-battle/response"), set = (actor: number, value: number) => order({ op: "balance", actor, value, reason: "Placed" });
  for (const first of ["Grapple", "strike"]) {
    const id = await character("Target", "ann", { CON: 60 }), friend = await character("Friend", "bob", { CON: 60 }); await open(id, friend); await start({ character: id, side: "enemy" }, { character: friend, side: "enemy" }, { creature: horse, side: "ally" }, { creature: horse, side: "ally" });
    const [early, late] = (await battle()).actors.filter(({ id }) => id < 0).map(({ id }) => id), choose = (actor: number, pick: { source: string; target?: number }) => order({ op: "choose", actor, pick });
    const player = (actor: number) => ({ id: actor, user: actor === id ? "ann" : "bob" }), answered = async () => {
      const window = (await seen((tx, c, b) => windows(tx, b, c)))[0]; if (!window) return false;
      await order(window.requiresReview ? { op: "awareness", opportunity: window.id, allow: false, reason: "Too far away" } : { op: "respond", actor: window.responder, opportunity: window.id, choice: window.responder === id ? "dodge" : "decline" }, window.requiresReview ? undefined : player(window.responder)); return true;
    };
    for (const [actor, value] of [[id, 2], [friend, 2], [early, 20], [late, 19]]) await set(actor, value); await order({ op: "step" });
    if (first === "Grapple") await choose(early, { source: first, target: friend }); else await order(await table.strike(early, friend));
    const moment = (await battle()).engine.pendingActions[0].expectedCompletionInitiative; await set(late, moment + 1); while ((await battle()).engine.runtime.timelineInitiative > moment + 1) if (!await answered()) await order({ op: "step" });
    while (await answered()); await order(await table.strike(late, id)); for (const actor of [id, friend]) await set(actor, moment);
    // The first one is done at the moment both of them have their turn, while the second one is on its way.
    for (let i = 0; i < 40; i++) {
      const b = await battle(), idle = ordinary(b)[0]; if (!b.work.some(w => w.actor < 0 && !w.settled)) break;
      if (await answered()) continue;
      if (b.rulings?.length) await order({ op: "grip", work: b.rulings[0].work, success: true, reason: "Caught" });
      else if (unresolved(b).length) { const [work] = unresolved(b); await order(work.plan ? { op: "ruleEffect", work: work.id, decision: "approve", reason: "It lands" } : { op: "resolve" }); }
      else if (idle) await order({ op: "choose", actor: idle, pick: { source: "hold" } }, idle > 0 ? player(idle) : undefined); else await order({ op: "step" });
    }
    assert.deepEqual((await battle()).work.filter(w => w.actor < 0 && !w.settled).map(w => w.label), []);
  }
});

/** Whose fatal wound isn't to the head. */
const elsewhere = new Map<number, RegExp>();
/** Someone dies right now. A Character has a wound to the head, and a Creature wounds all over. */
const kill = async (actor: number) => order({ op: "poison", actor, name: "Venom", amount: actor < 0 ? 200 : 60, every: "combat-rounds", times: 1, first: "immediate", checked: true, reason: "A bad bite",
  location: actor < 0 ? undefined : (await health(actor)).anatomy.hitLocations.find(({ name }) => (elsewhere.get(actor) ?? /^Head$/).test(name))!.result });
/** What a Spell left for the G.O.D. to decide. */
const waiting = async () => (await seen((tx, c, b) => decisions(tx, b))).flatMap(({ work, effects }) => effects.filter(e => e.revival && e.waiting).map(({ id, revival }) => ({ work, effect: id, revival })))[0];

const left = async (id: number) => { const { state, anatomy } = await health(id); return anatomy.totalMaximumHp! - state.totalDamage; };
const unable = async (...ids: number[]) => (await battle()).actors.filter(({ id }) => ids.includes(id)).map(a => a.unable ?? "able");
/** A healer of ann's has just finished one of the two Spells that raise the dead, with everyone named dead on the ground. */
async function raise(spell: string, channeling: number, fallen: Parameters<typeof start>, ...others: number[]) {
  const healer = await caster("Healer", { sphere: "Life", spell, channeling }), people = fallen.flatMap(f => typeof f === "number" ? [f] : "character" in f ? [f.character!] : []);
  await open(healer, ...people, ...others); await start(healer, ...fallen, ...others);
  await order({ op: "balance", actor: healer, value: 90, reason: "First" });
  const dead = (await battle()).actors.filter(({ id }) => id !== healer && !others.includes(id)).map(({ id }) => id);
  for (const id of dead) await kill(id);
  const shown = await cast(healer, spell, dead[0]);
  await land(healer, dead[0]);
  return { healer, dead, shown, spell: await waiting() };
}
/** Everyone lets this Round go by. A Spell that acts again as the next one begins is left to the test. */
async function nextRound() {
  const { ordinary } = await import("@/features/tabletop-battle/state"), { roundNumber } = (await battle()).engine.runtime;
  for (let i = 0; i < 60; i++) {
    const b = await battle(), idle = ordinary(b)[0], a = b.actors.find(({ id }) => id === idle);
    if (b.engine.runtime.roundNumber > roundNumber) return;
    if (a) await order({ op: "choose", actor: a.id, pick: { source: "pass" } }, a.player ? { id: a.id, user: a.player } : undefined);
    else await order({ op: "round" }).catch(() => order({ op: "step" }));
  }
  assert.fail("The Round never ends.");
}

test("M5: a Grand Master's Vital Wellspring brings one person back for good, with 1 Health", async () => {
  // A High Master isn't far enough.
  assert.equal((await raise("Vital Wellspring", 40, [await character("Lost", "god", {}, true)])).spell, undefined);
  const { dead: [friend, other], spell, shown, healer } = await raise("Vital Wellspring", 80, [await character("Friend", "god", {}, true), await character("Other", "god", {}, true)]);
  assert.ok(shown.effects.includes("Back to life (by the G.O.D.)"), JSON.stringify(shown.effects));
  assert.deepEqual(spell.revival, { health: 1, limit: 1, borrowed: false });
  const revive = (people: number[], more = {}) => order({ op: "revive", work: spell.work, effect: spell.effect, people, reason: "The Spell worked", ...more });
  await assert.rejects(revive([friend, other]), /brings back one person/); await assert.rejects(revive([healer]), /someone who has died/); await assert.rejects(revive([friend], { rounds: 3 }), /how many Rounds/);
  await assert.rejects(order({ op: "revive", work: spell.work, effect: spell.effect, people: [friend], reason: "Mine" }, { id: healer, user: "ann" }));
  assert.deepEqual(await unable(friend, other), ["dead", "dead"]);
  await revive([friend]);
  const head = (await health(friend)).anatomy.pools.find(({ name }) => name === "Head")!;
  assert.deepEqual([await unable(friend, other), await left(friend), await hurt(friend)], [["able", "dead"], 1, [["Head", head.maximumHp! - 1]]]);
  assert.ok((await log()).includes("Friend · back to life with 1 Health"), JSON.stringify(await log()));
  await assert.rejects(revive([other]));
});

test("M5: a Cycle of Rebirth lasts for its Rounds, nobody dies of their wounds meanwhile, and at its end those wounds decide", async () => {
  const npc = (name: string) => character(name, "god", {}, true), [worse, mended, struck] = [await npc("Worse"), await npc("Mended"), await npc("Struck")];
  const { dead: [, , , beast], spell } = await raise("Cycle of Rebirth", 40, [worse, mended, struck, { creature: horse, side: "ally" }]);
  assert.deepEqual(spell.revival, { health: 5, limit: null, borrowed: true });
  const all = [worse, mended, struck, beast], revive = (more = {}) => order({ op: "revive", work: spell.work, effect: spell.effect, people: all, reason: "They rise", ...more });
  await assert.rejects(revive(), /how many Rounds/);
  await revive({ rounds: 2 });
  await order({ op: "ruleEffect", work: spell.work, decision: "record", reason: "The rest by hand" });
  // They stand with 5 Health and the wound that killed them, less the 5 and the 3 that the Spell heals by itself.
  assert.deepEqual([await unable(...all), await left(worse), await hurt(worse)], [["able", "able", "able", "able"], 5, [["Head", 52]]]);
  // What would kill anyone else only knocks them out.
  await order({ op: "poison", actor: struck, name: "More", amount: 20, every: "combat-rounds", times: 1, first: "immediate", location: 1, checked: true, reason: "A second bite" });
  assert.deepEqual([await unable(struck), await left(struck)], [["incapacitated"], -15]);
  // One of them gets their head mended in time.
  await order({ op: "mend", actor: mended, amount: 60, way: "part", part: (await table.headOf(mended)).key, reason: "A healer saw to it" });
  await nextRound();
  assert.deepEqual(await unable(...all), ["able", "able", "incapacitated", "able"]);
  // It heals and drains each Round, for as many Rounds as the G.O.D. said it lasts. This one is written in words only.
  const due = (await battle()).work.find(w => w.again && !w.settled)!;
  assert.deepEqual([due.label, due.again?.rounds, due.again?.more], ["Cycle of Rebirth", 2, undefined]);
  await order({ op: "resolve", areas: [{ work: due.id, groups: landingAreas(await battle(), due).map(() => [worse]) }] });
  const [{ effects }] = await seen((tx, _, b) => decisions(tx, b));
  assert.deepEqual(effects.map(e => e.manual?.notes.at(-1)), [undefined, "Each Round: enemies in the area"]);
  await order({ op: "ruleEffect", work: due.id, decision: "record", reason: "The rest by hand" });
  await nextRound();
  assert.deepEqual(await unable(...all), ["dead", "able", "dead", "dead"], JSON.stringify((await log()).slice(-12)));
  const said = await log();
  assert.ok(said.includes("Mended · Cycle of Rebirth is over, and they live.") && said.includes("Worse · dead"), JSON.stringify(said.slice(-12)));
  await nextRound();
  assert.deepEqual(await unable(...all), ["dead", "able", "dead", "dead"]);
});

test("M5: the Health that a Cycle of Rebirth lends is gone when it ends, and what was healed meanwhile counts", async () => {
  const [healed, untended] = [await character("Healed", "god", {}, true), await character("Untended", "god", {}, true)]; for (const id of [healed, untended]) elsewhere.set(id, /chest|torso/i);
  const { spell } = await raise("Cycle of Rebirth", 40, [healed, untended]), owed = -await left(healed), past = -await left(untended); assert.ok(owed > 0 && past > 0, owed + " " + past);
  await order({ op: "revive", work: spell.work, effect: spell.effect, people: [healed, untended], rounds: 1, reason: "They rise" });
  await order({ op: "ruleEffect", work: spell.work, decision: "record", reason: "The rest by hand" });
  assert.deepEqual([await unable(healed, untended), await left(healed), await left(untended)], [["able", "able"], 5, 5]);
  await order({ op: "mend", actor: healed, amount: owed + 1, way: "full-body", reason: "A healer got there in time" });
  await nextRound();
  assert.deepEqual([await unable(healed, untended), await left(healed), await left(untended)], [["able", "dead"], 1, -past], JSON.stringify((await log()).slice(-12)));
});

test("M5: nobody leaves a fight on borrowed life, and ending the Spell decides", async () => {
  const [worse, mended] = [await character("Worse", "god", {}, true), await character("Mended", "god", {}, true)];
  const { spell } = await raise("Cycle of Rebirth", 40, [worse, mended]);
  await order({ op: "revive", work: spell.work, effect: spell.effect, people: [worse], rounds: 9, reason: "They rise" });
  await order({ op: "ruleEffect", work: spell.work, decision: "record", reason: "The rest by hand" });
  await order({ op: "finish", reason: "They fled" });
  await assert.rejects(order({ op: "reconcile", reason: "Home" }), /^Error: Worse: alive only while a Spell lasts/);
  const [on] = (await seen((tx, c, b) => readLasting(tx, b.encounter))).filter(({ actor }) => actor === worse);
  await order({ op: "unaffect", actor: worse, effect: on.key, reason: "The Spell is over" });
  assert.deepEqual(await unable(worse, mended), ["dead", "dead"]);
  await order({ op: "reconcile", reason: "Home" });
});

/** What someone reads about rolls that don't count yet. */
const again = async (player?: { id: number; user: string }) => db.transaction(async tx => secondRolls(tx, await authorize(tx, { ...table.at(), user: player?.user ?? "god", player: player?.id }, player ? "player" : "owner")));
const second = (action: { kind: "reroll"; roll: number; revision: number } | { kind: "keepRoll"; roll: number; revision: number; keep: "first" | "second" }, player?: { id: number; user: string }) =>
  executeCommand(player?.user ?? "god", { ...table.at(), player: player?.id, request: crypto.randomUUID(), action });
const gives = (id: number, amount: number) => rows("update campaign_character_profile set quintessence=$2 where character_id=$1", [id, amount]);
const quintessence = async (id: number) => (await rows<{ quintessence: number }>("select quintessence from campaign_character_profile where character_id=$1", [id]))[0].quintessence;
/** Someone with a Dagger in hand that does 3 damage, next to an NPC they attack. */
async function stabs(name: string, rolled: number, owner = "ann", typed?: number) {
  const { dice } = await import("../fixtures/table.mjs"), { readyOwnedWeaponInTransaction } = await import("@/features/items/equipment-state-service"), knife = await item("Dagger");
  const [profile] = await rows<{ id: number }>("update weapon_profiles set initiative_cost=3, damage='3' where item_id=$1 returning id", [knife]);
  const id = await character(name, owner, {}, owner === "god"), rival = await character("Rival", "god", {}, true);
  await insert("campaign_character_item", { character_id: id, item_id: knife, quantity: 1, unit_cost_credits: 1 });
  await insert("campaign_character_weapon_override", { campaign_id: campaign, character_id: id, item_id: knife, weapon_profile_id: profile.id, attribute_key: "DEX", reason: "Plain", updated_by_user_id: "god" });
  await db.transaction(tx => readyOwnedWeaponInTransaction(tx, { characterId: id, itemId: knife, instanceId: null, wieldedQuantity: 1 }));
  await gives(id, 2);
  await open(id, rival); await start({ character: id, side: "ally" }, { character: rival, side: "enemy" });
  await order({ op: "balance", actor: id, value: 60, reason: "First" });
  dice.length = 0; if (!typed) dice.push(rolled);
  const { review: { targetNumber }, use } = await review(id, rival, "Dagger");
  await order({ op: "choose", actor: id, pick: { source: "authored", use, dice: typed } }, owner === "god" ? undefined : { id, user: owner });
  // Both choose at the same moment, so nothing is thrown until the other has chosen too.
  assert.deepEqual(await again(owner === "god" ? undefined : { id, user: owner }), []);
  await order({ op: "choose", actor: rival, pick: { source: "hold" } });
  return { id, rival, needed: targetNumber!, ann: { id, user: owner }, dice };
}
/** Lets time pass until an attack is done, and nothing has been decided about it. The one it's aimed at takes it. */
async function completed(id: number, rival: number) {
  const { windows } = await import("@/features/tabletop-battle/response");
  await until(async b => {
    const [window] = await seen((tx, c, b) => windows(tx, b, c));
    if (window) await order({ op: "respond", actor: rival, opportunity: window.id, choice: "decline" });
    return b.engine.pendingActions.some(a => a.actorCharacterId === id && a.status === "completed" && !b.work.find(w => w.id === a.id)?.settled) && !window;
  }, rival);
}

test("Second roll: 1 Quintessence throws it again, and the roller chooses which one counts", async () => {
  const other = await character("Onlooker", "bob");
  for (const keep of ["second", "first"] as const) {
    const { id, rival, needed, ann, dice } = await stabs("Lucky", 3);
    await insert("campaign_session_roster", { campaign_id: campaign, session_id: table.session, character_id: other });
    await insert("campaign_session_scene_member", { campaign_id: campaign, session_id: table.session, scene_id: table.scene, character_id: other });
    const [mine] = await again(ann);
    assert.deepEqual([mine.first, mine.second, mine.quintessence, mine.revision], [{ total: 3, needed, how: "Failed" }, null, 2, 0]);
    // It is theirs alone: another player sees nothing of it, and nobody else spends their Quintessence.
    assert.deepEqual([await again({ id: other, user: "bob" }), await again()], [[], []]);
    const throws = { kind: "reroll" as const, roll: mine.roll, revision: 0 }, keeps = { kind: "keepRoll" as const, roll: mine.roll, revision: 1, keep };
    await assert.rejects(second(throws, { id: other, user: "bob" })); await assert.rejects(second(throws)); await assert.rejects(second(keeps, ann));
    assert.equal(await quintessence(id), 2);
    dice.push(91);
    await second(throws, ann);
    assert.equal(await quintessence(id), 1);
    await assert.rejects(second({ ...throws, revision: 1 }, ann), /Choose which roll to keep first/);
    assert.deepEqual((await again(ann)).map(({ first, second }) => [first.total, second?.total]), [[3, 91]]);
    assert.deepEqual((await again()).map(({ name, theirs }) => [name, theirs]), [["Lucky", true]]);
    // Time may pass, and nothing counts until they have chosen.
    await completed(id, rival);
    await assert.rejects(order({ op: "resolve" }), /Lucky is choosing between two rolls/);
    await assert.rejects(second(keeps, { id: other, user: "bob" }));
    await second(keeps, ann);
    await land(id, rival);
    assert.equal(await quintessence(id), 1);
    assert.deepEqual((await hurt(rival)).map(([, damage]) => damage), keep === "second" ? [3 + Math.floor((91 - needed) / 10)] : []);
    // Once it counts, it is over.
    assert.deepEqual(await again(ann), []);
    await assert.rejects(second({ ...throws, revision: 2 }, ann), /already counts/);
    const said = await log();
    assert.ok(said.includes("Lucky spent 1 Quintessence to roll again: Dagger - attack.") && said.some(line => line.startsWith("Lucky kept the " + keep + " roll")), JSON.stringify(said));
    // Both throws stay in the record.
    assert.deepEqual((await rows<{ result_total: number }>("select result_total from campaign_session_roll where roller_character_id=$1 and session_id=$2 order by id", [id, table.session])).map(row => row.result_total), [3, 91]);
  }
});

test("Second roll: it gets someone out of a critical failure, and every further throw costs 1 more", async () => {
  const { id, rival, needed, ann, dice } = await stabs("Cursed", 1);
  const state = async () => (await rows<{ status: string }>("select d.status from campaign_session_encounter_action_declaration d join campaign_session_encounter_pending_action a on a.id=d.pending_action_id where a.actor_character_id=$1", [id]))[0].status;
  const [{ roll, first }] = await again(ann);
  assert.deepEqual([first.how, await state()], ["Critical failure", "awaiting-god-ruling"]);
  dice.push(2, 91);
  await second({ kind: "reroll", roll, revision: 0 }, ann);
  // The G.O.D. can choose for a player who has gone.
  await second({ kind: "keepRoll", roll, revision: 1, keep: "second" });
  assert.equal(await state(), "rolling");
  await second({ kind: "reroll", roll, revision: 2 }, ann); await second({ kind: "keepRoll", roll, revision: 3, keep: "second" }, ann);
  // Their last Quintessence is gone.
  assert.equal(await quintessence(id), 0); assert.deepEqual(await again(ann), []);
  await assert.rejects(second({ kind: "reroll", roll, revision: 4 }, ann), /costs 1 Quintessence. Cursed has 0/);
  await land(id, rival);
  assert.deepEqual((await hurt(rival)).map(([, damage]) => damage), [3 + Math.floor((91 - needed) / 10)]);
});

test("Second roll: the G.O.D. throws again for an NPC, and the helper waits while a player still can", async () => {
  const { proposal } = await import("@/features/tabletop-battle/automation"), { blank } = await import("@/features/tabletop-battle/policy");
  const helper = () => seen((tx, c, b) => { b.control = { ...blank(), settings: { preset: "automatic", overrides: {} } }; return proposal(tx, c, b, 1); });
  for (const owner of ["god", "ann"]) {
    const { id, rival, ann, dice } = await stabs("Captain", 3, owner), by = owner === "god" ? undefined : ann;
    await completed(id, rival);
    const before = await helper();
    assert.ok(before.kind === "ready");
    assert.deepEqual([before.level, /can still roll again/.test(before.summary)], owner === "god" ? ["automatic", false] : ["assisted", true]);
    const [{ roll, theirs }] = await again(by);
    assert.equal(theirs, false);
    dice.push(91);
    await second({ kind: "reroll", roll, revision: 0 }, by);
    const meanwhile = await helper();
    assert.deepEqual([meanwhile.kind, meanwhile.kind === "wait" && meanwhile.reason], ["wait", "Captain is choosing between two rolls."]);
    await second({ kind: "keepRoll", roll, revision: 1, keep: "second" }, by);
    const after = await helper();
    assert.equal(after.kind === "ready" && after.level, "automatic");
  }
});

test("Second roll: a failed Dodge can be thrown again before the blow lands", async () => {
  const { dice } = await import("../fixtures/table.mjs"), id = await character("Nimble", "ann"), ann = { id, user: "ann" };
  await gives(id, 1);
  await open(id); await table.map({ [id]: { x: 10, y: 10 } });
  const { beast, answering } = await kicked(id);
  dice.push(2, 99);
  await order({ op: "respond", actor: id, opportunity: answering, choice: "dodge" }, ann);
  const [{ roll, first }] = await again(ann);
  assert.equal(first.how, "Failed");
  await second({ kind: "reroll", roll, revision: 0 }, ann); await second({ kind: "keepRoll", roll, revision: 1, keep: "second" }, ann);
  await until(async b => b.engine.pendingActions.some(a => a.actorCharacterId === beast && a.status === "completed"), id, "ann");
  await land(beast, id); dice.length = 0;
  assert.deepEqual(await hurt(id), []);
});

test("Second roll: Combat Casting can be thrown again while the attack still waits for an answer", async () => {
  const { dice } = await import("../fixtures/table.mjs"), { prepareResponses, windows } = await import("@/features/tabletop-battle/response");
  const id = await caster("Shaky", { channeling: 10, combatCasting: 30 }), ann = { id, user: "ann" };
  await gives(id, 1);
  await open(id); await start({ character: id, side: "ally" }, { creature: horse, side: "enemy" });
  const beast = who(await battle(), "Horse").id;
  for (const actor of [id, beast]) await order({ op: "balance", actor, value: 30, reason: "Same moment" });
  await order({ op: "step" });
  await cast(id, "Scorching Ray", beast); await order(await table.strike(beast, id));
  const window = () => seen(async (tx, c, b) => (await windows(tx, b, c)).find(w => w.responder === id)!), choices = async () => { const open = await window(); return seen(async (tx, c, b) => (await prepareResponses(tx, c, b, open)).choices.map(({ key }) => key)); };
  const answer = async (choice: string) => order({ op: "respond", actor: id, opportunity: (await window()).id, choice }, ann);
  dice.length = 0; dice.push(2, 99);
  await answer("combat-casting");
  assert.deepEqual(await choices(), ["decline", "stop-casting"]);
  const { roll, label } = (await again(ann)).find(({ label }) => label === "Combat Casting")!;
  await second({ kind: "reroll", roll, revision: 0 }, ann);
  await assert.rejects(answer("decline"), new RegExp("Choose which roll to keep first")); assert.equal(label, "Combat Casting");
  await second({ kind: "keepRoll", roll, revision: 1, keep: "second" }, ann);
  const now = await choices(); assert.deepEqual(now.slice(0, 2), ["decline", "dodge"]); assert.ok(!now.includes("stop-casting"));
});

/** The rolls that don't count yet, as the G.O.D. or a player sees them. */
const unsettled = async (player?: { id: number; user: string }) => {
  const c = await db.transaction(tx => authorize(tx, { ...table.at(), user: player?.user ?? "god", player: player?.id }, player ? "player" : "owner")), { fightRolls } = await import("@/features/tabletop-battle/dice");
  return seen((tx, _, b) => fightRolls(tx, c, b, player?.id));
};
/** Whether players may throw their own dice in this Session, and whether the G.O.D. confirms them. */
const physical = async (mode: "allow" | "confirm" | "website") => {
  const [{ n }] = await rows<{ n: number }>("select coalesce(max(revision),0)::int n from tabletop_live_decision where session_id=$1 and kind='physical' and subject='table'", [table.session]);
  await executeCommand("god", { ...table.at(), request: crypto.randomUUID(), action: { kind: "physical", mode, revision: n } });
};
const typedRolls = async (id: number) => (await rows<{ result_total: number; method: string }>("select result_total, method from campaign_session_roll where roller_character_id=$1 and session_id=$2 order by id", [id, table.session])).map(({ result_total, method }) => [result_total, method]);

test("Own dice: what a player threw counts like any roll, and only the G.O.D. can put it right", async () => {
  for (const right of [undefined, 91]) {
    const { id, rival, needed, ann } = await stabs("Thrower", 0, "ann", 81);
    assert.deepEqual(await typedRolls(id), [[81, "entered"]]);
    const [found] = await unsettled();
    assert.deepEqual([found.name, found.total, found.needed, found.waits], ["Thrower", 81, needed, false]);
    // Nothing of theirs waits, so there is nothing for them to read, and they can't change it.
    assert.deepEqual(await unsettled(ann), []);
    await assert.rejects(order({ op: "roll", roll: found.roll, total: 100, reason: "Mine" }, ann));
    await assert.rejects(order({ op: "roll", roll: found.roll }), /Type in a different number/);
    await assert.rejects(order({ op: "roll", roll: found.roll, total: 91 }), /Say why/);
    if (right) await order({ op: "roll", roll: found.roll, total: right, reason: "The die said 91" });
    await completed(id, rival); await land(id, rival);
    assert.deepEqual((await hurt(rival)).map(([, damage]) => damage), [3 + Math.floor(((right ?? 81) - needed) / 10)]);
    await assert.rejects(order({ op: "roll", roll: found.roll, total: 100, reason: "Too late" }), /already counts/);
    assert.equal((await log()).some(line => /^G\.O\.D\. corrected a roll of Thrower: Dagger - attack · 81 → 91\.$/.test(line)), !!right, JSON.stringify(await log()));
  }
});

test("Own dice: where the G.O.D. confirms them nothing counts until then, and the helper waits too", async () => {
  const { proposal } = await import("@/features/tabletop-battle/automation"), { blank } = await import("@/features/tabletop-battle/policy");
  const helper = () => seen((tx, c, b) => { b.control = { ...blank(), settings: { preset: "automatic", overrides: {} } }; return proposal(tx, c, b, 1); });
  for (const right of [undefined, 91]) {
    const begun = await stabs("Careful", 0, "ann", 81).then(async found => { await physical("confirm"); return found; });
    // They chose before the G.O.D. asked for it, so this one counts.
    assert.deepEqual((await unsettled()).map(({ waits }) => waits), [false]);
    await completed(begun.id, begun.rival); await land(begun.id, begun.rival);
    // The next one waits.
    await order({ op: "balance", actor: begun.id, value: 60, reason: "Again" });
    const { use, review: { targetNumber } } = await review(begun.id, begun.rival, "Dagger");
    await order({ op: "choose", actor: begun.id, pick: { source: "authored", use, dice: 81 } }, begun.ann);
    const { ordinary } = await import("@/features/tabletop-battle/state");
    if (ordinary(await battle()).includes(begun.rival)) await order({ op: "choose", actor: begun.rival, pick: { source: "hold" } });
    const [found] = await unsettled();
    assert.deepEqual([found.waits, (await unsettled(begun.ann)).map(({ total, waits }) => [total, waits])], [true, [[81, true]]]);
    await completed(begun.id, begun.rival);
    await assert.rejects(order({ op: "resolve" }), /Confirm the roll that Careful made with their own dice first/);
    const meanwhile = await helper();
    assert.deepEqual([meanwhile.kind, meanwhile.kind === "wait" && meanwhile.reason], ["wait", "Confirm the roll that Careful made with their own dice."]);
    await assert.rejects(order({ op: "roll", roll: found.roll }, begun.ann));
    const before = (await hurt(begun.rival)).reduce((sum, [, damage]) => sum + Number(damage), 0);
    await order({ op: "roll", roll: found.roll, total: right, reason: right ? "Misread" : undefined });
    assert.deepEqual([(await unsettled()).map(({ waits }) => waits), await unsettled(begun.ann), (await helper()).kind], [[false], [], "ready"]);
    await land(begun.id, begun.rival);
    assert.equal((await hurt(begun.rival)).reduce((sum, [, damage]) => sum + Number(damage), 0) - before, 3 + Math.floor(((right ?? 81) - targetNumber!) / 10));
  }
});

test("Own dice: where the site throws, nobody types a number in, and the G.O.D. always may", async () => {
  const id = await character("Honest", "ann"), ann = { id, user: "ann" };
  await open(id); await table.map({ [id]: { x: 10, y: 10 } }); await physical("website");
  const { enough, answering } = await kicks(id, true), found = (await unsettled()).find(({ name }) => name === "Horse 1")!;
  assert.ok(found, JSON.stringify(await unsettled())); assert.equal(found.total, enough);
  await assert.rejects(order({ op: "respond", actor: id, opportunity: answering, choice: "dodge", dice: 90 }, ann), /the site throws the dice/);
  // A Creature has no Quintessence to roll again with, and its roll can be put right all the same.
  assert.deepEqual(await again(), []);
  await order({ op: "roll", roll: found.roll, total: 1, reason: "It was a 01" });
  const now = (await unsettled()).find(({ name }) => name === "Horse 1")!;
  assert.deepEqual([now.total, now.how], [1, "Critical failure"]);
});

test("Own dice: a Dodge, a Combat Casting and a second roll", async () => {
  const { dice } = await import("../fixtures/table.mjs"), { windows } = await import("@/features/tabletop-battle/response");
  const id = await character("Swift", "ann"), ann = { id, user: "ann" };
  await gives(id, 1); await open(id); await table.map({ [id]: { x: 10, y: 10 } }); await physical("confirm");
  const { beast, answering } = await kicked(id);
  await assert.rejects(order({ op: "respond", actor: id, opportunity: answering, choice: "decline", dice: 90 }, ann), /Nothing is rolled for that/);
  await order({ op: "respond", actor: id, opportunity: answering, choice: "dodge", dice: 2 }, ann);
  const [mine] = await unsettled(ann);
  assert.deepEqual([mine.total, mine.how], [2, "Failed"]);
  // They pay for another throw before the first was confirmed. The G.O.D. confirms the one they keep.
  await executeCommand("ann", { ...table.at(), player: id, request: crypto.randomUUID(), action: { kind: "reroll", roll: mine.roll, revision: 0, dice: 99 } });
  await assert.rejects(order({ op: "roll", roll: mine.roll }), /choosing between two rolls/);
  await second({ kind: "keepRoll", roll: mine.roll, revision: 1, keep: "second" }, ann);
  assert.deepEqual((await unsettled(ann)).map(({ total }) => total), [99]);
  await until(async b => b.engine.pendingActions.some(a => a.actorCharacterId === beast && a.status === "completed"), id, "ann");
  await assert.rejects(order({ op: "resolve" }), /Confirm the roll that Swift made/);
  await order({ op: "roll", roll: mine.roll }); await land(beast, id);
  assert.deepEqual(await hurt(id), []);

  const mage = await caster("Steady", { channeling: 10, combatCasting: 30 }), by = { id: mage, user: "ann" };
  await open(mage); await physical("confirm"); await start({ character: mage, side: "ally" }, { creature: horse, side: "enemy" });
  const horseAgain = who(await battle(), "Horse").id;
  for (const actor of [mage, horseAgain]) await order({ op: "balance", actor, value: 30, reason: "Same moment" });
  await order({ op: "step" });
  await cast(mage, "Scorching Ray", horseAgain); await order(await table.strike(horseAgain, mage));
  const window = async () => (await seen((tx, c, b) => windows(tx, b, c))).find(w => w.responder === mage)!.id;
  dice.length = 0;
  await order({ op: "respond", actor: mage, opportunity: await window(), choice: "combat-casting", dice: 99 }, by);
  await assert.rejects(order({ op: "respond", actor: mage, opportunity: await window(), choice: "dodge" }, by), /The G\.O\.D\. confirms the Combat Casting roll first/);
  await order({ op: "roll", roll: (await unsettled(by)).find(({ label }) => label === "Combat Casting")!.roll });
  await order({ op: "respond", actor: mage, opportunity: await window(), choice: "dodge", dice: 90 }, by);
});

test("Second roll: a check the G.O.D. asked for can be thrown again until they rule on it or ask for the next", async () => {
  const { dice } = await import("../fixtures/table.mjs"), service = await import("@/features/tabletop-operations/called-check-service");
  const id = await character("Listener", "ann"), ann = { id, user: "ann" };
  await gives(id, 2); await open(id);
  const check = async (visibility: "private" | "god-only", rolled: number) => {
    const batch = await db.transaction(tx => service.issueCalledCheckInTransaction(tx, "god", { sessionId: table.session, sceneId: table.scene, source: { kind: "attribute", attributeKey: "WIS" }, purpose: "Listen", recipientScope: "one", recipientCharacterIds: [id], visibility, idempotencyKey: crypto.randomUUID() }));
    const [request] = await rows<{ id: number }>("select id from campaign_session_called_check_request where batch_id=$1", [batch]);
    dice.length = 0; dice.push(rolled);
    await db.transaction(tx => service.answerCalledCheckInTransaction(tx, visibility === "private" ? { kind: "player", userId: "ann", characterId: id } : { kind: "god", userId: "god" }, { requestId: request.id, idempotencyKey: crypto.randomUUID(), method: "random" }));
    return async () => (await rows<{ status: string; total: number }>("select status,(resolution_json->>'resultTotal')::int total from campaign_session_called_check_request where id=$1", [request.id]))[0];
  };
  const answered = await check("private", 1);
  assert.deepEqual(await answered(), { status: "requires-god-ruling", total: 1 });
  // A check they don't know about changes nothing for them, and gives nothing away.
  await check("god-only", 4);
  const [{ roll, label, ...rest }, ...more] = await again(ann);
  assert.deepEqual([label, rest.first.total, more], ["Listen", 1, []]);
  dice.push(88);
  await second({ kind: "reroll", roll, revision: 0 }, ann);
  assert.deepEqual(await answered(), { status: "requires-god-ruling", total: 1 });
  await second({ kind: "keepRoll", roll, revision: 1, keep: "second" }, ann);
  assert.deepEqual([await answered(), await quintessence(id)], [{ status: "resolved", total: 88 }, 1]);
  await check("private", 50);
  await assert.rejects(second({ kind: "reroll", roll, revision: 2 }, ann), /already counts/);
  // The same in the middle of a fight.
  await start({ character: id, side: "ally" }, { creature: horse, side: "enemy" });
  const listening = await check("private", 3), [fought] = await again(ann);
  dice.push(77);
  await second({ kind: "reroll", roll: fought.roll, revision: 0 }, ann); await second({ kind: "keepRoll", roll: fought.roll, revision: 1, keep: "second" }, ann);
  assert.deepEqual([await listening(), await quintessence(id)], [{ status: "resolved", total: 77 }, 0]);
});

test("During a fight a player still rolls freely, answers a check and calls High or Low", async () => {
  const { dice } = await import("../fixtures/table.mjs"), service = await import("@/features/tabletop-operations/called-check-service");
  const { boundPlayer, submitResponse } = await import("@/features/tabletop-multiplayer/rolls"), { assertNoncombatStoredRollInTransaction } = await import("@/features/convergence/noncombat-service");
  const id = await character("Fighter", "ann"), watcher = await character("Watcher", "bob");
  await open(id, watcher); await start({ character: id, side: "ally" }, { creature: horse, side: "enemy" });
  const beast = who(await battle(), "Horse").id, stamp = { session: table.session, revision: 0, scene: table.scene };
  const answer = (user: string, player: number, total: number, input: { kind: "general" } | { kind: "called" | "high"; requestId: number }) => {
    dice.length = 0; dice.push(total);
    return db.transaction(tx => submitResponse(tx, user, player, stamp, { ...input, ...input.kind === "general" ? { visibility: "table" as const } : {}, method: "random", idempotencyKey: crypto.randomUUID().replaceAll("-", "") } as never));
  };
  const total = async (...args: Parameters<typeof answer>) => { const result = await answer(...args); return result.status === "recorded" ? [result.rollId, result.resultTotal] : [0, result.status]; };
  // Whoever fights, and whoever only looks on.
  const [free, rolled] = await total("ann", id, 37, { kind: "general" });
  assert.deepEqual([rolled, (await total("bob", watcher, 38, { kind: "general" }))[1]], [37, 38]);

  const common = { sessionId: table.session, sceneId: table.scene, visibility: "private" as const };
  const batch = await db.transaction(tx => service.issueCalledCheckInTransaction(tx, "god", { ...common, source: { kind: "attribute", attributeKey: "WIS" }, purpose: "Spot the door", recipientScope: "one", recipientCharacterIds: [id], idempotencyKey: crypto.randomUUID() }));
  const [check] = await rows<{ id: number }>("select id from campaign_session_called_check_request where batch_id=$1", [batch]);
  assert.equal((await total("ann", id, 88, { kind: "called", requestId: check.id }))[1], 88);
  const luck = await db.transaction(tx => service.issueHighLowInTransaction(tx, "god", { ...common, mode: "player-calls-rolls", participantCharacterId: id, purpose: "Does the rope hold?", idempotencyKey: crypto.randomUUID() }));
  await db.transaction(async tx => { await boundPlayer(tx, "ann", id, stamp); await service.callHighLowInTransaction(tx, "ann", id, { requestId: luck, side: "high", idempotencyKey: crypto.randomUUID() }); });
  assert.equal((await total("ann", id, 71, { kind: "high", requestId: luck }))[1], 71);

  // None of it is part of the fight: the G.O.D. can take a free roll back, and the turn is still theirs.
  const mayChange = (roll: number) => db.transaction(tx => assertNoncombatStoredRollInTransaction(tx, table.session, roll, campaign));
  await mayChange(free as number);
  await order({ op: "balance", actor: beast, value: 60, reason: "First" });
  await attack(beast, id); await land(beast, id);
  const fought = await rows<{ id: number }>("select id from campaign_session_roll where session_id=$1 and roller_character_id=$2", [table.session, beast]);
  assert.ok(fought.length);
  for (const roll of fought) await assert.rejects(mayChange(roll.id), /fight/);
});

const ability = async (name: string, effect: string, limits: { maximumUses: number; refreshScope: string }[]) => insert("creature_abilities", { creature_id: horse, canonical_id: `ABL-${crypto.randomUUID().toUpperCase()}`, ability_name: name, ability_type: "Natural", activation: "Activated", mechanical_effect: effect, authoring_json: JSON.stringify({
  schemaVersion: 1, activationType: "activated", initiativeCost: 2, resolutionMode: "automatic", fixedRollTarget: null, targeting: "Self", costs: [], useConditions: [], magical: false, magic: null, useLimits: limits.map((limit, sortOrder) => ({ refreshKey: null, notes: "", sortOrder, ...limit })) }) });

test("M10: a Creature's ability works as often as it says, in a fight, and the G.O.D. can give a use back", async () => {
  const { ordinary, unresolved } = await import("@/features/tabletop-battle/state"), names = ["Warm Curl", "Second Wind"], id = await character("Rider", "ann");
  await ability(names[0], "Heal 5 full-body damage.", [{ maximumUses: 1, refreshScope: "encounter" }]);
  await ability(names[1], "Heal 1 full-body damage.", [{ maximumUses: 1, refreshScope: "round" }, { maximumUses: 2, refreshScope: "encounter" }]);
  await open(id); await start({ character: id, side: "ally" }, { creature: horse, side: "enemy" });
  const beast = who(await battle(), "Horse").id;
  await order({ op: "balance", actor: beast, value: 90, reason: "First" });
  const turn = async () => { if (!ordinary(await battle()).includes(beast)) await order({ op: "step" }); };
  const look = async (name: string) => { await turn(); const found = (await seen((tx, c, b) => list(tx, c, b, beast))).options.find(o => o.name === name)!; return [found.uses, found.unavailable]; };
  const use = async (name: string, givesUp = false) => {
    await turn();
    const found = await seen(async (tx, c, b) => {
      const choice: Use = { key: (await list(tx, c, b, beast)).options.find(o => o.name === name)!.key, target: beast };
      return { ...choice, review: (await inspectSource(tx, c, b, beast, choice)).review.review };
    });
    await order({ op: "choose", actor: beast, pick: { source: "authored", use: found } });
    if (givesUp) return order({ op: "giveUp", actor: beast });
    await land(beast, beast);
    // What it does is written in words, so the G.O.D. carries it out.
    const [open] = unresolved(await battle());
    await order({ op: "ruleEffect", work: open.id, decision: "record", outcome: "It rests", reason: "As written" });
  };
  assert.deepEqual(await look(names[0]), ["1 left · once in a fight", undefined]);
  await use(names[0]);
  assert.deepEqual(await look(names[0]), ["used up · once in a fight", "Used up: once in a fight. You can give a use back under Manage participant."]);
  await assert.rejects(use(names[0]), /unavailable/);

  // The tightest limit decides, and the next Round opens it again. Giving the action up doesn't.
  const again = async () => (await look(names[1]))[0], round = async () => {
    const before = (await battle()).engine.runtime.roundNumber;
    for (let b = await battle(); b.engine.runtime.roundNumber === before; b = await battle()) {
      const idle = ordinary(b)[0];
      if (idle) await order({ op: "choose", actor: idle, pick: { source: "pass" } }, idle === id ? { id, user: "ann" } : undefined);
      else await order({ op: "round" }).catch(() => order({ op: "step" }));
    }
    await order({ op: "balance", actor: beast, value: 90, reason: "First" });
  };
  await use(names[1]);
  assert.equal(await again(), "used up · once each Round");
  await round();
  assert.equal(await again(), "1 left · once each Round");
  await use(names[1], true);
  assert.equal(await again(), "used up · once each Round");
  await round();
  assert.equal(await again(), "used up · twice in a fight");

  // Only the G.O.D. reads what was used, and gives one use back with a reason.
  const used = async () => (await table.views()).map(view => view?.kind === "battle" ? view.participants.flatMap(p => p.detail?.used.map(u => `${u.name} ${u.round}`) ?? []) : []);
  assert.deepEqual(await used(), [["Warm Curl 1", "Second Wind 1", "Second Wind 2"], []]);
  const [view] = await table.views(), curl = view?.kind === "battle" ? view.participants.flatMap(p => p.detail?.used ?? []).find(u => u.name === names[0])! : undefined;
  await assert.rejects(order({ op: "giveBack", actor: beast, use: curl!.id, reason: "Please" }, { id, user: "ann" }));
  await assert.rejects(order({ op: "giveBack", actor: id, use: curl!.id, reason: "Not theirs" }), /no such use/);
  await order({ op: "giveBack", actor: beast, use: curl!.id, reason: "It slept by the fire" });
  assert.equal((await look(names[0]))[0], "1 left · once in a fight");
  await assert.rejects(order({ op: "giveBack", actor: beast, use: curl!.id, reason: "Twice" }), /no such use/);
  await use(names[0]);
  await order({ op: "finish", reason: "Over" }); await order({ op: "reconcile", reason: "Over" });
});

/** A healing Spell, made stronger for one test. */
const heals = async (spell: string, quantity: number) => {
  const [{ id, data }] = await rows<{ id: number; data: string }>("select s.id, e.data_json data from skill s join skill_extension e on e.skill_id=s.id where s.name=$1 and s.created_by_user_id is null and e.extension_type='spell-construction'", [spell]);
  const document = JSON.parse(data) as { containers: { effects: { quantity: number }[] }[] };
  document.containers[0].effects[0].quantity = quantity;
  await rows("update skill_extension set data_json=$2 where skill_id=$1 and extension_type='spell-construction'", [id, JSON.stringify(document)]);
};
const wound = async (id: number, parts: Record<string, number>) => {
  const { inspectRecords } = await import("@/features/tabletop-battle/corrections"), { pools } = (await health(id)).anatomy;
  for (const [name, value] of Object.entries(parts)) {
    const { review } = await seen((tx, c, b) => inspectRecords(tx, c, b, id));
    await order({ op: "correct", actor: id, review, correction: { kind: "damage", key: pools.find(pool => pool.name === name)!.key, value, includeTotal: true }, reason: "An old wound" });
  }
};

test("A healing Spell heals the part its caster chose, and what that part doesn't need moves on", async () => {
  await heals("Soothing Stream", 6);
  const begin = async () => {
    const healer = await caster("Healer", { sphere: "Water", spell: "Soothing Stream" }), friend = await character("Friend", "bob");
    await open(healer, friend); await start({ character: healer, side: "ally" }, { character: friend, side: "ally" });
    await order({ op: "balance", actor: healer, value: 90, reason: "First" });
    await wound(friend, { Head: 4, "Left Arm": 5, Torso: 2 });
    return { healer, friend, total: await lost(friend) };
  };
  const first = await begin();
  await assert.rejects(cast(first.healer, "Soothing Stream", first.friend, { heal: "Tail" }), /no such part/);
  const shown = await cast(first.healer, "Soothing Stream", first.friend, { heal: "Left Arm" });
  assert.deepEqual([shown.effects, shown.heals], [["Base healing 6 in one part, and what is left moves on"], "Left Arm"]);
  await land(first.healer, first.friend);
  // The arm needed 5. The last point goes to the Head, which has the smaller share of its Health left.
  assert.deepEqual([Object.fromEntries(await hurt(first.friend)), await lost(first.friend)], [{ Head: 3, Torso: 2 }, [first.total[0] - 6]]);

  // Without a choice it starts where it is needed most.
  const second = await begin();
  assert.equal((await cast(second.healer, "Soothing Stream", second.friend)).heals, undefined);
  await land(second.healer, second.friend);
  assert.deepEqual([Object.fromEntries(await hurt(second.friend)), await lost(second.friend)], [{ "Left Arm": 3, Torso: 2 }, [second.total[0] - 6]]);
});

test("Healing over an area gives each person the whole amount, Creatures too, and starts with the same part each Round", async () => {
  await rewrite([{ ruleId: "healing", damageType: undefined, quantity: 3, description: "Each Round: everyone in the area" }], "2 Combat Rounds");
  const mage = await caster("Mage", { spell: "Cinder Burst" }), friend = await character("Friend", "bob");
  await open(mage, friend); await start({ character: mage, side: "ally" }, { character: friend, side: "ally" }, { creature: horse, side: "ally" });
  const beast = who(await battle(), "Horse").id, reached = [friend, beast];
  const body = async () => (await battle()).actors.find(({ id }) => id === beast)!;
  await order({ op: "balance", actor: mage, value: 90, reason: "First" });
  await wound(friend, { "Left Arm": 5, Head: 4 });
  await order({ op: "poison", actor: beast, name: "Thorns", amount: 5, every: "combat-rounds", times: 1, first: "immediate", location: 1, checked: true, reason: "It ran through them" });
  const damaged = async () => (await rows<{ total: number }>("select (local_state_json->'health'->>'totalDamage')::float total from campaign_session_encounter_participant where encounter_id=$1 and character_id=$2", [(await battle()).encounter, beast]))[0].total;
  assert.equal(await damaged(), 5, JSON.stringify(await body()));
  await cast(mage, "Cinder Burst", friend, { heal: "Left Arm" });
  // Without a map the G.O.D. says once that it reaches them.
  const reach = async (work: number) => { await order({ op: "resolve", areas: [{ work, groups: [reached] }] }); if ((await battle()).work.some(w => w.id === work && w.plan && !w.settled)) await order({ op: "ruleEffect", work, decision: "approve", reason: "They stand close enough" }); };
  const { ordinary } = await import("@/features/tabletop-battle/state");
  for (let i = 0; i < 20; i++) {
    const b = await battle(), idle = ordinary(b)[0], due = b.work.find(w => !w.settled && landingAreas(b, w).length && b.engine.pendingActions.some(a => a.id === w.id && a.status === "completed"));
    if (due) { await reach(due.id); break; }
    if (idle) await order({ op: "choose", actor: idle, pick: { source: "hold" } }, idle === friend ? { id: idle, user: "bob" } : undefined); else await order({ op: "step" });
  }
  assert.deepEqual([Object.fromEntries(await hurt(friend)), await damaged()], [{ Head: 4, "Left Arm": 2 }, 2]);
  await nextRound();
  await reach((await dueAgain())!.id);
  // The arm again, and then the Head. The Horse has nothing left to heal after 2.
  assert.deepEqual([Object.fromEntries(await hurt(friend)), await damaged()], [{ Head: 3 }, 0]);
});

/** Cinder Burst, rewritten for one test. Everything in it reaches whoever stands in its area. */
async function rewrite(effects: Record<string, unknown>[], lasts: string, lingers = 0, modifiers: { ruleId: string; quantity?: number; description?: string }[] = []) {
  const [{ id, data }] = await rows<{ id: number; data: string }>("select s.id, e.data_json data from skill s join skill_extension e on e.skill_id=s.id where s.name='Cinder Burst' and s.created_by_user_id is null and e.extension_type='spell-construction'");
  const document = JSON.parse(data) as { modifiers: object[]; containers: { effects: object[]; durations: object[] }[] }, area = document.containers.find(c => c.effects.length)!;
  for (const container of document.containers) container.durations = [];
  document.modifiers = modifiers.map((modifier, i) => ({ id: "modifier-" + i, quantity: 1, ...modifier }));
  area.effects = effects.map((effect, i) => ({ id: "part-" + i, ruleId: "damage", damageType: "Fire", ...effect }));
  area.durations = [{ id: "round", ruleId: "combat-round", quantity: 0, description: lasts }, ...lingers ? [{ id: "linger", ruleId: "lingering", quantity: lingers, description: lasts }] : []];
  await rows("update skill_extension set data_json=$2 where skill_id=$1 and extension_type='spell-construction'", [id, JSON.stringify(document)]);
}
const going = async () => (await table.views()).map(view => view?.kind === "battle" ? view.going.map(({ label, left, due, asks }) => [label, left, due, asks]) : []);
const dueAgain = async () => (await battle()).work.find(w => w.again && !w.settled);
const lost = async (...ids: number[]) => Promise.all(ids.map(async id => (await health(id)).state.totalDamage));

test("A Spell that acts each Round does so again for everyone who stands in it then", async () => {
  await rewrite([{ quantity: 4, description: "Each Round: everyone in the area" }, { quantity: 1, description: "Once: everyone in the area" }], "2 Combat Rounds");
  const mage = await caster("Mage", { spell: "Cinder Burst" }), friend = await character("Friend", "bob", { CON: 60 }), stays = await character("Stays", "god", { CON: 60 }, true);
  await open(mage, friend, stays); await table.map({ [mage]: { x: 5, y: 5 }, [friend]: { x: 14, y: 5 } });
  await start({ character: mage, side: "ally" }, { character: friend, side: "ally" }, { character: stays, side: "enemy", at: { x: 11, y: 6 } });
  await order({ op: "balance", actor: mage, value: 90, reason: "First" });
  const mana = async () => JSON.stringify(await rows("select * from campaign_character_active_mana where character_id=$1", [mage]));
  const use = await seen(async (tx, c, b) => {
    const source = (await list(tx, c, b, mage)).options.find(o => o.kind === "spell")!, pick = { key: source.key, target: mage, spell: [], areas: [{ at: { x: 11, y: 5 } }] } as Use;
    return { ...pick, review: (await inspectSource(tx, c, b, mage, pick)).review.review };
  });
  await order({ op: "choose", actor: mage, pick: { source: "authored", use } }, { id: mage, user: "ann" });
  await land(mage, mage);
  const first = await lost(friend, stays), paid = await mana();
  assert.ok(first[0] > 0 && first[0] === first[1]);
  assert.deepEqual(await going(), [[["Mage · Cinder Burst", "1 more Round", false, false]], [["Mage · Cinder Burst", "1 more Round", false, false]], [["Mage · Cinder Burst", "1 more Round", false, false]]]);

  // The friend walks out of it. Whoever stays is hurt again as soon as the next Round begins, by that part alone.
  await order({ op: "balance", actor: friend, value: 80, reason: "Next" });
  const { mayAct, ordinary } = await import("@/features/tabletop-battle/state");
  while (!mayAct(await battle(), friend)) await order({ op: "step" });
  await order({ op: "choose", actor: friend, pick: { source: "move", path: Array.from({ length: 6 }, (_, i) => ({ x: 15 + i, y: 5 })) } }, { id: friend, user: "bob" });
  await nextRound();
  assert.deepEqual([(await battle()).actors.find(a => a.id === friend)!.at?.x, (await dueAgain())?.label, ordinary(await battle())], [20, "Cinder Burst", []]);
  const [decision] = await seen((tx, _, b) => decisions(tx, b));
  assert.deepEqual([decision.label, decision.areas?.length, decision.plan], ["Mage · Cinder Burst · Round 2 of the Spell", 1, undefined]);
  await order({ op: "resolve" });
  const plans = await rows<{ part: number; hits: number }>("select p.firearm_portion part, count(e.*)::int hits from campaign_session_encounter_effect_plan p left join campaign_session_encounter_effect e on e.plan_id=p.id and e.target_participant_id<>$2 where p.encounter_id=$1 group by p.id order by p.id", [(await battle()).encounter, mage]);
  assert.deepEqual(plans, [{ part: 0, hits: 4 }, { part: 1, hits: 1 }]);
  const second = await lost(friend, stays);
  assert.equal(second[0], first[0]); assert.ok(second[1] > first[1] && second[1] - first[1] < first[1]);
  assert.equal(await mana(), paid);
  // Two Rounds, and it is over.
  await nextRound();
  assert.deepEqual([await dueAgain(), (await going())[0], await lost(friend, stays)], [undefined, [], second]);
  assert.ok((await log()).includes("Mage · Cinder Burst · has ended"));
});

test("A Spell that lingers, or lasts until something happens, asks the G.O.D. each Round", async () => {
  const { proposal } = await import("@/features/tabletop-battle/automation"), { dice } = await import("../fixtures/table.mjs");
  const begin = async (effects: Record<string, unknown>[], lasts: string, lingers = 0, fails = false) => {
    await rewrite(effects, lasts, lingers);
    const mage = await caster("Mage", { spell: "Cinder Burst" }), held = await character("Held", "god", { CON: 60 }, true);
    await open(mage, held); await start({ character: mage, side: "ally" }, { character: held, side: "enemy" });
    await order({ op: "balance", actor: mage, value: 90, reason: "First" });
    if (fails) { await order({ op: "affect", actor: mage, name: "Dazzled", what: "next:attack", amount: -50, lasts: "scene", reason: "Dust" }); dice.length = 0; dice.push(15); }
    await cast(mage, "Cinder Burst", held); await land(mage, held);
    return { mage, held };
  };
  const { held } = await begin([{ quantity: 2, description: "Each Round: everyone in the area" }], "Combat Round + Lingering (1 step)", 1);
  assert.deepEqual((await going())[0], [["Mage · Cinder Burst", "may linger, 1 more", false, false]]);
  await nextRound();
  assert.deepEqual((await going())[0], [["Mage · Cinder Burst", "may linger, 1 more", true, true]]);
  const { revision } = (await db.transaction(async tx => (await import("@/features/tabletop-battle/records")).current(tx, { ...table.at(), user: "god" })))!;
  assert.match(JSON.stringify(await seen((tx, c, b) => proposal(tx, c, b, revision))), /may have ended/);
  const work = (await dueAgain())!.id, before = await lost(held);
  await order({ op: "resolve", areas: [{ work, groups: [[held]] }] });
  assert.ok((await lost(held))[0] > before[0]);
  await nextRound();
  assert.deepEqual([await dueAgain(), (await going())[0]], [undefined, []]);

  // Until freed: it goes on and on, and only the G.O.D. ends it.
  const caught = await begin([{ quantity: 2, description: "Each Round until free: whoever is held" }], "Combat Round");
  for (let i = 0; i < 3; i++) { await nextRound(); await order({ op: "resolve", areas: [{ work: (await dueAgain())!.id, groups: [[caught.held]] }] }); }
  assert.deepEqual((await going())[0], [["Mage · Cinder Burst", "until the G.O.D. says it ends", false, false]]);
  await nextRound();
  const end = { op: "endSpell" as const, work: (await dueAgain())!.id, reason: "They broke free" }, hurt = await lost(caught.held);
  await assert.rejects(order(end, { id: caught.mage, user: "ann" }));
  await order(end);
  await assert.rejects(order(end), /isn't going on/);
  await nextRound();
  assert.deepEqual([await dueAgain(), await lost(caught.held)], [undefined, hurt]);

  // One that failed doesn't go on.
  const missed = await begin([{ quantity: 2, description: "Each Round: everyone in the area" }], "3 Combat Rounds", 0, true);
  assert.deepEqual([(await going())[0], await lost(missed.held)], [[], [0]]);
});

test("Venom: the Rattlesnake's venom does 2 damage in the bitten part at each of the next 3 Rounds, and a cure ends it", async () => {
  const { ordinary } = await import("@/features/tabletop-battle/state"), { readActivePoisons } = await import("@/features/poison/poison-service"), { windows } = await import("@/features/tabletop-battle/response");
  const [{ id: snake }] = await rows<{ id: number }>("update creatures set is_system_canon=true, canon_marked_by_user_id='god', canon_marked_at=now() where canonical_name='Rattlesnake' returning id");
  await insert("campaign_creature", { campaign_id: campaign, creature_id: snake });
  const poisons = async (id: number) => (await seen((tx, c, b) => readActivePoisons(tx, b.encounter, id))).map(({ name, amount, left }) => [name, amount, left]);
  const { setStackEquipmentStateInTransaction } = await import("@/features/items/equipment-state-service"), { dice } = await import("../fixtures/table.mjs");
  const [{ id: vest }] = await rows<{ id: number }>("select i.id from items i join armor_profiles a on a.item_id=i.id where a.coverage='Torso' order by i.id limit 1");
  await rows("delete from item_armor_damage_modifiers where item_id=$1", [vest]);
  const bitten = async (name: string, soak = 0) => {
    const id = await character(name, "ann", { CON: 30 });
    if (soak) {
      await rows("update armor_profiles set base_soak=$2 where item_id=$1", [vest, soak]);
      await insert("campaign_character_item", { character_id: id, item_id: vest, quantity: 1, unit_cost_credits: 1 });
      await db.transaction(tx => setStackEquipmentStateInTransaction(tx, { characterId: id, itemId: vest, state: "worn", quantity: 1 }));
    }
    dice.length = 0; dice.push(90 + (await health(id)).anatomy.hitLocations.find(({ name }) => name === "Chest")!.result);
    await open(id); await start({ character: id, side: "ally" }, { creature: snake, side: "enemy" });
    const beast = who(await battle(), "Rattlesnake").id;
    await order({ op: "balance", actor: beast, value: 60, reason: "First" });
    // Its numbers are written down, so nobody has to say how close it is or what the venom does.
    const options = (await seen((tx, c, b) => list(tx, c, b, beast))).options.filter(o => o.kind.startsWith("creature-"));
    assert.deepEqual(options.map(o => [o.name, !!o.position, o.reach]), [["Venomous Bite", false, 5]]);
    const { review: shown } = await attack(beast, id, "Venomous Bite");
    assert.equal(shown.cost, 2);
    while (!(await battle()).work.find(w => w.actor === beast)?.settled) {
      const b = await battle(), window = (await seen((tx, c, now) => windows(tx, now, c)))[0];
      if (b.engine.pendingActions.find(a => a.actorCharacterId === beast)?.status === "completed") await order({ op: "resolve" });
      else if (window) await order({ op: "respond", actor: id, opportunity: window.id, choice: "decline" }, { id, user: "ann" });
      else if (ordinary(b)[0]) await order({ op: "choose", actor: ordinary(b)[0], pick: { source: "hold" } }, ordinary(b)[0] === id ? { id, user: "ann" } : undefined);
      else await order({ op: "step" });
    }
    const [[part, bite] = ["", 0], ...rest] = await hurt(id) as [string, number][];
    assert.deepEqual(rest, []); assert.equal(bite, Math.max(0, 2 + extra(shown.targetNumber!) - soak));
    return { id, part, bite };
  };
  const { id, part, bite } = await bitten("Pell");
  assert.deepEqual(await poisons(id), [["Venomous Bite", 2, 3]]);
  for (const [venom, left] of [[2, 2], [4, 1], [6, 0], [6, 0]]) {
    await nextRound();
    assert.deepEqual([await hurt(id), await poisons(id)], [[[part, bite + venom]], left ? [["Venomous Bite", 2, left]] : []], "after " + venom);
  }
  assert.ok((await log()).some(line => /Venomous Bite/.test(line)));

  const cured = await bitten("Wren");
  await nextRound();
  const [{ id: poison }] = await seen((tx, c, b) => readActivePoisons(tx, b.encounter, cured.id));
  await order({ op: "cure", actor: cured.id, poison, reason: "Antidote" });
  await nextRound(); await nextRound();
  assert.deepEqual([await hurt(cured.id), await poisons(cured.id)], [[[cured.part, cured.bite + 2]], []]);

  // Armor takes its Soak off the bite, not off the venom that is already in. What stops the whole bite keeps the venom out.
  const vested = await bitten("Vested", 1);
  assert.ok(vested.bite > 0 && vested.bite < bite);
  await nextRound(); await nextRound(); await nextRound();
  assert.deepEqual(await hurt(vested.id), [[vested.part, vested.bite + 6]]);
  const plated = await bitten("Plated", 50);
  assert.deepEqual([await hurt(plated.id), await poisons(plated.id)], [[], []]);
});

test("M8: a fight that is set aside waits exactly as it is while another Scene is played", async () => {
  const { current } = await import("@/features/tabletop-battle/records"), { checkCloseout, held } = await import("@/features/tabletop-multiplayer/holds"), { readActivePoisons } = await import("@/features/poison/poison-service"), { randomUUID } = await import("node:crypto");
  await rows("update creature_attacks set damage='3', special_effect='' where creature_id=$1", [horse]);
  const pell = await character("Pell", "ann", { CON: 60 }), scout = await character("Scout", "bob", { CON: 60 }), guard = await character("Guard", "god", {}, true);
  await open(pell, scout); const road = table.scene;
  const crypt = await insert("campaign_session_scene", { campaign_id: campaign, session_id: table.session, title: "The crypt", sequence_number: 2, status: "active", started_at: new Date() });
  await start({ character: pell, side: "ally" }, { character: guard, side: "enemy" }, { creature: horse, side: "enemy" });
  const beast = who(await battle(), "Horse").id;
  await order({ op: "poison", actor: pell, name: "Venom", amount: 2, every: "combat-rounds", times: 3, first: "next-interval", location: 3, checked: true, reason: "Bitten" });
  await order({ op: "balance", actor: beast, value: 60, reason: "First" });
  await attack(beast, pell);
  const give = (action: object, as: { user?: string; player?: number } = {}) => executeCommand(as.user ?? "god", { ...table.at(), ...as.player && { player: as.player }, request: randomUUID(), action });
  const fight = (scene: number) => db.transaction(tx => current(tx, { ...table.at(), scene, user: "god" }, false, true));
  const say = async (op: "setAside" | "takeUp" | "step", scene: number, as?: { user: string; player: number }) => { table.scene = scene; return give({ kind: "battle", token: (await fight(scene))?.data.token, order: { op } }, as); };
  const moment = async () => { const { token, ...rest } = (await fight(road))!.data; return { ...rest, hurt: await hurt(pell), health: token && await rows("select character_id, local_state_json from campaign_session_encounter_participant where encounter_id=$1 order by character_id", [rest.encounter]),
    poisons: await db.transaction(tx => readActivePoisons(tx, rest.encounter, pell)) }; };
  const move = (character: number, from: number, destination: number) => { table.scene = from; return give({ kind: "transfer", character, destination, confirmed: "yes" }); };
  const { viewBattle } = await import("@/features/tabletop-battle/read");
  /** What one of them sees of fights from one Scene. */
  const look = (user: string, scene: number, player?: number) => db.transaction(async tx => {
    const view = await viewBattle(tx, await authorize(tx, { ...table.at(), scene, user, player }, player ? "player" : "owner"), player);
    return view && [view.kind, view.kind === "battle" && [view.aside, view.paused, view.participants.some(p => p.acts), !!view.setup], view.elsewhere.map(f => [f.where, f.title, f.round, f.aside])];
  }, { isolationLevel: "repeatable read", accessMode: "read only" });

  const before = await moment();
  await assert.rejects(move(scout, road, crypt), /on hold/);
  await assert.rejects(say("takeUp", road), /changed/);
  await assert.rejects(say("setAside", road, { user: "ann", player: pell }));
  await say("setAside", road);
  assert.deepEqual(await moment(), before);
  await assert.rejects(say("setAside", road), /changed/);
  await assert.rejects(say("step", road), /set aside/);
  // Its own people wait and may look at it. The G.O.D. finds it from the other Scene, and nobody else hears of it.
  assert.equal(await db.transaction(tx => held(tx, table.session, pell)), true);
  const waits = [true, true, false, false];
  assert.deepEqual([await look("god", road), await look("ann", road, pell), await look("god", crypt), await look("bob", road, scout)],
    [["battle", waits, []], ["battle", waits, []], ["setup", false, [["The yard", before.title, 1, true]]], ["waiting", false, []]]);
  await assert.rejects(move(pell, road, crypt), /set aside in this Scene/);
  await assert.rejects(db.transaction(tx => checkCloseout(tx, table.session)), /set aside/);

  // Whoever has no part in it goes on, in a fight of their own if it comes to that.
  await move(scout, road, crypt);
  table.scene = crypt;
  await assert.rejects(start({ character: scout, side: "ally" }, { character: guard, side: "enemy" }), /Guard is in a fight that is set aside/);
  await start({ character: scout, side: "ally" }, { creature: horse, side: "enemy" });
  for (let i = 0; i < 3; i++) await nextRound();
  assert.deepEqual(await moment(), before);
  await assert.rejects(say("takeUp", road), /Another fight goes on in The crypt/);
  // Either of the two can wait for the other.
  await say("setAside", crypt); await say("takeUp", road);
  assert.deepEqual(await moment(), before);
  assert.deepEqual([await look("god", crypt), await look("bob", crypt, scout)], [["battle", waits, [["The yard", before.title, 1, false]]], ["battle", waits, []]]);
  await say("setAside", road); await say("takeUp", crypt);
  await order({ op: "finish", reason: "Over" }); await order({ op: "reconcile", reason: "Over" });
  await say("takeUp", road);
  assert.deepEqual(await moment(), before);

  // From here it goes on: the kick that was on its way lands, and the venom does its next 2.
  await land(beast, pell);
  const kicked = (await health(pell)).state.totalDamage;
  await nextRound();
  assert.equal((await health(pell)).state.totalDamage, kicked + 2);
  await order({ op: "finish", reason: "Over" }); await order({ op: "reconcile", reason: "Over" });
  await db.transaction(tx => checkCloseout(tx, table.session));
});

test("M11: components only make a Spell cheaper, and it is cast without them too", async () => {
  await rewrite([{ quantity: 4 }], "Combat Round", 0, [{ ruleId: "component-requirement", quantity: 2, description: "Ash and lamp oil" }]);
  const { executeCharacterSpellCastInCallerTransaction, prepareCharacterSpellCastInTransaction } = await import("@/features/characters/character-spell-runtime-service");
  const mage = await caster("Mage", { spell: "Cinder Burst" }), target = await character("Target", "god", { CON: 60 }, true), patient = await character("Patient", "ann", { CON: 60 });
  const [{ allocation }] = await rows<{ allocation: number }>("select a.id allocation from campaign_character_skill_allocation a join skill s on s.id=a.skill_id where a.character_id=$1 and s.name='Cinder Burst'", [mage]);
  const request = (components?: number, groups: Record<string, number[]> = {}) => ({ casterCharacterId: mage, source: { kind: "catalog" as const, allocationId: allocation }, selections: { targetGroups: groups, applications: {} }, ...(components === undefined ? {} : { components }) });
  const plan = (components?: number) => db.transaction(tx => prepareCharacterSpellCastInTransaction(tx, request(components), "ann")).then(found => found.plan);
  const without = await plan(0), one = await plan(1), both = await plan(2), printed = await plan();
  assert.deepEqual([without.terms.components, without.componentsUsed, one.componentsUsed, printed.componentsUsed], [{ count: 2, about: "Ash and lamp oil" }, 0, 1, 2]);
  assert.ok(without.finalManaCost > one.finalManaCost && one.finalManaCost > both.finalManaCost && both.finalManaCost === printed.finalManaCost, String([without, one, both, printed].map(p => p.finalManaCost)));
  assert.deepEqual([without.issues, without.automaticEffects], [[], both.automaticEffects]);
  await assert.rejects(plan(3), /Use up to 2 components/);

  // On the sheet, and then in a fight.
  const spent = async () => (await rows<{ spent: number }>("select mana_spent spent from campaign_character_active_mana where character_id=$1", [mage]))[0]?.spent ?? 0;
  const groups = { [without.targetGroups[0].id]: [patient] }, done = await db.transaction(tx => executeCharacterSpellCastInCallerTransaction(tx, request(0, groups), "ann", true));
  assert.deepEqual([done.roll.succeeded, done.manaSpent, await spent()], [true, without.finalManaCost, without.finalManaCost]);
  await open(mage, target); await start({ character: mage, side: "ally" }, { character: target, side: "enemy" });
  await order({ op: "balance", actor: mage, value: 90, reason: "First" });
  const mana = (review: Awaited<ReturnType<typeof cast>>) => review.resources.find(({ name }) => name.endsWith("mana"))!.amount;
  await assert.rejects(cast(mage, "Cinder Burst", target, { components: 3 }), /Use up to 2 components/);
  const shown = await cast(mage, "Cinder Burst", target, { components: 1 });
  assert.deepEqual([shown.terms, mana(shown)], [{ components: { count: 2, about: "Ash and lamp oil" }, used: 1 }, one.finalManaCost]);
  await land(mage, target);
  assert.deepEqual([await spent(), (await lost(target))[0] > 0], [without.finalManaCost + one.finalManaCost, true]);
});

const held = async () => (await table.views()).map(view => view?.kind === "battle" ? view.held.map(({ label, when, controls }) => [label, when, controls]) : []);
const stored = async () => (await battle()).work.find(w => w.stage === "waiting");
test("M11: the caster of a delayed Spell sets its moment, changes it and withdraws it, and no Mana comes back", async () => {
  await rewrite([{ quantity: 4 }], "Combat Round", 0, [{ ruleId: "release-delayed" }]);
  const { dice } = await import("../fixtures/table.mjs"), { ordinary } = await import("@/features/tabletop-battle/state");
  const begin = async (delay?: { round: number; at?: number }, fails = false) => {
    const mage = await caster("Mage", { spell: "Cinder Burst" }), friend = await character("Friend", "bob", { CON: 60 }), foe = await character("Foe", "god", { CON: 60 }, true);
    await open(mage, friend, foe); await table.map({ [mage]: { x: 5, y: 5 }, [friend]: { x: 30, y: 30 } });
    await start({ character: mage, side: "ally" }, { character: friend, side: "ally" }, { character: foe, side: "enemy", at: { x: 11, y: 5 } });
    await order({ op: "balance", actor: mage, value: 90, reason: "First" });
    if (fails) { await order({ op: "affect", actor: mage, name: "Dazzled", what: "next:attack", amount: -50, lasts: "scene", reason: "Dust" }); dice.length = 0; dice.push(15); }
    const review = await cast(mage, "Cinder Burst", mage, { distance: undefined, areas: [{ at: { x: 11, y: 5 } }], delay });
    const mine = { id: mage, user: "ann" }, change = async (until: "now" | "withdraw" | { round: number; at?: number }, who: { id: number; user: string } | null = mine) =>
      order({ op: "delay", actor: mage, work: (await stored())!.id, until }, who ?? undefined);
    return { mage, friend, foe, review, mine, change, mana: async () => (await rows<{ spent: number }>("select mana_spent spent from campaign_character_active_mana where character_id=$1", [mage]))[0].spent };
  };
  await assert.rejects(begin({ round: 1 }), /still to come/);
  const { mage, friend, foe, review, change, mana } = await begin({ round: 2 });
  assert.deepEqual([review.delay, review.terms], [{ round: 2 }, { delayed: true }]);
  await land(mage, mage);
  const paid = await mana();
  assert.ok(paid > 0);
  // It is cast, and nobody is hurt. Only its caster and the G.O.D. know when it goes off.
  assert.deepEqual([await lost(foe), await held()], [[0], [[["Mage · Cinder Burst", "as Round 2 begins", false]], [["Mage · Cinder Burst", "as Round 2 begins", true]], []]]);
  const read = (await table.views()).map(view => /cast\. It goes off as Round 2 begins/.test(JSON.stringify(view?.kind === "battle" && view.events))), moments = JSON.stringify(await rows("select * from tabletop_moment where session_id=$1", [table.session]));
  assert.deepEqual([read, /goes off/.test(moments)], [[true, true, false], false]);
  await assert.rejects(change({ round: 3 }, { id: friend, user: "bob" }));
  await assert.rejects(change({ round: 3 }, null), /belongs to the Player/);
  await assert.rejects(change({ round: 1, at: 1000 }), /still to come/);
  await change({ round: 3, at: 5 });
  assert.equal((await held())[1][0][1], "in Round 3, at Initiative 5");
  await nextRound(); await nextRound();
  assert.deepEqual([(await battle()).engine.runtime.roundNumber, await lost(foe)], [3, [0]]);
  // Its caster is paralyzed and can't change it any more, but it still goes off, at whoever stands there by then.
  await order({ op: "freeze", actor: mage, aware: true, reason: "Held fast" });
  await assert.rejects(change("withdraw"), /can't change a Spell now/);
  for (let i = 0; i < 20 && await stored(); i++) {
    const idle = ordinary(await battle())[0];
    if (idle) await order({ op: "choose", actor: idle, pick: { source: "hold" } }, idle === friend ? { id: friend, user: "bob" } : undefined);
    else await order({ op: "step" });
  }
  assert.equal((await battle()).engine.runtime.timelineInitiative, 5);
  assert.ok((await log()).includes("Mage · Cinder Burst · goes off"));
  await order({ op: "resolve" });
  assert.deepEqual([await lost(friend), await mana(), await held()], [[0], paid, [[], [], []]]);
  assert.ok((await lost(foe))[0] > 0);

  // Withdrawn: it never goes off, and the Mana is gone.
  const second = await begin({ round: 2 });
  await land(second.mage, second.mage);
  const spent = await second.mana();
  await second.change("withdraw");
  await nextRound();
  assert.deepEqual([await lost(second.foe), await second.mana(), await held()], [[0], spent, [[], [], []]]);

  // Let go at once, and one that failed never waits at all.
  const third = await begin({ round: 9 });
  await land(third.mage, third.mage);
  await third.change("now");
  await order({ op: "resolve" });
  assert.ok((await lost(third.foe))[0] > 0);
  const missed = await begin({ round: 2 }, true);
  await land(missed.mage, missed.mage);
  assert.deepEqual([await lost(missed.foe), await held(), await stored()], [[0], [[], [], []], undefined]);

  // The caster is knocked out: the G.O.D. says whether it goes off. After the fight, what still waits has to be settled first.
  const last = await begin({ round: 3 });
  await land(last.mage, last.mage);
  await order({ op: "finish", reason: "Over" });
  await assert.rejects(order({ op: "reconcile", reason: "Over" }), /still waits to go off/);
  await last.change("now", null);
  await order({ op: "resolve" });
  assert.ok((await lost(last.foe))[0] > 0);
  await order({ op: "reconcile", reason: "Over" });
  await rewrite([{ quantity: 4 }], "Combat Round");
  await assert.rejects(begin({ round: 2 }), /no Release \(Delayed\)/);
});

test("M11: a delayed Spell takes its caster's hit points when it is cast, and acts each Round from its own moment on", async () => {
  await rewrite([{ quantity: 4, description: "Each Round: everyone in the area" }], "2 Combat Rounds", 0, [{ ruleId: "release-delayed" }]);
  const { readActiveManaInTransaction, spendActiveManaInTransaction } = await import("@/features/active-state/active-mana-service");
  const mage = await caster("Mage", { spell: "Cinder Burst" }), foe = await character("Foe", "god", { CON: 60 }, true);
  const { pools: [{ currentMana }] } = await db.transaction(tx => readActiveManaInTransaction(tx, mage));
  await db.transaction(tx => spendActiveManaInTransaction(tx, { characterId: mage, system: "Spellcraft", amount: currentMana - 1 }));
  await open(mage, foe); await start({ character: mage, side: "ally" }, { character: foe, side: "enemy" });
  await order({ op: "balance", actor: mage, value: 90, reason: "First" });
  const { life } = await cast(mage, "Cinder Burst", foe, { delay: { round: 2 }, risk: true });
  await land(mage, foe);
  const given = async () => (await rows<{ burned: number }>("select burned_hp burned from campaign_character_active_health where character_id=$1", [mage]))[0]?.burned ?? 0;
  assert.ok(life!.hitPoints > 0);
  assert.deepEqual([await given(), await lost(foe)], [life!.hitPoints, [0]]);
  const hurt: number[] = [];
  for (const left of ["1 more Round", undefined]) {
    await nextRound();
    const due = (await battle()).work.find(w => w.stage === "released" && !w.settled)!;
    await order({ op: "resolve", areas: [{ work: due.id, groups: [[foe]] }] });
    // Without a map the G.O.D. confirms the range once, when it first goes off.
    if (left) await order({ op: "ruleEffect", work: due.id, decision: "approve", reason: "Close enough" });
    hurt.push(...await lost(foe));
    assert.equal((await going())[0][0]?.[1], left ?? "this is its last Round");
  }
  await nextRound();
  assert.deepEqual([await given(), await going(), await lost(foe), hurt[1] > hurt[0] && hurt[0] > 0], [life!.hitPoints, [[], []], [hurt[1]], true]);
});

test("M11: a Spell with Backlash that fails hits its caster with its own damage, in a fight and on the sheet", async () => {
  await rewrite([{ quantity: 4 }, { quantity: 1 }], "Combat Round", 0, [{ ruleId: "backlash-risk" }]);
  const { dice } = await import("../fixtures/table.mjs"), { executeCharacterSpellCastInCallerTransaction, prepareCharacterSpellCastInTransaction } = await import("@/features/characters/character-spell-runtime-service");
  const begin = async (roll: number) => {
    const mage = await caster("Mage", { spell: "Cinder Burst" }), foe = await character("Foe", "god", { CON: 60 }, true);
    await rows("update campaign_character_attribute set value=60 where character_id=$1 and attribute_key='CON'", [mage]);
    await open(mage, foe); await start({ character: mage, side: "ally" }, { character: foe, side: "enemy" });
    await order({ op: "balance", actor: mage, value: 90, reason: "First" });
    await order({ op: "affect", actor: mage, name: "Dazzled", what: "next:attack", amount: -50, lasts: "scene", reason: "Dust" }); dice.length = 0; dice.push(roll);
    const review = await cast(mage, "Cinder Burst", foe); await land(mage, foe); dice.length = 0;
    return { mage, foe, review };
  };
  const works = await begin(95), fails = await begin(15);
  assert.deepEqual([fails.review.backlash, await lost(works.mage)], [[4, 1], [0]]);
  assert.ok((await lost(works.foe))[0] > 5);
  assert.deepEqual(await lost(fails.mage, fails.foe), [5, 0]);
  assert.ok((await log()).includes("Mage · Cinder Burst · failed, and struck back at its caster"));

  // On the sheet: the roll fails, and it doesn't reach the one it was cast at.
  const mage = await caster("Mage", { spell: "Cinder Burst" }), friend = await character("Friend", "ann", { CON: 60 });
  const [{ allocation }] = await rows<{ allocation: number }>("select a.id allocation from campaign_character_skill_allocation a join skill s on s.id=a.skill_id where a.character_id=$1 and s.name='Cinder Burst'", [mage]);
  const request = (groups: Record<string, number[]> = {}) => ({ casterCharacterId: mage, source: { kind: "catalog" as const, allocationId: allocation }, selections: { targetGroups: groups, applications: {} } });
  const { plan } = await db.transaction(tx => prepareCharacterSpellCastInTransaction(tx, request(), "ann"));
  assert.equal(plan.backlash?.length, 2);
  dice.push(1);
  const done = await db.transaction(tx => executeCharacterSpellCastInCallerTransaction(tx, request({ [plan.targetGroups[0].id]: [friend] }), "ann", true));
  assert.deepEqual([done.roll.succeeded, done.backlash, done.automaticEffects.map(e => e.targetCharacterId), await lost(mage, friend)], [false, true, [mage, mage], [5, 0]]);
});

test("A Spell that hurts the full body reaches every part once, costs double, and strikes back the same way", async () => {
  const { dice } = await import("../fixtures/table.mjs"), { executeCharacterSpellCastInCallerTransaction, prepareCharacterSpellCastInTransaction } = await import("@/features/characters/character-spell-runtime-service");
  const begin = async (roll: number, fullBody?: true) => {
    await rewrite([{ quantity: 3, ...fullBody ? { fullBody } : {} }], "Combat Round", 0, [{ ruleId: "backlash-risk" }]);
    const mage = await caster("Mage", { spell: "Cinder Burst" }), foe = await character("Foe", "god", { CON: 60 }, true);
    await rows("update campaign_character_attribute set value=60 where character_id=$1 and attribute_key='CON'", [mage]);
    await open(mage, foe); await start({ character: mage, side: "ally" }, { character: foe, side: "enemy" });
    await order({ op: "balance", actor: mage, value: 90, reason: "First" });
    await order({ op: "affect", actor: mage, name: "Dazzled", what: "next:attack", amount: -50, lasts: "scene", reason: "Dust" }); dice.length = 0; dice.push(roll);
    const review = await cast(mage, "Cinder Burst", foe); await land(mage, foe); dice.length = 0;
    return { mage, foe, review, mana: review.resources.find(({ name }) => name.endsWith("mana"))!.amount };
  };
  const one = await begin(95), whole = await begin(95, true);
  // Three points of damage cost 7 Mana, and 7 more for the full body. The caster's level lowers the whole Spell.
  assert.ok(Number(whole.mana) > Number(one.mana)); assert.deepEqual(whole.review.effects, ["Base damage 3 to every part of the body"]);
  const [[, amount], ...others] = await hurt(one.foe);
  assert.deepEqual(others, []); assert.ok(Number(amount) >= 3);
  assert.deepEqual(Object.fromEntries(await hurt(whole.foe)), Object.fromEntries(["Head", "Left Arm", "Right Arm", "Torso", "Left Leg", "Right Leg"].map(name => [name, amount])));
  assert.deepEqual(await lost(whole.foe), [6 * Number(amount)]);

  const back = await begin(15, true);
  assert.deepEqual([back.review.backlash, await lost(back.mage, back.foe), (await hurt(back.mage)).map(([, taken]) => taken)], [[3], [18, 0], [3, 3, 3, 3, 3, 3]]);

  // On the sheet as well.
  const mage = await caster("Mage", { spell: "Cinder Burst" }), friend = await character("Friend", "ann", { CON: 60 });
  const [{ allocation }] = await rows<{ allocation: number }>("select a.id allocation from campaign_character_skill_allocation a join skill s on s.id=a.skill_id where a.character_id=$1 and s.name='Cinder Burst'", [mage]);
  const request = (groups: Record<string, number[]> = {}) => ({ casterCharacterId: mage, source: { kind: "catalog" as const, allocationId: allocation }, selections: { targetGroups: groups, applications: {} } });
  const { plan } = await db.transaction(tx => prepareCharacterSpellCastInTransaction(tx, request(), "ann"));
  dice.push(95);
  await db.transaction(tx => executeCharacterSpellCastInCallerTransaction(tx, request({ [plan.targetGroups[0].id]: [friend] }), "ann", true));
  const even = (await hurt(friend)).map(([, taken]) => taken);
  assert.deepEqual([even.length, new Set(even).size], [6, 1]);
});

test("M11: when a Spell without damage strikes back, the G.O.D. says what it does to its caster", async () => {
  await rewrite([{ ruleId: "healing", damageType: undefined, quantity: 2 }], "Combat Round", 0, [{ ruleId: "backlash-risk" }]);
  const { dice } = await import("../fixtures/table.mjs"), { readActiveManaInTransaction } = await import("@/features/active-state/active-mana-service");
  const mage = await caster("Mage", { spell: "Cinder Burst" }), friend = await character("Friend", "bob");
  await open(mage, friend); await start({ character: mage, side: "ally" }, { character: friend, side: "ally" });
  await order({ op: "balance", actor: mage, value: 90, reason: "First" });
  await order({ op: "affect", actor: mage, name: "Dazzled", what: "next:attack", amount: -50, lasts: "scene", reason: "Dust" }); dice.length = 0; dice.push(15);
  const review = await cast(mage, "Cinder Burst", friend);
  for (let i = 0; i < 20 && !(await battle()).work.find(w => w.plan); i++) {
    const b = await battle(), { ordinary, unresolved, landingAreas } = await import("@/features/tabletop-battle/state"), idle = ordinary(b)[0], due = unresolved(b)[0];
    if (due) await order({ op: "resolve", areas: [{ work: due.id, groups: landingAreas(b, due).map(() => [friend]) }] });
    else if (idle) await order({ op: "choose", actor: idle, pick: { source: "hold" } }, { id: idle, user: "bob" });
    else await order({ op: "step" });
  }
  const [{ work, effects }] = await seen((tx, _, b) => decisions(tx, b)), strike = effects.find(e => e.backlash)!;
  assert.deepEqual([review.backlash, strike.target, strike.waiting, strike.manual?.name], [[], mage, true, "Backlash"]);
  const answer = { op: "backlash" as const, work, effect: strike.id, mana: true, out: true, other: "Their hair turns white", reason: "The dust took the words" };
  await assert.rejects(order({ ...answer, mana: false, out: false, other: "" }), /Say what it does/);
  await assert.rejects(order(answer, { id: mage, user: "ann" }));
  await order(answer);
  const { pools } = await db.transaction(tx => readActiveManaInTransaction(tx, mage)), fallen = (await battle()).actors.find(a => a.id === mage)!;
  assert.deepEqual([pools.map(p => p.currentMana), fallen.unable, (await battle()).work.find(w => w.id === work)!.settled], [[0], "incapacitated", true]);
  assert.ok((await log()).includes("Mage · Backlash: their Mana is gone, they pass out, Their hair turns white."));
});

test("M11: the G.O.D. decides what the surroundings do to a Spell, and it is logged", async () => {
  const { dice } = await import("../fixtures/table.mjs"), { proposal } = await import("@/features/tabletop-battle/automation"), { unresolved, ordinary, landingAreas } = await import("@/features/tabletop-battle/state");
  const begin = async (fails = false) => {
    const mage = await caster("Mage", { spell: "Cinder Burst" }), foe = await character("Foe", "god", { CON: 60 }, true);
    await open(mage, foe); await start({ character: mage, side: "ally" }, { character: foe, side: "enemy" });
    await order({ op: "balance", actor: mage, value: 90, reason: "First" });
    if (fails) { await order({ op: "affect", actor: mage, name: "Dazzled", what: "next:attack", amount: -50, lasts: "scene", reason: "Dust" }); dice.length = 0; dice.push(15); }
    const review = await cast(mage, "Cinder Burst", foe);
    for (let i = 0; i < 30 && !unresolved(await battle()).length; i++) {
      const idle = ordinary(await battle())[0];
      if (idle) await order({ op: "choose", actor: idle, pick: { source: "hold" } }); else await order({ op: "step" });
    }
    const work = unresolved(await battle())[0];
    const resolve = async (said?: { percent: number; reason: string }) => {
      await order({ op: "resolve", areas: [{ work: work.id, groups: landingAreas(await battle(), work).map(() => [foe]) }], ...said && { surroundings: [{ work: work.id, ...said }] } });
      const { plan, settled } = (await battle()).work.find(w => w.id === work.id)!;
      if (plan && !settled) await order({ op: "ruleEffect", work: work.id, decision: "approve", reason: "Close enough" });
    };
    const spent = async () => (await rows<{ spent: number }>("select mana_spent spent from campaign_character_active_mana where character_id=$1", [mage]))[0].spent;
    return { mage, foe, review, resolve, spent, asks: async () => (await seen((tx, _, b) => decisions(tx, b)))[0].surroundings };
  };
  await rewrite([{ quantity: 10, description: "Each Round: everyone in the area" }], "2 Combat Rounds", 0, [{ ruleId: "environmental-dependency", description: "Weaker in water" }]);
  const wet = await begin();
  assert.deepEqual([wet.review.terms, await wet.asks()], [{ surroundings: { about: "Weaker in water" } }, { about: "Weaker in water", now: undefined, asks: true }]);
  const { revision } = (await db.transaction(async tx => (await import("@/features/tabletop-battle/records")).current(tx, { ...table.at(), user: "god" })))!;
  await seen(async (_tx, _c, b) => { for (const w of b.work) for (const g of w.review?.areas ?? []) g.spot = { at: { x: 1, y: 1 } }; assert.match(JSON.stringify(await proposal(_tx, _c, b, revision)), /Say what the surroundings do/); });
  await assert.rejects(wet.resolve(), /Say what the surroundings do to Cinder Burst first/);
  await assert.rejects(wet.resolve({ percent: 50, reason: "" }), /Say what in the surroundings changes/);
  await wet.resolve({ percent: 50, reason: "They stand in the river" });
  const [half] = await lost(wet.foe);
  assert.ok((await log()).includes("Mage · Cinder Burst · The surroundings make it 50% as strong. They stand in the river"));
  // In its next Round they still do.
  await nextRound();
  assert.deepEqual(await wet.asks(), { about: "Weaker in water", now: { percent: 50, reason: "They stand in the river" }, asks: false });
  await wet.resolve();
  assert.deepEqual(await lost(wet.foe), [half * 2]);

  // Any other Spell can be changed by the place too, and nothing gives the Mana back.
  await rewrite([{ quantity: 10 }], "Combat Round");
  const plain = await begin();
  assert.deepEqual(await plain.asks(), { about: undefined, now: undefined, asks: false });
  await plain.resolve();
  const [full] = await lost(plain.foe);
  assert.equal(half, Math.round(full / 2));
  const stopped = await begin();
  await stopped.resolve({ percent: 0, reason: "No fire burns down here" });
  assert.deepEqual([await lost(stopped.foe), await stopped.spent() > 0], [[0], true]);

  // One that failed has nothing for the place to change.
  await rewrite([{ quantity: 10 }], "Combat Round", 0, [{ ruleId: "environmental-dependency", description: "Weaker in water" }]);
  const missed = await begin(true);
  assert.equal(await missed.asks(), undefined);
  await missed.resolve();
  assert.deepEqual(await lost(missed.foe), [0]);
});

test("Hurt without an attack: a fall and a fire take what their protection lets through, and Health that gives out counts", async () => {
  const { setStackEquipmentStateInTransaction } = await import("@/features/items/equipment-state-service"), { readWounds } = await import("@/features/tabletop-battle/wounds");
  const id = await character("Climber", "ann"), [{ id: vest }] = await rows<{ id: number }>("select i.id from items i join armor_profiles a on a.item_id=i.id where a.coverage='Torso' order by i.id limit 1");
  await rows("delete from item_armor_damage_modifiers where item_id=$1", [vest]); await rows("update armor_profiles set base_soak=1 where item_id=$1", [vest]);
  await insert("item_armor_damage_modifiers", { item_id: vest, damage_type: "Fire", modifier: 1, sort_order: 0 });
  await insert("campaign_character_item", { character_id: id, item_id: vest, quantity: 1, unit_cost_credits: 1 });
  await db.transaction(tx => setStackEquipmentStateInTransaction(tx, { characterId: id, itemId: vest, state: "worn", quantity: 1 }));
  await open(id); await start({ character: id, side: "ally" }, { creature: horse, side: "enemy" });
  const beast = who(await battle(), "Horse").id, wounds = (of: number) => seen((tx, c, b) => readWounds(tx, c, b, of));
  const falls = { op: "injure" as const, actor: id, name: "Falls off the wall", amount: 3, type: "Blunt" as const, protected: true, reason: "The ladder broke" };
  await assert.rejects(order(falls, { id, user: "ann" }));
  await assert.rejects(order({ ...falls, type: undefined }), /Choose the kind first/);
  // The armor leaves one place of the torso open, so the G.O.D. says what gets through there.
  await assert.rejects(order(falls), /covers only some of this part of Climber: Torso\. Say how much gets through there/);
  await order({ ...falls, partly: 2 });
  assert.deepEqual(Object.fromEntries(await hurt(id)), { Head: 3, "Left Arm": 3, "Right Arm": 3, Torso: 2, "Left Leg": 3, "Right Leg": 3 });
  assert.equal((await health(id)).state.totalDamage, 17);
  // Against fire the armor is worth 1 more, and where nothing protects them they take it all.
  const torso = (await wounds(id)).places.find(({ name }) => name !== "Head" && name === "Chest") ?? (await wounds(id)).places.find(({ name }) => /Torso|Chest|Stomach/.test(name))!;
  await order({ ...falls, name: "Burns", type: "Fire", amount: 4, location: torso.number });
  assert.equal(Object.fromEntries(await hurt(id)).Torso, 4);
  await order({ ...falls, name: "Burns", type: "Fire", amount: 1, location: torso.number, protected: false });
  assert.equal(Object.fromEntries(await hurt(id)).Torso, 5);
  await order({ ...falls, name: "Burns", type: "Fire", amount: 2, location: torso.number });
  assert.equal(Object.fromEntries(await hurt(id)).Torso, 5);
  const said = await log();
  assert.ok(said.includes("Climber · Burns · nothing gets through.") && said.some(line => line.startsWith("Climber · Falls off the wall · ") && line.includes("Torso 2")), JSON.stringify(said));
  // A head with nothing left knocks them out, whatever did it.
  const head = (await wounds(id)).places.find(({ name }) => name === "Head")!;
  await order({ ...falls, name: "A beam comes down", amount: 2, location: head.number });
  assert.deepEqual(await unable(id), ["incapacitated"]);

  // The Horse has no sheet. Its Health is read and given back here, in any way the G.O.D. likes.
  await order({ ...falls, actor: beast, amount: 5 });
  const after = await wounds(beast), parts = after.parts.filter(({ damage }) => damage > 0);
  assert.ok(parts.length > 1 && parts.every(({ damage }) => damage === 5) && after.damage === 5 * parts.length);
  await order({ op: "mend", actor: beast, amount: 2, way: "full-body", reason: "Not so bad" });
  assert.deepEqual((await wounds(beast)).parts.filter(({ damage }) => damage > 0).map(({ damage }) => damage), parts.map(() => 3));
  await order({ op: "mend", actor: beast, amount: 3, way: "part", part: parts[1].key, reason: "Nor this" });
  assert.equal((await wounds(beast)).damage, 3 * (parts.length - 1));
  await order({ op: "mend", actor: beast, amount: 4, way: "moves-on", reason: "Nor these" });
  assert.equal((await wounds(beast)).damage, 3 * (parts.length - 1) - 4);
  await order({ op: "pause", paused: true });
  await order({ op: "mend", actor: beast, way: "full-body", reason: "It never fell" });
  assert.equal((await wounds(beast)).damage, 0);
  await assert.rejects(order({ op: "mend", actor: beast, way: "full-body", reason: "Again" }), /isn't hurt/);
  await order({ op: "pause", paused: false });
  // Health doesn't bring anyone back from the dead.
  await order({ ...falls, actor: beast, amount: 500 });
  assert.deepEqual(await unable(beast), ["dead"]);
  await assert.rejects(order({ ...falls, actor: beast }), /already dead/);
  await order({ op: "mend", actor: beast, way: "full-body", reason: "For its skin" });
  assert.deepEqual(await unable(beast), ["dead"]);
  assert.ok((await log()).includes("Horse 1 · All their Health back. They are still dead."));
});

// Whole fights at the live table against a disposable database: what the server
// decides, not what a screen shows. The rulings are in docs/rules.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { dice, horse, human, initiative, openTable, slime, who } from "../fixtures/table.mjs";

const table = await openTable("fights"), { battle, campaign, cast, caster, character, db, headOf, hazard, health, insert, lands, log, open, order, pool, rows, seen, start, strike } = table;
const { applyLocalizedDamageInTransaction } = await import("@/features/active-state/active-health-service");
const { resolveCreatureTotalMaximumHp, resolveEffectiveCreatureStatistics } = await import("@/features/creatures/creature-size-rules");
const { createCreatureNpcInTransaction, readCreatureNpcTemplateInTransaction } = await import("@/features/creatures/creature-npc-constructor-service");
const { issueCalledCheckInTransaction } = await import("@/features/tabletop-operations/called-check-service");
const { ordinary } = await import("@/features/tabletop-battle/state"), { windows } = await import("@/features/tabletop-battle/response"), { decisions } = await import("@/features/tabletop-battle/resolve");
type CreatureDraft = import("@/features/creatures/models").CreatureDraft;
type Battle = import("@/features/tabletop-battle/state").Battle;

let ann = 0, bob = 0, guard = 0;
before(async () => { ann = await character("Ann", "ann"); bob = await character("Bob", "bob"); guard = await character("Guard", "god", {}, true); });
after(() => pool.end());

test("someone who arrives with a ruined head cannot act", async () => {
  const hurt = await character("Hurt", "ann"), dead = await character("Dead", "bob");
  await open(ann, hurt, dead);
  const head = await headOf(hurt), location = (await health(hurt)).anatomy.hitLocations.find(l => l.poolKey === head.key)!.result;
  await db.transaction(async tx => {
    await applyLocalizedDamageInTransaction(tx, { characterId: hurt, amount: head.maximumHp!, hitLocationNumber: location }, "race");
    await applyLocalizedDamageInTransaction(tx, { characterId: dead, amount: head.maximumHp! + 1, hitLocationNumber: location }, "race");
  });
  await start(ann, hurt, dead);
  const b = await battle();
  assert.deepEqual(b.actors.map(a => a.unable), [undefined, "incapacitated", "dead"]);
  assert.equal(initiative(b, hurt).currentInitiative, 0);
  assert.equal(initiative(b, ann).currentInitiative, 18);
  assert.deepEqual((await log()).filter(line => /Hurt|Dead/.test(line)), ["Hurt · incapacitated", "Dead · dead"]);
  await assert.rejects(order({ op: "choose", actor: dead, pick: { source: "hold" } }, { id: dead, user: "bob" }));
});

test("a trap in the middle of a fight knocks someone out, and a worse one kills", async () => {
  const caught = await character("Caught", "bob");
  await open(ann, caught);
  await start(ann, caught);
  const head = await headOf(caught), location = (await health(caught)).anatomy.hitLocations.find(l => l.poolKey === head.key)!.result;
  const add = (damage: number) => hazard({ op: "add", kind: "Trap", name: "Falling stone", publicName: "Stone", detail: "It falls", reason: "Test", trigger: "manual", once: false,
    hidden: false, stop: false, blocked: false, reveal: true, damage, location, automatic: [] });
  const drop = async () => {
    const [{ stone }] = await rows<{ stone: { id: string; version: number } }>("select details->'hazards'->-1 stone from tabletop_map_state where session_id=$1 and details ? 'hazards' order by id desc limit 1", [table.session]);
    await hazard({ op: "manage", id: stone.id, version: stone.version, decision: "Trigger", character: caught, reason: "It gives way" });
  };
  await add(head.maximumHp!); await drop();
  assert.equal(who(await battle(), "Caught").unable, "incapacitated");
  await add(1); await drop();
  assert.equal(who(await battle(), "Caught").unable, "dead");
  assert.deepEqual((await log()).filter(line => line.startsWith("Caught")), ["Caught · incapacitated", "Caught · dead"]);
});

test("damage to the whole body counts in every part, whatever caused it", async () => {
  const worn = await character("Worn", "bob");
  await open(worn);
  await start(worn);
  // Gas fills the yard every Round. Nobody swung at anyone, and no part was chosen.
  const head = (await headOf(worn)).maximumHp!;
  await hazard({ op: "add", kind: "Gas", name: "Bad air", publicName: "Gas", detail: "It burns", reason: "Test", trigger: "round", once: false,
    hidden: false, stop: false, blocked: false, reveal: true, damage: 1, automatic: [] });
  for (let round = 1; round <= head + 1; round++) {
    if (round <= head) await order({ op: "choose", actor: worn, pick: { source: "pass" } }, { id: worn, user: "bob" });
    await order({ op: "round" });
    // The head is the smallest part, so it gives out first even though the whole body is far from done.
    assert.equal(who(await battle(), "Worn").unable, round < head ? undefined : round === head ? "incapacitated" : "dead", "Round " + round);
  }
  assert.ok((await health(worn)).view.totalDamage < (await health(worn)).anatomy.totalMaximumHp!);
});

test("what an earlier G.O.D. left behind does nothing, and doesn't stop the fight", async () => {
  const calm = await character("Calm", "bob");
  await open(calm);
  await start(calm);
  await hazard({ op: "add", kind: "Gas", name: "Old air", publicName: "Gas", detail: "It burns", reason: "Test", trigger: "round", once: false,
    hidden: false, stop: false, blocked: false, reveal: true, damage: 1, automatic: [] });
  const round = async () => { await order({ op: "choose", actor: calm, pick: { source: "pass" } }, { id: calm, user: "bob" }); await order({ op: "round" }); return (await health(calm)).view.totalDamage; };
  const hurt = await round();
  assert.ok(hurt > 0, "the gas works while its own G.O.D. runs the Campaign");
  // The Campaign changes hands: the gas still says who placed it.
  await rows("update tabletop_map_state set details=jsonb_set(details, '{hazards,-1,by}', '\"ann\"') where session_id=$1 and details ? 'hazards'", [table.session]);
  assert.equal(await round(), hurt);
});

test("someone who left cannot be hit until the G.O.D. says so", async () => {
  for (const lands of [false, true]) {
    const target = await character("Target", "bob");
    await open(ann, target);
    await start(ann, target, { creature: horse });
    let b = await battle();
    const beast = b.actors.find(a => a.id < 0)!.id;
    const turnOf = async (id: number) => { for (let i = 0; i < 20; i++) {
      b = await battle();
      const next = b.engine.participants.filter(p => p.participationStatus === "active" && !b.engine.pendingActions.some(a => a.actorCharacterId === p.characterId && a.status === "active")).sort((x, y) => y.currentInitiative - x.currentInitiative);
      if (next[0]?.characterId === id && next[0].currentInitiative === b.engine.runtime.timelineInitiative) return;
      const first = next.find(p => p.currentInitiative === b.engine.runtime.timelineInitiative);
      if (first) await order({ op: "choose", actor: first.characterId, pick: { source: "hold" } }, first.characterId > 0 ? { id: first.characterId, user: first.characterId === ann ? "ann" : "bob" } : undefined);
      else await order({ op: "step" });
    } };
    await turnOf(beast);
    await order(await strike(beast, target));
    // The kick has begun. Bob's Character slips away before it arrives, even with a defense still open.
    await order({ op: "leave", actor: target, reason: "Dives through the gate" });
    b = await battle();
    assert.equal(who(b, "Target").absent, true);
    for (let i = 0; i < 20; i++) {
      for (const w of await seen((tx, c, b) => windows(tx, b, c))) await order({ op: "awareness", opportunity: w.id, allow: false, reason: "Too far away" });
      if ((await seen((tx, _, b) => decisions(tx, b))).length) break;
      await order({ op: "step" });
    }
    const [waiting] = await seen((tx, _, b) => decisions(tx, b));
    assert.deepEqual(waiting.away, [{ id: target, name: "Target" }]);
    await assert.rejects(order({ op: "resolve" }), /targets who left/);
    await order({ op: "ruleAway", work: waiting.work, target, lands, reason: lands ? "The gate was too slow" : "Already gone" });
    await order({ op: "resolve" });
    if (lands) {
      // The official Horse has no written damage for its kick, so the G.O.D. gives it, as for anyone still here.
      const [{ effects: [hit] }] = await seen((tx, _, b) => decisions(tx, b));
      assert.deepEqual([hit.target, hit.status], [target, "requires-god-ruling"]);
      await assert.rejects(order({ op: "ruleEffect", work: waiting.work, decision: "approve", reason: "Agreed" }), /Decide the hit on Target first/);
      await order({ op: "ruleHit", work: waiting.work, effect: hit.id, location: hit.location!, damage: 3, defeated: false, reason: "A glancing kick" });
      await order({ op: "ruleEffect", work: waiting.work, decision: "approve", reason: "Agreed" });
    }
    assert.equal((await health(target)).view.totalDamage, lands ? 3 : 0);
    assert.deepEqual(await seen((tx, _, b) => decisions(tx, b)), []);
  }
});

test("someone may leave while others are still choosing, or while they cannot act", async () => {
  const quick = await character("Quick", "bob"), slow = await character("Slow", "ann");
  await open(ann, quick, slow, guard);
  await start(ann, quick, slow, guard);
  // All four choose at 18. Two have chosen when the third is taken out of the fight.
  await order({ op: "choose", actor: ann, pick: { source: "hold" } }, { id: ann, user: "ann" });
  await order({ op: "choose", actor: guard, pick: { source: "Grapple", target: quick } });
  await order({ op: "choose", actor: slow, pick: { source: "hold" } }, { id: slow, user: "ann" });
  assert.equal((await battle()).sealed.length, 3);
  await order({ op: "leave", actor: quick, reason: "Carried off" });
  let b = await battle();
  // The guard's target is gone, so the guard chooses again. Nothing was spent and the others stay sealed.
  assert.deepEqual(b.sealed.map(s => s.actor), [ann, slow]);
  assert.equal(initiative(b, guard).currentInitiative, 18);
  await order({ op: "leave", actor: guard, reason: "Gives chase" });
  b = await battle();
  assert.deepEqual([b.sealed.length, initiative(b, ann).participationStatus, initiative(b, slow).participationStatus], [0, "holding", "holding"]);
  // Paralysis does not stop someone being carried away, and it is still there when they come back.
  await order({ op: "freeze", actor: slow, aware: false, reason: "Venom" });
  await order({ op: "leave", actor: slow, reason: "Dragged clear" });
  await order({ op: "return", actor: slow, reason: "Brought back" });
  b = await battle();
  assert.equal(who(b, "Slow").absent, undefined);
  assert.equal(initiative(b, slow).participationStatus, "suspended");
});

test("a Creature that is all one part drops at 0 and dies at -1", async () => {
  await open(ann);
  await start({ creature: slime });
  const id = (await battle()).actors.find(a => a.id < 0)!.id;
  const [{ body }] = await rows<{ body: CreatureDraft }>("select creature_snapshot_json body from campaign_session_encounter_participant where character_id=$1 order by encounter_id desc limit 1", [id]);
  const total = resolveCreatureTotalMaximumHp(body)!;
  const spill = async (damage: number) => {
    await hazard({ op: "add", kind: "Trap", name: "Salt", publicName: "Salt", detail: "It hisses", reason: "Test", trigger: "round", once: true,
      hidden: false, stop: false, blocked: false, reveal: true, damage, automatic: [] });
    if (!who(await battle(), "Slime").unable) await order({ op: "choose", actor: id, pick: { source: "pass" } });
    await order({ op: "round" });
    return who(await battle(), "Slime").unable;
  };
  assert.equal(await spill(total - 1), undefined);
  assert.equal(await spill(1), "incapacitated");
  assert.equal(await spill(1), "dead");
});

test("someone who arrives late with more Initiative and someone already there may choose in either order", async () => {
  for (const lateFirst of [true, false]) {
    await open(ann, bob);
    await start(ann, bob);
    await order({ op: "join", people: [{ creature: horse, side: "enemy", hidden: false, width: 1, height: 1 }], nextRound: false, reason: "It bolts through the gate" });
    const b = await battle(), late = b.actors.find(a => a.id < 0)!.id;
    assert.ok(initiative(b, late).currentInitiative > b.engine.runtime.timelineInitiative, "It should arrive with more Initiative than the clock");
    const theirs = async () => order(await strike(late, ann));
    const ours = async () => { for (const [id, user] of [[ann, "ann"], [bob, "bob"]] as const) await order({ op: "choose", actor: id, pick: { source: "hold" } }, { id, user }); };
    for (const choice of lateFirst ? [theirs, ours] : [ours, theirs]) await choice();
    const { engine, sealed } = await battle();
    assert.equal(sealed.length, 0);
    assert.deepEqual([ann, bob].map(id => initiative({ engine } as Battle, id).participationStatus), ["holding", "holding"]);
    assert.ok(engine.pendingActions.some(a => a.actorCharacterId === late && a.status === "active"));
  }
});

test("several arrive at once: the G.O.D. places the first, and the rest stand around it", async () => {
  const sentry = await character("Sentry", "god", {}, true), wave = (quantity: number, more: object = {}) => Array.from({ length: quantity }, (_, i) =>
    ({ creature: horse, side: "enemy" as const, hidden: false, width: 1, height: 1, ...i ? {} : more }));
  await open(ann, bob, sentry);
  const details = { creature: horse, quantity: 3, characters: [sentry], encounter: 1 };
  await insert("tabletop_preparation", { campaign_id: campaign, session_id: table.session, scene_id: table.scene, actor: "god", kind: "reinforcement", title: "Second wave", body: "", instructions: "", details });
  await insert("creature_movement", { creature_id: slime, movement_mode: "Fly", movement_value: 4, sort_order: 9 });
  await start(ann, bob);
  const view = (await table.views())[0]; assert.ok(view?.kind === "battle");
  // Whoever can move in more than one way arrives the way the G.O.D. picks.
  const ways = (creature: number) => view.setup!.creatures.find(({ id }) => id === creature)!.modes; assert.equal(ways(horse), undefined); assert.equal(ways(slime)?.at(-1), "Fly"); assert.ok(ways(slime)!.length > 1);
  assert.deepEqual(view.setup!.groups.map(({ title, late, creature, quantity, characters }) => ({ title, late, creature, quantity, characters })), [{ title: "Second wave", late: true, creature: horse, quantity: 3, characters: [sentry] }]);
  // Without a map, and for the next Round.
  await order({ op: "join", people: [...wave(3), { character: sentry, side: "ally", hidden: false, width: 1, height: 1 }], nextRound: true, reason: "The gate gives way" });
  let b = await battle(); const arrived = b.actors.slice(2);
  assert.deepEqual(arrived.map(a => [a.name.startsWith("Horse"), !!a.waiting, a.side]), [[true, true, "enemy"], [true, true, "enemy"], [true, true, "enemy"], [false, true, "ally"]]);
  assert.equal(new Set(arrived.map(a => a.name)).size, 4); assert.equal((await log()).filter(line => line.endsWith("will join next Round.")).length, 4);

  await open(ann, bob); await table.map({ [ann]: { x: 5, y: 5 }, [bob]: { x: 6, y: 5 } }); await start(ann, bob);
  // If one of them can't come, nobody does.
  await assert.rejects(order({ op: "join", people: [...wave(2, { at: { x: 8, y: 5 } }), ...wave(1, { at: { x: 5, y: 5 } })], nextRound: false, reason: "No room" }), /Choose open space/);
  assert.equal((await battle()).actors.length, 2);
  await order({ op: "join", people: wave(5, { at: { x: 7, y: 5 } }), nextRound: false, reason: "They come through the hedge" });
  b = await battle(); const squares = b.actors.map(a => a.at!.x + "," + a.at!.y);
  assert.deepEqual(squares, ["5,5", "6,5", "7,5", "8,5", "7,6", "7,4", "9,5"]);
  assert.ok(b.actors.slice(2).every(a => initiative(b, a.id).currentInitiative > 0), "They are in the fight at once");
});

test("a player who reaches the Scene after the fight began is put on the map, and plays on from there", async () => {
  await open(ann); await table.map({ [ann]: { x: 5, y: 5 } }); await start(ann);
  const place = { campaign_id: campaign, session_id: table.session, character_id: bob }; await insert("campaign_session_roster", place); await insert("campaign_session_scene_member", { ...place, scene_id: table.scene });
  const comes = (at?: { x: number; y: number }) => order({ op: "join", people: [{ character: bob, side: "ally", hidden: false, width: 1, height: 1, at }], nextRound: false, reason: "Through the back door" });
  const stands = async () => { const [{ spot }] = await rows<{ spot: { x: number; y: number } }>("select details->'locations'->$1 spot from tabletop_map_state where session_id=$2 and subject=$3", [String(bob), table.session, "scene:" + table.scene]); return spot && [spot.x, spot.y]; };
  await assert.rejects(comes(), /Choose the open square where/); await assert.rejects(comes({ x: 5, y: 5 })); assert.equal(await stands(), null);
  await comes({ x: 8, y: 5 });
  const late = who(await battle(), "Bob"); assert.deepEqual([late.player, late.at, await stands()], ["bob", { x: 8, y: 5 }, [8, 5]]);
  for (const one of [ann, bob]) await order({ op: "balance", actor: one, value: one === bob ? 20 : 10, reason: "Bob first" });
  await order({ op: "choose", actor: bob, pick: { source: "move", path: [{ x: 9, y: 5 }] } }, { id: bob, user: "bob" }); await order({ op: "step" });
  assert.deepEqual([who(await battle(), "Bob").at, await stands()], [{ x: 9, y: 5 }, [9, 5]]);
});

/** What the G.O.D. sees when calling a Check: the number to roll, before any changes. */
async function needs(character: number, source: import("@/features/tabletop-operations/called-check-service").CalledCheckIssueInput["source"]) {
  const batch = await db.transaction(tx => issueCalledCheckInTransaction(tx, "god", { sessionId: table.session, sceneId: table.scene, source, purpose: "Test", recipientScope: "one",
    recipientCharacterIds: [character], visibility: "god-only", idempotencyKey: randomUUID() }));
  return (await rows<{ target: number }>("select original_target target from campaign_session_called_check_request where batch_id=$1", [batch]))[0].target;
}

test("a saved Creature rolls with its own Attributes", async () => {
  const body = (await db.transaction(tx => readCreatureNpcTemplateInTransaction(tx, horse)))!;
  const old = await db.transaction(tx => createCreatureNpcInTransaction(tx, { campaignId: campaign, controllerUserId: "god", creatureId: horse, name: "Old Grey", snapshot: body }));
  await open(ann, old);
  const { attributeValues } = resolveEffectiveCreatureStatistics(body);
  assert.notEqual(attributeValues.Strength, 25);
  assert.equal(await needs(old, { kind: "attribute", attributeKey: "STR" }), 100 - attributeValues.Strength!);
  assert.equal(await needs(ann, { kind: "attribute", attributeKey: "STR" }), 75);
});

test("a Skill a Race gives counts at once, before the sheet is saved again", async () => {
  // The first Race with points in a top-level Skill that Humans don't get, whichever the libraries hold.
  const [given] = await rows<{ race: number; skill: number; value: number }>(`select l.race_id race, l.skill_id skill, l.value from race_skill_links l join skill s on s.id=l.skill_id
    where l.value > 0 and not exists (select 1 from race_skill_links h where h.race_id=$1 and h.skill_id=l.skill_id) and s.tier=1 and lower(s.classification)='standard' and not exists (select 1 from skill_relationship p where p.skill_id=s.id) order by l.race_id, l.skill_id limit 1`, [human]);
  await rows("update races set is_system_canon=true, canon_marked_by_user_id='god', canon_marked_at=now() where id=$1", [given.race]);
  const changed = await character("Changed", "ann");
  await open(changed);
  const source = { kind: "skill" as const, endpointSkillId: given.skill, rootToEndpointSkillIds: [given.skill] };
  await rows("update campaign_character_profile set race_id=$2 where character_id=$1", [changed, given.race]);
  assert.equal(await needs(changed, source), 100 - 25 - given.value);
  await insert("campaign_character_skill_allocation", { character_id: changed, skill_id: given.skill, points: 0 });
  assert.equal(await needs(changed, source), 100 - 25 - given.value, "Saving the sheet should not change the number");
});

test("a critical roll against someone who can't answer goes to the G.O.D. and doesn't lock the fight", async () => {
  const slow = await character("Slow", "bob", { CON: 60 }), mage = await caster("Mage"), hurt = async () => (await health(slow)).view.totalDamage;
  await rows("update creature_attacks set damage='3', special_effect='' where creature_id=$1", [horse]);
  const against = async (rolled: number, attacker: "horse" | "mage") => {
    await open(slow, mage); await start({ character: slow, side: "ally" }, attacker === "horse" ? { creature: horse, side: "enemy" } : { character: mage, side: "enemy" });
    const from = (await battle()).actors.find(({ id }) => id !== slow)!.id, before = await hurt();
    for (const [actor, value] of [[from, 30], [slow, 1]]) await order({ op: "balance", actor, value, reason: "Placed" });
    if (!ordinary(await battle()).includes(from)) await order({ op: "step" }); dice.length = 0; dice.push(rolled);
    if (attacker === "horse") await order(await strike(from, slow)); else await cast(mage, "Scorching Ray", slow);
    assert.deepEqual(await lands(from), {}); dice.length = 0; // Nobody was fast enough to answer. What is shown counts once it is approved.
    const work = (await battle()).work.find(({ actor }) => actor === from)!; assert.ok(work.plan && work.settled);
    return await hurt() - before;
  };
  for (const attacker of ["horse", "mage"] as const) { assert.equal(await against(1, attacker), 0); assert.ok(await against(100, attacker) > 0); }
});

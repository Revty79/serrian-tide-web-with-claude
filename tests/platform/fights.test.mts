// Whole fights at the live table against a disposable database: what the server
// decides, not what a screen shows. The rulings are in docs/rules.
import assert from "node:assert/strict";
import crypto, { randomUUID } from "node:crypto";
import { syncBuiltinESMExports } from "node:module";
import { after, before, test } from "node:test";
import { loadEnvironment } from "../../tools/lib/database.mjs";
import { createTestDatabase } from "../../tools/test-database.mjs";

// Every roll is 95, so a fight goes the same way every time.
crypto.randomInt = ((from: number, to: number) => { assert.ok(from <= 95 && 95 < to); return 95; }) as typeof crypto.randomInt;
syncBuiltinESMExports();

process.env.DATABASE_URL = await createTestDatabase("fights", loadEnvironment());
const { db, pool } = await import("@/db");
const { executeCommand } = await import("@/features/tabletop-session/service");
const { readActiveHealthInTransaction, applyLocalizedDamageInTransaction } = await import("@/features/active-state/active-health-service");
const { current } = await import("@/features/tabletop-battle/records");
const { authorize } = await import("@/features/tabletop-session/authority"), { list, inspectSource } = await import("@/features/tabletop-battle/source");
const { resolveCreatureTotalMaximumHp, resolveEffectiveCreatureStatistics } = await import("@/features/creatures/creature-size-rules");
const { createCreatureNpcInTransaction, readCreatureNpcTemplateInTransaction } = await import("@/features/creatures/creature-npc-constructor-service");
const { issueCalledCheckInTransaction } = await import("@/features/tabletop-operations/called-check-service");
const { windows } = await import("@/features/tabletop-battle/response"), { decisions } = await import("@/features/tabletop-battle/resolve");
type Order = import("@/features/tabletop-battle/model").Order;
type CreatureDraft = import("@/features/creatures/models").CreatureDraft;
type Battle = import("@/features/tabletop-battle/state").Battle;

const rows = async <T = Record<string, unknown>,>(text: string, values: unknown[] = []) => (await pool.query(text, values)).rows as T[];
const insert = async (table: string, values: Record<string, unknown>) => (await rows<{ id: number }>(
  `insert into ${table} (${Object.keys(values)}) values (${Object.keys(values).map((_, i) => "$" + (i + 1))}) returning *`, Object.values(values)))[0].id;

let campaign = 0, session = 0, scene = 0, turn = 0;
const human = 1, horse = 1, slime = 7;
async function character(name: string, owner: string, attributes: Partial<Record<"STR" | "DEX" | "CON" | "INT" | "WIS" | "CHR", number>> = {}, npc = false) {
  const id = await insert("campaign_character", { campaign_id: campaign, player_user_id: owner, name, is_npc: npc, npc_build_mode: npc ? "simple" : null });
  await insert("campaign_character_profile", { character_id: id, race_id: human });
  for (const [key, value] of Object.entries({ STR: 25, DEX: 25, CON: 25, INT: 25, WIS: 25, CHR: 25, ...attributes }))
    await insert("campaign_character_attribute", { character_id: id, attribute_key: key, value });
  return id;
}
/** A Session with one Scene that everyone named is in, ready for a fight without a map. */
async function open(...characters: number[]) {
  turn++;
  for (const table of ["campaign_session_encounter", "campaign_session_scene", "campaign_session"]) await rows(`update ${table} set status='completed', completed_at=now() where status='active'`);
  session = await insert("campaign_session", { campaign_id: campaign, title: "Session " + turn, sequence_number: turn, status: "active", started_at: new Date() });
  scene = await insert("campaign_session_scene", { campaign_id: campaign, session_id: session, title: "The yard", sequence_number: 1, status: "active", started_at: new Date() });
  for (const id of characters) {
    await insert("campaign_session_roster", { campaign_id: campaign, session_id: session, character_id: id });
    await insert("campaign_session_scene_member", { campaign_id: campaign, session_id: session, scene_id: scene, character_id: id });
  }
}
const at = () => ({ campaign, session, scene });
const battle = async () => (await db.transaction(tx => current(tx, { ...at(), user: "god" })))!.data;
const order = async (order: Order, player?: { id: number; user: string }) => executeCommand(player?.user ?? "god",
  { ...at(), player: player?.id, request: randomUUID(), action: { kind: "battle", token: turn && (await db.transaction(tx => current(tx, { ...at(), user: "god" })))?.data.token, order } });
const start = (...people: (number | { creature: number })[]) => order({ op: "start", title: "Fight " + turn, people: people.map(who => ({
  ...typeof who === "number" ? { character: who } : who, side: "neutral" as const, hidden: false, width: 1, height: 1 })) });
const hazard = async (order: import("@/features/tabletop-environment/hazard-model").Order) => executeCommand("god", { ...at(), request: randomUUID(), action: { kind: "hazard", order } });
const seen = <T,>(look: (tx: import("@/features/tabletop-session/authority").Tx, c: import("@/features/tabletop-session/authority").Context, b: Battle) => Promise<T>) => db.transaction(async tx => {
  const c = await authorize(tx, { ...at(), user: "god" }, "owner");
  return look(tx, c, (await current(tx, c))!.data);
});
/** The Creature's first close attack, ready to choose. */
const strike = (actor: number, target: number) => seen(async (tx, c, b) => {
  const source = (await list(tx, c, b, actor)).options.find(o => o.kind === "creature-attack" && !o.unavailable && o.rangeMode !== "ranged")!;
  const use = { key: source.key, target, mode: source.rangeMode === "hybrid" ? "melee" as const : undefined, distance: 1, ...source.position ? { position: "Close enough to kick" } : {} };
  const { review } = await inspectSource(tx, c, b, actor, use);
  return { op: "choose" as const, actor, pick: { source: "authored", use: { ...use, review: review.review } } };
});
const who = (b: Battle, name: string) => b.actors.find(a => a.name.startsWith(name))!;
const initiative = (b: Battle, id: number) => b.engine.participants.find(p => p.characterId === id)!;
const health = (id: number) => db.transaction(tx => readActiveHealthInTransaction(tx, id, "race"));
const log = async () => (await rows<{ summary: string }>("select e->>'summary' summary from tabletop_map_state m, jsonb_array_elements(m.details->'events') e where m.session_id=$1 and m.subject like 'scene:combat-log:%' order by m.id", [session])).map(row => row.summary);
const headOf = async (id: number) => (await health(id)).anatomy.pools.find(p => p.name === "Head")!;

let ann = 0, bob = 0, guard = 0;
before(async () => {
  for (const [id, role] of [["god", "god"], ["ann", "player"], ["bob", "player"]] as const) {
    await rows(`insert into "user" (id, name, email, username, display_username) values ($1,$1,$2,$1,$1)`, [id, id + "@example.test"]);
    await insert("user_role", { user_id: id, role });
  }
  campaign = await insert("campaign", { name: "Harbor", created_by_user_id: "god", attribute_points: 150, skill_points: 50, max_starting_skill: 25,
    points_to_unlock_next_tier: 25, max_points_in_skill: 100, starting_credit_amount: 100, currency_system: "Credits", fate_point_method: "Assigned", assigned_fate_points: 1 });
  for (const id of ["god", "ann", "bob"]) await insert("campaign_player", { campaign_id: campaign, user_id: id, is_npc_controller: id === "god" });
  await rows("update creatures set is_system_canon=true, canon_marked_by_user_id='god', canon_marked_at=now() where id=any($1)", [[horse, slime]]);
  await insert("campaign_creature_selection", { campaign_id: campaign });
  for (const id of [horse, slime]) await insert("campaign_creature", { campaign_id: campaign, creature_id: id });
  ann = await character("Ann", "ann"); bob = await character("Bob", "bob"); guard = await character("Guard", "god", {}, true);
});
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
    const [{ stone }] = await rows<{ stone: { id: string; version: number } }>("select details->'hazards'->-1 stone from tabletop_map_state where session_id=$1 and details ? 'hazards' order by id desc limit 1", [session]);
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
  await rows("update tabletop_map_state set details=jsonb_set(details, '{hazards,-1,by}', '\"ann\"') where session_id=$1 and details ? 'hazards'", [session]);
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
    await order({ op: "join", person: { creature: horse, side: "enemy", hidden: false, width: 1, height: 1 }, nextRound: false, reason: "It bolts through the gate" });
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

/** What the G.O.D. sees when calling a Check: the number to roll, before any changes. */
async function needs(character: number, source: import("@/features/tabletop-operations/called-check-service").CalledCheckIssueInput["source"]) {
  const batch = await db.transaction(tx => issueCalledCheckInTransaction(tx, "god", { sessionId: session, sceneId: scene, source, purpose: "Test", recipientScope: "one",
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

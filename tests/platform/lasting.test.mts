// Bonuses, penalties and conditions in a fight: who gets them, which rolls they count for and when they end.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
import { horse, initiative, openTable, who } from "../fixtures/table.mjs";

const table = await openTable("lasting"), { battle, character, db, insert, log, map, open, order, pool, rows, seen, start, strike } = table;
const { decisions } = await import("@/features/tabletop-battle/resolve");
const { readLasting } = await import("@/features/tabletop-battle/lasting");
const { list, inspectSource } = await import("@/features/tabletop-battle/source");
const { ordinary } = await import("@/features/tabletop-battle/state");
const { windows } = await import("@/features/tabletop-battle/response");
const { issueCalledCheckInTransaction } = await import("@/features/tabletop-operations/called-check-service");
type Affect = Extract<import("@/features/tabletop-battle/model").Order, { op: "affect" }>;
after(() => pool.end());

const affect = (actor: number, what: Affect["what"], amount: number | string, lasts: Affect["lasts"] = "scene", times?: number, name = "Blessing") =>
  order({ op: "affect", actor, name, what, ...typeof amount === "number" ? { amount } : { note: amount }, lasts, times, reason: "Test" });
/** What is on this person, as the G.O.D. reads it. */
const on = async (actor: number) => (await seen((tx, _, b) => readLasting(tx, b.encounter))).filter(e => e.actor === actor).map(({ about, left }) => `${about}, ${left}`).sort();
const windowsOf = () => seen((tx, c, b) => windows(tx, b, c));
const hold = async (id: number) => { const { player } = (await battle()).actors.find(a => a.id === id)!; await order({ op: "choose", actor: id, pick: { source: "hold" } }, player ? { id, user: player } : undefined); };
const rolled = async (id: number, kind: "attack" | "defense") => (await rows<{ target: number; used: string[] }>("select (mechanical_snapshot->'resolution'->>'finalTarget')::float target, jsonb_path_query_array(mechanical_snapshot, '$.resolution.modifiers[*].label') used from campaign_session_roll where purpose_kind=$2 and roller_character_id=$1 order by id desc limit 1", [id, kind]))[0];

/** Everyone waits until the next Round begins. */
async function nextRound() {
  for (let i = 0; i < 40; i++) {
    const b = await battle(), idle = ordinary(b);
    if (idle.length) await hold(idle[0]);
    else if (b.engine.participants.some(p => p.participationStatus === "active" && p.currentInitiative > 0)) await order({ op: "step" });
    else { await order({ op: "round" }); return; }
  }
  assert.fail("the Round never ends");
}

/** The Horse kicks at someone, who Dodges. Gives the numbers both needed. The G.O.D. waves the kick away. */
async function kicked(beast: number, id: number) {
  await order({ op: "balance", actor: id, value: 15, reason: "Same moment" }); await order({ op: "balance", actor: beast, value: 15, reason: "Same moment" });
  while (!ordinary(await battle()).includes(beast)) await order({ op: "step" });
  const waits = ordinary(await battle()).includes(id);
  await order(await strike(beast, id)); if (waits) await hold(id);
  for (let i = 0; i < 20; i++) {
    const b = await battle(), work = b.work.findLast(w => w.actor === beast && !w.settled), span = b.engine.pendingActions.find(a => a.id === work?.id), window = (await windowsOf())[0], idle = ordinary(b)[0];
    if (!work) { const [attack, defense] = [await rolled(beast, "attack"), await rolled(id, "defense")]; return { attack: attack.target, defense: defense.target, used: defense.used }; }
    if (window) await order(window.responder === id ? { op: "respond", actor: id, opportunity: window.id, choice: "dodge" } : { op: "awareness", opportunity: window.id, allow: false, reason: "Nobody steps in" }, window.responder === id ? { id, user: "ann" } : undefined);
    else if (work.plan) await order({ op: "ruleEffect", work: work.id, decision: "decline", reason: "Missed" });
    else if (work.defense?.length) await order({ op: "ruleDefense", work: work.id, reaction: work.defense[0], success: true, reason: "Missed" });
    else if (span?.status === "completed") await order({ op: "resolve" });
    else if (idle) await hold(idle); else await order({ op: "step" });
  }
  assert.fail("the kick never lands");
}
async function yard() {
  const id = await character("Ann", "ann");
  await open(id); await start({ character: id, side: "ally" }, { creature: horse, side: "enemy" });
  return { id, beast: who(await battle(), "Horse").id };
}

test("a bonus and a penalty from the G.O.D. count for the rolls they name, until they are taken off", async () => {
  const { id, beast } = await yard(), plain = await kicked(beast, id);
  await affect(id, "defense", 10); await affect(id, "all", -5, "scene", undefined, "Dust in the eyes"); await affect(id, "attack", 30);
  await affect(beast, "attack", -15, "scene", undefined, "Lame"); await affect(beast, "defense", 40);
  assert.deepEqual(await on(id), ["+10% · defense rolls, until the Scene ends", "+30% · attack rolls, until the Scene ends", "−5% · every roll, until the Scene ends"]);
  const now = await kicked(beast, id);
  // +10% and −5% make it 5 easier to dodge, so the number to reach is 5 lower. The Horse needs 15 more.
  assert.deepEqual([now.defense, now.attack], [plain.defense - 5, plain.attack + 15]);
  assert.deepEqual(now.used, ["Blessing", "Dust in the eyes"]);

  const [first] = await seen((tx, _, b) => readLasting(tx, b.encounter));
  await assert.rejects(order({ op: "unaffect", actor: beast, effect: "modifier:9", reason: "No such thing" }), /already ended/);
  await order({ op: "unaffect", actor: id, effect: first.key, reason: "It fades" });
  const lame = (await seen((tx, _, b) => readLasting(tx, b.encounter))).find(e => e.actor === beast && e.name === "Lame")!;
  await order({ op: "unaffect", actor: beast, effect: lame.key, reason: "It walks it off" });
  const last = await kicked(beast, id);
  assert.deepEqual([last.defense, last.attack], [plain.defense + 5, plain.attack]);
  await assert.rejects(order({ op: "unaffect", actor: id, effect: first.key, reason: "Again" }), /already ended/);
  assert.ok((await log()).includes("Ann · Blessing ended"));
});

test("only the G.O.D. gives them, and only what makes sense", async () => {
  const { id, beast } = await yard(), give = (more: Partial<Affect>, player?: { id: number; user: string }) => order({ op: "affect", actor: id, name: "Own", what: "all", amount: 10, lasts: "scene", reason: "Mine", ...more }, player);
  await assert.rejects(give({}, { id, user: "ann" }));
  await assert.rejects(give({ lasts: "combat-rounds" }), /how many Rounds or steps/);
  await assert.rejects(give({ amount: undefined }), /how much/);
  await assert.rejects(give({ what: "note", amount: undefined }), /Describe what it does/);
  await assert.rejects(give({ actor: beast, amount: 0 }));
  assert.deepEqual([await on(id), await on(beast)], [[], []]);
});

test("a bonus for the next roll is used up by it, and by no other roll", async () => {
  const { id, beast } = await yard(), plain = await kicked(beast, id);
  await affect(id, "next:defense", 20); await affect(id, "next:attack", 20); await affect(beast, "next:all", 10);
  const first = await kicked(beast, id), second = await kicked(beast, id);
  assert.deepEqual([first.defense, first.attack], [plain.defense - 20, plain.attack - 10]);
  assert.deepEqual([second.defense, second.attack], [plain.defense, plain.attack]);
  assert.deepEqual([await on(id), await on(beast)], [["+20% · the next attack roll, until the Scene ends"], []]);
});

test("one that lasts Rounds ends with them, for a Character and a Creature", async () => {
  const { id, beast } = await yard();
  for (const actor of [id, beast]) { await affect(actor, "soak", 2, "combat-rounds", 2); await affect(actor, "note", "Glows in the dark", "combat-steps", 3); }
  assert.deepEqual(await on(id), ["+2 Soak, 2 more Rounds", "Glows in the dark, 3 more steps"]); assert.deepEqual(await on(beast), await on(id));
  await nextRound();
  assert.deepEqual((await on(id)).filter(line => /Soak/.test(line)), ["+2 Soak, 1 more Round"]); assert.deepEqual((await on(beast)).filter(line => /Soak/.test(line)), ["+2 Soak, 1 more Round"]);
  await nextRound();
  assert.deepEqual([await on(id), await on(beast)].flat().filter(line => /Soak/.test(line)), []);
});

test("a called check counts them, and a lower Attribute makes it harder", async () => {
  const { id } = await yard();
  const needs = async () => {
    const batch = await db.transaction(tx => issueCalledCheckInTransaction(tx, "god", { sessionId: table.session, sceneId: table.scene, source: { kind: "attribute", attributeKey: "STR" }, purpose: "Test", recipientScope: "one",
      recipientCharacterIds: [id], visibility: "god-only", idempotencyKey: randomUUID() }));
    return (await rows<{ was: number; now: number }>("select original_target was, final_target now from campaign_session_called_check_request where batch_id=$1", [batch]))[0];
  };
  assert.deepEqual(await needs(), { was: 75, now: 75 });
  await affect(id, "STR", -5); await affect(id, "all", 10); await affect(id, "defense", 50);
  assert.deepEqual(await needs(), { was: 80, now: 70 });
});

/** A Spell made for this test: everything it gives goes to the people it says, in one cast. */
async function spell(effects: Record<string, unknown>[]) {
  const [{ id, data }] = await rows<{ id: number; data: string }>("select s.id, e.data_json data from skill s join skill_extension e on e.skill_id=s.id where s.name='Cinder Burst' and s.created_by_user_id is null and e.extension_type='spell-construction'");
  const document = JSON.parse(data) as { containers: { effects: Record<string, unknown>[]; durations: object[] }[] }, area = document.containers.find(c => c.effects.length)!;
  for (const container of document.containers) container.durations = [];
  area.effects = effects; area.durations = [{ id: "round", ruleId: "combat-round", quantity: 0 }, { id: "linger", ruleId: "lingering", quantity: 2 }];
  await rows("update skill_extension set data_json=$2 where skill_id=$1 and extension_type='spell-construction'", [id, JSON.stringify(document)]);
}
async function caster() {
  const id = await character("Mage", "ann"), skill = async (name: string) => (await rows<{ id: number }>("select id from skill where name=$1 and created_by_user_id is null", [name]))[0].id;
  await rows("update campaign_character_profile set base_magic_steps=4 where character_id=$1", [id]);
  let parent: number | null = null;
  for (const name of ["Spellcraft", "Fire", "Cinder Burst"]) parent = await insert("campaign_character_skill_allocation", { character_id: id, skill_id: await skill(name), points: 25, parent_allocation_id: parent });
  await insert("campaign_character_skill_allocation", { character_id: id, skill_id: await skill("Channeling"), points: 20 });
  return id;
}

test("a Spell raises allies and weakens enemies by itself, for its Round and the steps it lingers", async () => {
  const gives = (channel: string, targetKey: string, amount: number) => ({ kind: "modifier.apply", label: "Cinder Burst", channel, targetKey, amount, duration: { kind: "combat-steps", value: 1 } });
  await spell([
    { id: "lift", ruleId: "buff", quantity: 2, affects: "allies", description: "+10% defense", runtimeApplication: { effect: gives("roll", "defense", 10), harmful: false, durationSource: "construction" } },
    { id: "sink", ruleId: "debuff", quantity: 2, affects: "enemies", description: "−10% accuracy and −2 Soak", runtimeApplication: { effect: gives("roll", "attack", -10), also: [gives("soak", "self", -2)], harmful: true, durationSource: "construction" } },
  ]);
  const mage = await caster(), friend = await character("Friend", "bob"), bystander = await character("Bystander", "god", {}, true);
  await open(mage, friend);
  await map({ [mage]: { x: 5, y: 5 }, [friend]: { x: 12, y: 5 } });
  await start({ character: mage, side: "ally" }, { character: friend, side: "ally" }, { creature: horse, side: "enemy", at: { x: 13, y: 7 } }, { character: bystander, side: "neutral", at: { x: 11, y: 6 } });
  const beast = who(await battle(), "Horse").id;
  await order({ op: "balance", actor: beast, value: initiative(await battle(), mage).currentInitiative, reason: "Same moment" }); await order({ op: "step" });
  // Less accuracy makes a Spell harder to land as well (owner's ruling).
  await affect(mage, "next:attack", -10, "scene", undefined, "Dazzled");
  const use = await seen(async (tx, c, b) => {
    const source = (await list(tx, c, b, mage)).options.find(o => o.kind === "spell")!, pick = { key: source.key, target: mage, spell: [], areas: [{ at: { x: 11, y: 5 } }] } as Parameters<typeof inspectSource>[4];
    return { ...pick, review: (await inspectSource(tx, c, b, mage, pick)).review.review };
  });
  await order({ op: "choose", actor: mage, pick: { source: "authored", use } }, { id: mage, user: "ann" });
  for (let i = 0; i < 40; i++) {
    const b = await battle(), span = b.engine.pendingActions.find(a => a.actorCharacterId === mage && b.work.some(w => w.id === a.id && !w.settled)), window = (await windowsOf())[0], idle = ordinary(b)[0];
    if (span?.status === "completed") break;
    if (window) await order({ op: "awareness", opportunity: window.id, allow: false, reason: "Nobody steps in" }); else if (idle) await hold(idle); else await order({ op: "step" });
  }
  await order({ op: "resolve" });
  // The G.O.D. says that it lands. Nobody has to write anything down.
  assert.deepEqual(await seen((tx, _, b) => decisions(tx, b)), []);
  assert.equal((await battle()).work.find(w => w.actor === mage)!.settled, true);
  const [harder] = await rows<{ by: number; used: string[] }>("select (mechanical_snapshot->'resolution'->>'finalTarget')::float - (mechanical_snapshot->'resolution'->>'originalTarget')::float by, jsonb_path_query_array(mechanical_snapshot, '$.resolution.modifiers[*].label') used from campaign_session_roll where roller_character_id=$1", [mage]);
  assert.deepEqual(harder, { by: 10, used: ["Dazzled"] });
  assert.deepEqual(await on(friend), ["+10% · defense rolls, 1 more Round, then 2 more steps"]);
  assert.deepEqual(await on(beast), ["−10% · attack rolls, 1 more Round, then 2 more steps", "−2 Soak, 1 more Round, then 2 more steps"]);
  assert.deepEqual([await on(mage), await on(bystander)], [[], []]);
  await nextRound();
  assert.deepEqual([await on(friend), await on(beast)], [["+10% · defense rolls, 2 more steps"], ["−10% · attack rolls, 2 more steps", "−2 Soak, 2 more steps"]]);
  // A step is over once everyone had their turn. In this fight that is one for each Round.
  await nextRound();
  assert.deepEqual([await on(friend), await on(beast)], [["+10% · defense rolls, 1 more step"], ["−10% · attack rolls, 1 more step", "−2 Soak, 1 more step"]]);
  await nextRound();
  assert.deepEqual([await on(friend), await on(beast)], [[], []]);
});

test("outside a fight, less accuracy makes a Spell harder to land too", async () => {
  const { executeCharacterSpellCastInCallerTransaction, prepareCharacterSpellCastInTransaction } = await import("@/features/characters/character-spell-runtime-service");
  const mage = await caster(), friend = await character("Friend", "bob");
  await open(mage, friend);
  const [{ allocation }] = await rows<{ allocation: number }>("select a.id allocation from campaign_character_skill_allocation a join skill s on s.id=a.skill_id where a.character_id=$1 and s.name='Cinder Burst'", [mage]);
  const request = (groups: Record<string, number[]>) => ({ casterCharacterId: mage, source: { kind: "catalog" as const, allocationId: allocation }, selections: { targetGroups: groups, applications: {} } });
  const look = (groups: Record<string, number[]> = {}) => db.transaction(tx => prepareCharacterSpellCastInTransaction(tx, request(groups), "god"));
  const { plan } = await look(), groups = Object.fromEntries(plan.targetGroups.map(({ id }) => [id, [friend]])), needs = async () => (await look(groups)).plan.check!.target!, plain = await needs();
  await start({ character: mage, side: "ally" }, { character: friend, side: "ally" }, { creature: horse, side: "enemy" });
  await affect(mage, "next:attack", -10, "scene", undefined, "Dazzled"); await affect(mage, "defense", 30);
  await order({ op: "finish", reason: "Over" }); await order({ op: "reconcile", reason: "Over" });
  assert.equal(await needs(), plain + 10);
  const spent = await db.transaction(tx => executeCharacterSpellCastInCallerTransaction(tx, request(groups), "god", true));
  assert.equal(spent.roll.finalTarget, plain + 10);
  // It was for one roll.
  assert.equal(await needs(), plain);
});

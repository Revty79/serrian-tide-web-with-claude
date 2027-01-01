// The owner's 50 rulings at the live table, against a disposable database. See docs/rules/owner-rulings-2026-12-31.md.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
import { dice, horse, initiative, openTable, who } from "../fixtures/table.mjs";

const table = await openTable("rulings"), { battle, character, db, insert, log, map, open, order, pool, rows, seen, start, strike } = table;
const { decisions } = await import("@/features/tabletop-battle/resolve");
const { list, inspectSource } = await import("@/features/tabletop-battle/source");
const { prepareResponses, windows } = await import("@/features/tabletop-battle/response");
const { ordinary } = await import("@/features/tabletop-battle/state");
const { inspectRecords } = await import("@/features/tabletop-battle/corrections");
const { calculateSpell } = await import("@/features/spell-construction/engine/calculateSpell");
const { calculatePractitioner } = await import("@/features/spell-construction/engine/calculatePractitioner");
const { getSpellMastery } = await import("@/features/spell-construction/engine/mastery");
const { parseSpellDocument } = await import("@/features/spell-construction/spellDocumentCodec");
const windowsOf = () => seen((tx, c, b) => windows(tx, b, c));
const skill = async (name: string) => (await rows<{ id: number }>("select id from skill where name=$1 and created_by_user_id is null", [name]))[0].id;
after(() => pool.end());

/** Someone who knows a Fire Spell, Scorching Ray unless another is named. Channeling decides how far they are: 10 is a Novice here, 20 a Master. */
async function caster(name: string, channeling: number, combatCasting = 0, spell = "Scorching Ray") {
  const id = await character(name, "ann");
  await rows("update campaign_character_profile set base_magic_steps=4 where character_id=$1", [id]);
  let parent: number | null = null;
  for (const [skillName, points] of [["Spellcraft", 25], ["Fire", 25], [spell, 25]] as const)
    parent = await insert("campaign_character_skill_allocation", { character_id: id, skill_id: await skill(skillName), points, parent_allocation_id: parent });
  await insert("campaign_character_skill_allocation", { character_id: id, skill_id: await skill("Channeling"), points: channeling });
  if (combatCasting) await insert("campaign_character_skill_allocation", { character_id: id, skill_id: await skill("Combat Casting"), points: combatCasting });
  return id;
}
/** The caster starts a Spell and the Horse kicks them at the same moment. */
async function attacked(id: number) {
  await open(id); await start(id, { creature: horse });
  const beast = who(await battle(), "Horse").id;
  await order({ op: "balance", actor: beast, value: initiative(await battle(), id).currentInitiative, reason: "Same moment" });
  await order({ op: "step" });
  const use = await seen(async (tx, c, b) => {
    const { options } = await list(tx, c, b, id), source = options.find(o => o.kind === "spell")!;
    const pick = { key: source.key, target: beast, spell: [[beast]] };
    return { ...pick, review: (await inspectSource(tx, c, b, id, pick)).review.review };
  });
  await order({ op: "choose", actor: id, pick: { source: "authored", use } }, { id, user: "ann" });
  await order(await strike(beast, id));
  return beast;
}
const mine = async (id: number) => (await windowsOf()).find(w => w.responder === id)!;
const choices = (id: number) => seen(async (tx, c, b) => {
  const window = (await windows(tx, b, c)).find(w => w.responder === id);
  assert.ok(window, "the caster should be asked");
  return (await prepareResponses(tx, c, b, window)).choices;
});
const answer = async (id: number, choice: string) => order({ op: "respond", actor: id, opportunity: (await mine(id)).id, choice }, { id, user: "ann" });

const labels = async (id: number) => (await choices(id)).map(c => c.label);
const cast = (b: Awaited<ReturnType<typeof battle>>, id: number) => b.engine.pendingActions.find(a => a.actorCharacterId === id && a.actionKind === "spell-cast")!;
/** Lets time pass until the Spell is done. */
async function finish(id: number) {
  for (let i = 0; i < 20 && cast(await battle(), id).status === "active"; i++) {
    const b = await battle(), done = b.work.find(w => !w.settled && b.engine.pendingActions.some(a => a.id === w.id && a.status === "completed"));
    const idle = b.engine.participants.find(p => p.participationStatus === "active" && p.currentInitiative === b.engine.runtime.timelineInitiative && !b.engine.pendingActions.some(a => a.actorCharacterId === p.characterId && a.status === "active"));
    if (!done && idle) await order({ op: "choose", actor: idle.characterId, pick: { source: "hold" } });
    else if (!done) await order({ op: "step" });
    // The official Horse has no written damage, so the G.O.D. waves its kick away.
    else if (done.defense?.length) await order({ op: "ruleDefense", work: done.id, reaction: done.defense[0], success: true, reason: "Missed" });
    else if (done.plan) await order({ op: "ruleEffect", work: done.id, decision: "decline", reason: "Missed" });
    else await order({ op: "resolve" });
  }
  return battle();
}

test("23, 25: before Master, a caster without Combat Casting gives up the Spell or takes the hit", async () => {
  const id = await caster("Novice", 10);
  await attacked(id);
  assert.deepEqual(await labels(id), ["No defense · keep casting", "Give up Scorching Ray to defend"]);
  const before = initiative(await battle(), id).currentInitiative;
  await answer(id, "stop-casting");
  const b = await battle();
  // Giving up costs what the Spell already used: nothing yet, at the moment it began.
  assert.equal(cast(b, id).status, "abandoned"); assert.equal(initiative(b, id).currentInitiative, before);
  assert.deepEqual(await labels(id), ["No defense", "Dodge"]);
  await answer(id, "dodge");
  assert.equal(initiative(await battle(), id).currentInitiative, before - 1);
  assert.ok((await log()).includes("Novice gave up Scorching Ray to defend."));
});

test("24: before Master, a Combat Casting success allows a normal defense while the Spell goes on", async () => {
  const id = await caster("Trained", 10, 30);
  await attacked(id);
  const [, roll, stop] = await labels(id);
  assert.match(roll, /^Combat Casting · Roll \d+ or higher$/); assert.equal(stop, "Give up Scorching Ray to defend");
  const before = initiative(await battle(), id).currentInitiative, cost = cast(await battle(), id).originalInitiativeCost;
  await answer(id, "combat-casting");
  assert.deepEqual(await labels(id), ["No defense · keep casting", "Dodge · keep casting"]);
  await answer(id, "dodge");
  let b = await battle();
  assert.equal(cast(b, id).status, "active");
  // The Dodge doesn't delay the Spell. It is paid when the Spell is done.
  assert.deepEqual([initiative(b, id).currentInitiative, initiative(b, id).deferredInitiativeCost], [before, 1]);
  b = await finish(id);
  assert.equal(cast(b, id).status, "completed"); assert.equal(cast(b, id).originalInitiativeCost, cost);
  assert.deepEqual([initiative(b, id).currentInitiative, initiative(b, id).deferredInitiativeCost], [before - cost - 1, 0]);
});

test("25: before Master, a failure leaves giving up the Spell or no defense", async () => {
  const id = await caster("Shaky", 10, 30);
  await attacked(id);
  dice.push(2);
  await answer(id, "combat-casting");
  assert.deepEqual(await labels(id), ["No defense · keep casting", "Give up Scorching Ray to defend"]);
  await answer(id, "decline");
  assert.equal(cast(await battle(), id).status, "active");
});

test("23, 26, 27: from Master on, a caster always defends, and a success adds the whole percentage", async () => {
  const plain = await caster("Master", 20);
  await attacked(plain);
  assert.deepEqual(await labels(plain), ["No defense · keep casting", "Dodge · keep casting"]);
  for (const roll of [95, 2]) {
    const id = await caster("Expert", 20, 30);
    await attacked(id);
    const [, first, dodge] = await choices(id), target = Number(/\d+/.exec(first.label)![0]);
    assert.equal(dodge.label, "Dodge · keep casting");
    dice.push(roll);
    await answer(id, "combat-casting");
    const after = (await choices(id)).find(c => c.key === "dodge")!;
    assert.equal(after.label, roll === 95 ? "Dodge · keep casting · +" + (100 - target) + "%" : "Dodge · keep casting");
    await answer(id, "dodge");
    const [check] = await rows<{ before: number; after: number }>("select (mechanical_snapshot->'resolution'->>'originalTarget')::float before, (mechanical_snapshot->'resolution'->>'finalTarget')::float after from campaign_session_roll where purpose_kind='defense' and roller_character_id=$1", [id]);
    assert.equal(check.before - check.after, roll === 95 ? 100 - target : 0);
    assert.equal(cast(await battle(), id).status, "active");
  }
});

/** Cinder Burst, made for this test: it hurts enemies and heals allies within 10 feet. */
async function burst(...more: Record<string, unknown>[]) {
  const id = await skill("Cinder Burst"), [row] = await rows<{ data: string }>("select data_json data from skill_extension where skill_id=$1 and extension_type='spell-construction'", [id]);
  const data = JSON.parse(row.data) as { containers: { effects: Record<string, unknown>[] }[] }, area = data.containers.find(c => c.effects.some(e => e.ruleId === "damage"))!;
  area.effects = [{ id: "hurt", ruleId: "damage", quantity: 2, affects: "enemies" }, { id: "mend", ruleId: "healing", quantity: 2, healingScope: "full-body", affects: "allies" }, ...more];
  await rows("update skill_extension set data_json=$2 where skill_id=$1 and extension_type='spell-construction'", [id, JSON.stringify(data)]);
}
/** Lets time pass until what this person started is ready to resolve. */
async function land(id: number) {
  for (let i = 0; i < 40; i++) {
    const b = await battle(), span = b.engine.pendingActions.find(a => a.actorCharacterId === id && b.work.some(w => w.id === a.id && !w.settled));
    if (span?.status === "completed") return b;
    const bystander = (await windowsOf())[0], idle = ordinary(b)[0];
    if (bystander) await order({ op: "awareness", opportunity: bystander.id, allow: false, reason: "Nobody steps in" });
    else if (idle) { const a = b.actors.find(a => a.id === idle)!; await order({ op: "choose", actor: a.id, pick: { source: "hold" } }, a.player ? { id: a.id, user: a.player } : undefined); }
    else await order({ op: "step" });
  }
  assert.fail("it never lands");
}
const lost = async (id: number) => (await rows<{ damage: number }>("select total_damage::float damage from campaign_character_active_health where character_id=$1", [id]))[0]?.damage ?? 0;

test("40: an area on the map reaches everyone in it, hurts enemies and heals allies in one cast", async () => {
  await burst();
  const mage = await caster("Mage", 20, 0, "Cinder Burst"), friend = await character("Friend", "bob"), rival = await character("Rival", "god", {}, true), bystander = await character("Bystander", "god", {}, true), distant = await character("Distant", "god", {}, true);
  await open(mage, friend);
  await map({ [mage]: { x: 5, y: 5 }, [friend]: { x: 12, y: 5 } });
  // Squares are 3 feet. From 11,5 the 10 feet reach 3 squares, so Distant at 4 squares is outside.
  await start({ character: mage, side: "ally" }, { character: friend, side: "ally" }, { character: rival, side: "enemy", at: { x: 13, y: 7 } },
    { character: bystander, side: "neutral", at: { x: 11, y: 6 } }, { character: distant, side: "enemy", at: { x: 15, y: 5 } });
  await rows("insert into campaign_character_active_health (character_id, total_damage) values ($1, 5) on conflict (character_id) do update set total_damage=5", [friend]);
  const aimAt = (areas?: object[]) => seen(async (tx, c, b) => {
    const source = (await list(tx, c, b, mage)).options.find(o => o.kind === "spell")!, pick = { key: source.key, target: mage, spell: [], areas } as Parameters<typeof inspectSource>[4];
    return { pick, review: (await inspectSource(tx, c, b, mage, pick)).review };
  });
  await assert.rejects(aimAt(), /where this lands/);
  await assert.rejects(aimAt([{ at: { x: 30, y: 5 } }]), /Out of range/);
  const { pick, review } = await aimAt([{ at: { x: 11, y: 5 } }]);
  assert.deepEqual(review.effects, ["Base damage 2 for enemies", "Base healing 2 for allies"]);
  await order({ op: "choose", actor: mage, pick: { source: "authored", use: { ...pick, review: review.review } } }, { id: mage, user: "ann" });
  const b = await land(mage);
  // Nobody ticks a name. The G.O.D. only confirms that the Spell lands.
  assert.deepEqual(b.work.find(w => w.actor === mage)!.review!.areas![0].spot, { at: { x: 11, y: 5 } });
  await order({ op: "resolve" });
  assert.ok((await log()).includes("Cinder Burst reaches Friend, Rival, Bystander."));
  // A roll of 95 succeeds ten times: 2 damage and 9 for the extra successes. Healing is 2 of the 5 that Friend had lost.
  assert.deepEqual([await lost(rival), await lost(friend), await lost(bystander), await lost(distant), await lost(mage)], [11, 3, 0, 0, 0]);
  assert.equal((await battle()).work.find(w => w.actor === mage)!.settled, true);
});

test("Exclude Target leaves someone out of a Spell, and Include Target adds someone it wouldn't reach", async () => {
  await burst();
  const mage = await caster("Mage", 20, 0, "Cinder Burst"), rival = await character("Rival", "god", {}, true), newcomer = await character("Newcomer", "god", {}, true), distant = await character("Distant", "god", {}, true), other = await character("Other", "god", {}, true);
  await open(mage);
  await map({ [mage]: { x: 5, y: 5 } });
  await start({ character: mage, side: "ally" }, { character: rival, side: "enemy", at: { x: 13, y: 7 } }, { character: other, side: "enemy", at: { x: 12, y: 5 } },
    { character: newcomer, side: "neutral", at: { x: 11, y: 6 } }, { character: distant, side: "enemy", at: { x: 15, y: 5 } });
  await rows("insert into campaign_character_active_health (character_id, total_damage) values ($1, 5) on conflict (character_id) do update set total_damage=5", [newcomer]);
  const aimAt = (picked: object) => seen(async (tx, c, b) => {
    const source = (await list(tx, c, b, mage)).options.find(o => o.kind === "spell")!, pick = { key: source.key, target: mage, spell: [], areas: [{ at: { x: 11, y: 5 } }], ...picked } as Parameters<typeof inspectSource>[4];
    return { pick, review: (await inspectSource(tx, c, b, mage, pick)).review };
  });
  const cost = async () => (await aimAt({})).review.resources.find(r => /mana/i.test(r.name))!.amount!;
  const [stored] = await rows<{ data: string }>("select data_json data from skill_extension where skill_id=$1 and extension_type='spell-construction'", [await skill("Cinder Burst")]);
  // What a Master pays when the Spell itself costs this much more.
  const priced = (more: number) => {
    const baseSpellManaCost = calculateSpell(parseSpellDocument(stored.data)).totalMana + more;
    return calculatePractitioner({ baseSpellManaCost, baseSpellMastery: getSpellMastery(baseSpellManaCost) }, "Master").calculation.adjustedManaCost;
  };
  assert.equal(await cost(), priced(0));
  // The Spell has to be made with it.
  await assert.rejects(aimAt({ leaveOut: [rival] }), /no Exclude Target/);
  await assert.rejects(aimAt({ add: [{ id: distant, as: "enemy" }] }), /no Include Target/);
  await rows("update skill_extension set data_json=jsonb_set(data_json::jsonb, '{modifiers}', $2::jsonb)::text where skill_id=$1 and extension_type='spell-construction'", [await skill("Cinder Burst"),
    JSON.stringify([{ id: "out", ruleId: "exclude-target", quantity: 1, description: "" }, { id: "in", ruleId: "include-target", quantity: 2, description: "" }])]);
  // 2 for leaving one out. 2 and 1 for adding two.
  assert.equal(await cost(), priced(5));
  await assert.rejects(aimAt({ leaveOut: [rival, other] }), /Leave out up to 1/);
  await assert.rejects(aimAt({ add: [{ id: newcomer }] }), /counts as an ally and who as an enemy/);
  await assert.rejects(aimAt({ leaveOut: [rival], add: [{ id: rival, as: "ally" }] }), /only once/);
  await assert.rejects(aimAt({ leaveOut: [987654] }), /who is here/);
  const { pick, review } = await aimAt({ leaveOut: [rival], add: [{ id: newcomer, as: "ally" }, { id: distant, as: "enemy" }] });
  await order({ op: "choose", actor: mage, pick: { source: "authored", use: { ...pick, review: review.review } } }, { id: mage, user: "ann" });
  await land(mage);
  await order({ op: "resolve" });
  // Rival stands in it and is passed over. Distant stands outside. Newcomer is on neither side and is healed like an ally.
  assert.deepEqual([await lost(rival), await lost(other), await lost(distant), await lost(newcomer), await lost(mage)], [0, 11, 11, 3, 0]);
  assert.equal((await battle()).work.find(w => w.actor === mage)!.settled, true);
});

test("40: a part that only the G.O.D. can carry out is named, and never leaves the fight stuck", async () => {
  await burst({ id: "lift", ruleId: "buff", quantity: 2, affects: "allies" });
  for (const together of [true, false]) {
    const mage = await caster("Mage", 20, 0, "Cinder Burst"), friend = await character("Friend", "bob"), rival = await character("Rival", "god", {}, true);
    await open(mage, friend);
    await map({ [mage]: { x: 5, y: 5 }, [friend]: { x: 12, y: 5 } });
    await start({ character: mage, side: "ally" }, { character: friend, side: "ally" }, { character: rival, side: "enemy", at: { x: 13, y: 7 } });
    const pick = await seen(async (tx, c, b) => {
      const source = (await list(tx, c, b, mage)).options.find(o => o.kind === "spell")!, pick = { key: source.key, target: mage, spell: [], areas: [{ at: { x: 11, y: 5 } }] } as Parameters<typeof inspectSource>[4];
      return { ...pick, review: (await inspectSource(tx, c, b, mage, pick)).review.review };
    });
    await order({ op: "choose", actor: mage, pick: { source: "authored", use: pick } }, { id: mage, user: "ann" });
    const work = (await land(mage)).work.find(w => w.actor === mage)!.id;
    const parts = async () => (await seen((tx, _, b) => decisions(tx, b)))[0]?.effects ?? [];
    await order({ op: "resolve" });
    const lift = (await parts()).find(e => e.manual)!;
    assert.deepEqual([lift.target, lift.waiting, lift.manual], [friend, true, { name: "Buff", notes: ["Quantity: 2.", "Grants +5% or +1 stat per increment."] }]);
    if (together) await order({ op: "ruleEffect", work, decision: "record", reason: "Friend writes down +10%" });
    else {
      await order({ op: "ruleEffect", work, decision: "approve", reason: "Agreed" });
      // Approving carries out what the site can do. The rest still waits, and the fight waits with it.
      assert.deepEqual((await parts()).filter(e => e.waiting).map(e => e.id), [lift.id]);
      await assert.rejects(order({ op: "step" }), /Resolve the completed actions/);
      await assert.rejects(order({ op: "ruleEffect", work, effect: lift.id, decision: "record", reason: "Done" }), /Write down what happened/);
      await order({ op: "ruleEffect", work, effect: lift.id, decision: "record", outcome: "Friend has +10%", reason: "Written on the sheet" });
    }
    assert.deepEqual(await parts(), []);
    assert.equal((await battle()).work.find(w => w.id === work)!.settled, true);
    assert.equal(await lost(rival), 11);
    // The fight goes on: someone may choose again.
    assert.ok(ordinary(await battle()).length);
  }
});

/** Takes one part of the body down to 0 in the middle of a fight, whatever did it. */
async function ruin(id: number, part: string, more = 0) {
  const { anatomy, state } = await table.health(id), pool = anatomy.pools.find(p => p.name === part)!;
  const { applyLocalizedDamageInTransaction } = await import("@/features/active-state/active-health-service");
  const damage = pool.maximumHp! + more - (state.pools.find(p => p.poolKey === pool.key)?.damage ?? 0);
  await seen(tx => applyLocalizedDamageInTransaction(tx, { characterId: id, amount: damage, hitLocationNumber: anatomy.hitLocations.find(l => l.poolKey === pool.key)!.result }, "race"));
}
const item = async (name: string) => (await rows<{ id: number }>("select id from items where name=$1 and created_by_user_id is null", [name]))[0].id;

test("20: with one working arm, a two-handed weapon costs double to draw and to load", async () => {
  const id = await character("Gunner", "ann"), { prepareCharacterFirearm } = await import("@/features/items/firearm-setup-service");
  // The starter Items have no Initiative costs yet, so these get some.
  const staff = await item("Bo Staff"), knife = await item("Dagger"), gun = await item("Blunderbuss");
  await rows("update weapon_profiles set draw_initiative_cost=1 where item_id=any($1)", [[staff, knife]]);
  const [{ shells }] = await rows<{ shells: number }>("update weapon_profiles set draw_initiative_cost=8, reload_initiative_cost=3, reload_type='Single', capacity_rounds=2, readiness_mode='draw-is-ready' where item_id=$1 returning ammunition_item_id shells", [gun]);
  for (const [what, quantity] of [[staff, 1], [knife, 1], [shells, 5]]) await insert("campaign_character_item", { character_id: id, item_id: what, quantity, unit_cost_credits: 1 });
  const copy = await insert("campaign_character_item_instance", { character_id: id, item_id: gun, current_charges: 0, unit_cost_credits: 1 });
  const [mode] = await rows<{ id: number }>("select f.id from weapon_firing_modes f join weapon_profiles w on w.id=f.weapon_profile_id where w.item_id=$1 order by f.id limit 1", [gun]);
  await db.transaction(tx => prepareCharacterFirearm(tx, "ann", { characterId: id, instanceId: copy, operation: "initialize", firingModeId: mode.id, requestKey: "first" }));
  const { inventory } = await import("@/features/tabletop-battle/inventory");
  const costs = () => seen(async (tx, c, b) => {
    const drawn = (await inventory(tx, id, "ann", b.encounter)).options.flatMap(({ name, details }) => details.kind === "draw" ? [[name, details.cost]] : []);
    const { options } = await list(tx, c, b, id), load = options.find(o => o.name.startsWith("Load"))!, draw = options.find(o => o.name.startsWith("Draw"))!;
    const cost = async (key: string, rounds?: number) => (await inspectSource(tx, c, b, id, { key, target: id, rounds })).review;
    const loading = await cost(load.key, 2);
    return { ...Object.fromEntries(drawn), draw: (await cost(draw.key)).cost, load: loading.cost, why: loading.effects.at(-1) };
  });
  await open(id); await start(id);
  assert.deepEqual(await costs(), { "Draw Dagger": 1, "Draw Bo Staff": 1, draw: 8, load: 6, why: "0 loaded · 5 loose" });
  await ruin(id, "Left Arm");
  assert.deepEqual(await costs(), { "Draw Dagger": 1, "Draw Bo Staff": 2, draw: 16, load: 12, why: "Only one hand is functioning: this two-handed action costs double Initiative." });
  await ruin(id, "Right Arm");
  await assert.rejects(costs(), /Both arms or hands are incapacitated/);
});

test("21: permanent growth waits until the fight is over", async () => {
  const id = await character("Student", "ann"), { assertNoActiveCombatCharacters, isFighting } = await import("@/features/convergence/noncombat-service");
  const fighting = () => isFighting(db, id), grow = () => db.transaction(tx => assertNoActiveCombatCharacters(tx, [id], "Wait"));
  await open(id);
  assert.equal(await fighting(), false); await grow();
  await start(id);
  assert.equal(await fighting(), true); await assert.rejects(grow(), /Wait/);
  await order({ op: "finish", reason: "Over" }); await order({ op: "reconcile", reason: "Over" });
  assert.equal(await fighting(), false); await grow();
});

test("22: outside a fight, a Spell still rolls, counts successes and spends Mana, without Initiative", async () => {
  const id = await caster("Quiet", 20), friend = await character("Patient", "ann");
  const { executeCharacterSpellCastInCallerTransaction, prepareCharacterSpellCastInTransaction } = await import("@/features/characters/character-spell-runtime-service");
  // Low enough in the Spell to fail.
  await rows("update campaign_character_skill_allocation set points=5 where character_id=$1 and skill_id=any($2)", [id, [await skill("Fire"), await skill("Scorching Ray")]]);
  const [{ allocation }] = await rows<{ allocation: number }>("select id allocation from campaign_character_skill_allocation where character_id=$1 and skill_id=$2", [id, await skill("Scorching Ray")]);
  const request = (groups: Record<string, number[]>) => ({ casterCharacterId: id, source: { kind: "catalog" as const, allocationId: allocation }, selections: { targetGroups: groups, applications: {} } });
  const look = (groups: Record<string, number[]>) => db.transaction(tx => prepareCharacterSpellCastInTransaction(tx, request(groups), "ann"));
  const [group] = (await look({})).plan.targetGroups, groups = { [group.id]: [friend] }, { plan } = await look(groups), needed = plan.check!.target!;
  assert.deepEqual([plan.status, plan.check!.fromGod, plan.automaticApplications.map(a => a.awaitsRoll)], ["ready", false, [true]]);
  const damage = plan.automaticApplications[0].plan.effect as { amount: number };
  const cast = (roll: number) => { dice.push(roll); return db.transaction(tx => executeCharacterSpellCastInCallerTransaction(tx, request(groups), "ann", true)); };
  // At home, without a Session. The roll fails, so only the Mana is gone.
  const failed = await cast(2);
  assert.deepEqual([failed.roll.succeeded, failed.automaticEffects.length, failed.finalMana.manaSpent], [false, 0, plan.finalManaCost]);
  assert.equal((await table.health(friend)).state.totalDamage, 0);
  // In a Session, two more successes add 2 damage, in the part the roll names. The roll is kept for the caster and the G.O.D.
  await open(id, friend);
  const number = needed + 20 - (needed % 10) + 3, worked = await cast(number), { state, anatomy } = await table.health(friend);
  assert.deepEqual([worked.roll.resultTotal, worked.roll.succeeded, worked.finalMana.manaSpent], [number, true, 2 * plan.finalManaCost]);
  const dealt = damage.amount + worked.roll.totalSuccesses - 1;
  assert.equal(state.totalDamage, dealt);
  assert.deepEqual(state.pools.filter(p => p.damage), [{ ...state.pools.find(p => p.damage)!, poolKey: anatomy.hitLocations.find(l => l.result === 3)!.poolKey, damage: dealt }]);
  assert.deepEqual(await rows("select visibility, result_total total, target_number needed, label from campaign_session_roll where session_id=$1", [table.session]), [{ visibility: "private", total: number, needed, label: "Casting Scorching Ray" }]);
  assert.deepEqual(await rows("select id from campaign_session_encounter where session_id=$1", [table.session]), []);
});

test("33: a trap reaches everyone standing in it, in a fight and outside one", async () => {
  const hero = await character("Hero", "ann"), guard = await character("Guard", "god", {}, true), far = await character("Far guard", "god", {}, true);
  const { executeCommand } = await import("@/features/tabletop-session/service");
  const hazards = async () => (await rows<{ trap: { id: string; version: number; hits: number } }>(
    "select h trap from tabletop_map_state m, jsonb_array_elements(m.details->'hazards') h where m.session_id=$1 and m.id=(select max(id) from tabletop_map_state where session_id=$1 and details ? 'hazards')", [table.session])).map(r => r.trap);
  const trap = (trigger: "manual" | "entry", damage: number, area?: [number, number, number, number]) => table.hazard({ op: "add", kind: "Trap", control: "automatic", name: "Darts", publicName: "Darts", detail: "Holes in the wall", reason: "Test",
    trigger, once: false, hidden: false, stop: false, blocked: false, reveal: true, damage, location: 3, automatic: [], ...area && { field: { ...table.field!, from: { x: area[0], y: area[1] }, to: { x: area[2], y: area[3] } } } });
  const spring = async () => { const [{ id, version }] = await hazards(); await table.hazard({ op: "manage", id, version, decision: "Trigger", reason: "Click" }); };
  const place = (npc: number, x: number, y: number, prior?: { id: string; version: number }) => executeCommand("god", { ...table.at(), request: randomUUID(), action: { kind: "interact", operation: {
    op: "configure", prior: prior && { id: prior.id, version: prior.version }, type: "person", name: npc === guard ? "Guard" : "Far guard", description: "", contents: "", notes: "", visibility: "public", readers: [], control: "default", width: 1, height: 1, automatic: false,
    locked: false, open: false, deposit: false, take: false, where: { ...table.field!, x, y }, person: { npc, role: "", relationships: "", choices: [] } } } });
  const hurt = async () => [await lost(hero), await lost(guard), await lost(far)];

  // Without a map, everyone in the Scene is close.
  await open(hero, guard); await trap("manual", 1); await spring();
  assert.deepEqual(await hurt(), [1, 1, 0]);

  // On a map, only the ones standing in the area, and an NPC who walks into an armed trap sets it off.
  await open(hero, guard, far); await map({ [hero]: { x: 5, y: 5 } }); await place(guard, 6, 5); await place(far, 20, 20);
  await trap("manual", 2, [4, 4, 7, 7]); await spring();
  assert.deepEqual(await hurt(), [3, 3, 0]);
  const [{ target }] = await rows<{ target: { id: string; version: number } }>(
    "select t target from tabletop_map_state m, jsonb_array_elements(m.details->'targets') t where m.session_id=$1 and t->'person'->>'npc'=$2 order by m.id desc limit 1", [table.session, String(far)]);
  await trap("entry", 4, [30, 30, 31, 31]); await place(far, 30, 30, target);
  assert.deepEqual(await hurt(), [3, 3, 4]);

  // In a fight, Creatures too.
  await open(hero, guard, far); await map({ [hero]: { x: 5, y: 5 } });
  await start({ character: hero, at: { x: 5, y: 5 } }, { character: guard, at: { x: 6, y: 5 } }, { character: far, at: { x: 20, y: 20 } }, { creature: horse, at: { x: 5, y: 6 } });
  await trap("manual", 2, [4, 4, 7, 7]); await spring();
  assert.deepEqual(await hurt(), [5, 5, 4]);
  const beast = who(await battle(), "Horse").id;
  const [{ state }] = await rows<{ state: string }>("select local_state_json::text state from campaign_session_encounter_participant where character_id=$1", [beast]);
  assert.match(state, /"totalDamage":\s*2/);
});

test("41: a player decides who sees a roll, within what the G.O.D. allows", async () => {
  const id = await caster("Secretive", 20), friend = await character("Friend", "bob"), { executeCommand } = await import("@/features/tabletop-session/service");
  const { submitResponse } = await import("@/features/tabletop-multiplayer/rolls"), { results } = await import("@/features/tabletop-multiplayer/audience");
  const { readRollLedgerInTransaction } = await import("@/features/tabletop-operations/roll-runtime-service");
  const say = (action: Record<string, unknown>, player?: { id: number; user: string }) => executeCommand(player?.user ?? "god", { ...table.at(), player: player?.id, request: randomUUID(), action });
  const me = { id, user: "ann" }, stamp = () => ({ session: table.session, revision: 0, scene: table.scene });
  const roll = (total: number, visibility: "table" | "private", viewers?: number[]) => { dice.push(total); return db.transaction(tx => submitResponse(tx, "ann", id, stamp(), { kind: "general", method: "random", visibility, viewers, idempotencyKey: randomUUID().replaceAll("-", "") })); };
  const cards = (user: string, player: number) => db.transaction(tx => results(tx, { ...table.at(), user, player, status: "active" }));
  const seenBy = async (user: string, player: number) => (await cards(user, player)).filter(card => !card.mine).map(card => card.original);
  const godSees = async () => (await db.transaction(tx => readRollLedgerInTransaction(tx, { campaignId: table.campaign, userId: "god", readAs: "god-owner", canRecordGodOnly: true }, table.session))).rolls.map(r => r.resultTotal).reverse();
  const other = await character("Stranger", "bob");

  await open(id, friend, other);
  await roll(11, "table"); await roll(22, "private"); await roll(33, "private", [friend]);
  assert.deepEqual(await seenBy("bob", friend), [33, 11]);
  assert.deepEqual(await seenBy("bob", other), [11], "a chosen person is one Character, not everyone their player owns");
  assert.deepEqual(await godSees(), [11, 22, 33]);
  // Someone else's result carries no label, check or note.
  assert.deepEqual((await cards("bob", friend)).map(c => c.label), [null, null]);
  await assert.rejects(roll(44, "private", [id]), /no longer in this gathering/);
  dice.length = 0;

  // The standing choice covers a Spell and the rolls of a fight.
  await say({ kind: "rollReach", to: "people", characters: [friend], revision: 0 }, me);
  const fight = async (total: number) => {
    await start(id, { creature: horse });
    const beast = who(await battle(), "Horse").id;
    await order({ op: "balance", actor: beast, value: initiative(await battle(), id).currentInitiative, reason: "Same moment" }); await order({ op: "step" });
    const use = await seen(async (tx, c, b) => {
      const source = (await list(tx, c, b, id)).options.find(o => o.kind === "spell")!, pick = { key: source.key, target: beast, spell: [[beast]] };
      return { ...pick, review: (await inspectSource(tx, c, b, id, pick)).review.review };
    });
    await order({ op: "choose", actor: id, pick: { source: "authored", use } }, me);
    dice.push(total); await order({ op: "choose", actor: beast, pick: { source: "hold" } });
    await order({ op: "respond", actor: beast, opportunity: (await mine(beast)).id, choice: "decline" });
    await finish(id); await order({ op: "resolve" });
    const done = (await battle()).work.find(w => w.actor === id && !w.settled);
    if (done?.plan) await order({ op: "ruleEffect", work: done.id, decision: "decline", reason: "Enough" });
    await order({ op: "finish", reason: "Enough" }); await order({ op: "reconcile", reason: "Enough" });
  };
  await fight(55);
  assert.deepEqual(dice, []);
  assert.deepEqual(await seenBy("bob", friend), [55, 33, 11]);
  assert.deepEqual(await seenBy("bob", other), [11]);
  assert.equal((await godSees()).at(-1), 55);
  // Taking it back hides it again.
  const card = (await cards("ann", id)).find(c => c.original === 55)!;
  assert.deepEqual([card.mine, card.selected], [true, [friend]]);
  await say({ kind: "result", roll: card.id, characters: [], revision: card.revision, confirmed: "yes" }, me);
  assert.deepEqual(await seenBy("bob", friend), [33, 11]);

  // The G.O.D. decides what is allowed, for new rolls.
  await assert.rejects(say({ kind: "rollPolicy", mode: "table", revision: 0 }, me));
  await say({ kind: "rollPolicy", mode: "table", revision: 0 });
  await assert.rejects(roll(66, "private"), /shows every roll to the table/); dice.length = 0;
  await say({ kind: "rollPolicy", mode: "private", revision: 1 });
  await assert.rejects(roll(77, "table"), /keeps rolls between the roller/); dice.length = 0;
  await assert.rejects(say({ kind: "result", roll: card.id, characters: [friend], revision: card.revision + 1, confirmed: "yes" }, me), /keeps rolls between the roller/);
  await roll(88, "private");
  assert.deepEqual(await seenBy("bob", friend), [33, 11]);
  assert.equal((await godSees()).at(-1), 88);
});

/** The G.O.D. sets the damage of one part, and the total along with it. */
async function mend(id: number, part: string, damage = 0) {
  const { data, review } = await seen((tx, c, b) => inspectRecords(tx, c, b, id));
  await order({ op: "correct", actor: id, review, reason: "Healed", correction: { kind: "damage", key: data.damage.find(t => t.name === part)!.key, value: damage, includeTotal: true } });
}
const hold = async (...ids: number[]) => { for (const id of ids) { const player = (await battle()).actors.find(a => a.id === id)!.player; await order({ op: "choose", actor: id, pick: { source: "hold" } }, player ? { id, user: player } : undefined); } };
const actorOf = async (id: number) => (await battle()).actors.find(a => a.id === id)!;
const balance = async (id: number) => initiative(await battle(), id).currentInitiative;

test("9, 10: someone healed comes round by a recovery roll or the G.O.D., with half their Initiative, once a Round", async () => {
  // Dexterity 20 gives 15 Initiative, so Slow waits while Quick chooses at 18.
  const quick = await character("Quick", "bob"), slow = await character("Slow", "ann", { DEX: 20 });
  await open(quick, slow); await start(quick, slow);
  await ruin(slow, "Head"); await hold(quick); await order({ op: "step" });
  assert.equal((await actorOf(slow)).unable, "incapacitated");
  await assert.rejects(order({ op: "wake", actor: slow }), /Something still keeps them unconscious/);
  await mend(slow, "Head");
  assert.deepEqual([(await actorOf(slow)).unable, (await actorOf(slow)).mayWake], ["incapacitated", true]);
  await assert.rejects(order({ op: "wake", actor: slow }, { id: slow, user: "ann" }));
  dice.push(2); await order({ op: "wake", actor: slow, target: 50 });
  assert.equal((await actorOf(slow)).unable, "incapacitated");
  const left = await balance(slow);
  await order({ op: "wake", actor: slow, target: 50 });
  assert.equal((await actorOf(slow)).unable, undefined);
  assert.ok((await log()).includes("Slow is conscious again · +8 Initiative"));
  assert.equal(await balance(slow), left + 8);
  // Down and awake again in the same Round: no second half.
  await ruin(slow, "Head"); await order({ op: "step" });
  const kept = await balance(slow);
  await mend(slow, "Head"); await order({ op: "wake", actor: slow });
  assert.deepEqual([(await actorOf(slow)).unable, await balance(slow)], [undefined, kept]);

  // With conditions fully automatic nobody is asked.
  await open(quick, slow); await start(quick, slow);
  await order({ op: "policy", settings: { preset: "assisted", overrides: { round: "manual", conditions: "automatic" } }, reason: "Quicker" });
  await ruin(slow, "Head"); await hold(quick); await order({ op: "step" });
  await mend(slow, "Head");
  assert.deepEqual([(await actorOf(slow)).unable, await balance(slow)], [undefined, 8]);
});

test("11, 12: paralysis keeps the balance, and half comes back only after a new Round began", async () => {
  const quick = await character("Quick", "bob"), stiff = await character("Stiff", "ann");
  await open(quick, stiff); await start(quick, stiff);
  await order({ op: "balance", actor: stiff, value: 8, reason: "Spent 10" });
  await order({ op: "freeze", actor: stiff, aware: true, reason: "Venom" });
  await order({ op: "recover", actor: stiff, mayStop: false, reason: "Over" });
  assert.equal(await balance(stiff), 8);
  await order({ op: "freeze", actor: stiff, aware: true, reason: "Venom" });
  await order({ op: "choose", actor: quick, pick: { source: "pass" } }, { id: quick, user: "bob" });
  await order({ op: "round" });
  assert.equal(await balance(stiff), 8);
  for (const mayStop of [false, true]) {
    await order({ op: "recover", actor: stiff, mayStop, reason: "Over" });
    assert.equal(await balance(stiff), 8 + 9);
    await order({ op: "freeze", actor: stiff, aware: true, reason: "Again" });
  }
});

/** Everyone waits until the next Round begins. */
async function nextRound() {
  for (let i = 0; i < 40; i++) {
    const b = await battle(), round = b.engine.runtime.roundNumber, idle = ordinary(b);
    if (idle.length) await hold(idle[0]);
    else if (b.engine.participants.some(p => p.participationStatus === "active" && p.currentInitiative > 0)) await order({ op: "step" });
    else { await order({ op: "round" }); assert.equal((await battle()).engine.runtime.roundNumber, round + 1); return; }
  }
  assert.fail("the Round never ends");
}
test("19: giving something up by choice costs only what was already spent", async () => {
  const mage = await caster("Mage", 20), slow = await character("Slow", "bob", { DEX: 20 });
  const mana = async () => (await rows<{ n: number }>("select coalesce(sum(mana_spent),0)::float n from campaign_character_active_mana where character_id=$1", [mage]))[0].n;
  const quit = (user = "ann") => order({ op: "giveUp", actor: mage }, { id: mage, user });
  /** Slow only comes in at 15, so whatever Mage began at 18 has used 3 by then. */
  const begin = async () => { await open(mage, slow); await start(mage, slow); };
  await begin();
  await assert.rejects(quit(), /isn't in the middle of anything/);
  const use = await seen(async (tx, c, b) => {
    const source = (await list(tx, c, b, mage)).options.find(o => o.kind === "spell")!, pick = { key: source.key, target: slow, spell: [[slow]] };
    return { ...pick, review: (await inspectSource(tx, c, b, mage, pick)).review.review };
  });
  await order({ op: "choose", actor: mage, pick: { source: "authored", use } }, { id: mage, user: "ann" });
  const spell = cast(await battle(), mage), used = await mana();
  assert.ok(spell.originalInitiativeCost > 3 && used > 0);
  await order({ op: "step" });
  await assert.rejects(quit(), /pending responses/);
  await order({ op: "respond", actor: slow, opportunity: (await windowsOf())[0].id, choice: "decline" }, { id: slow, user: "bob" });
  await assert.rejects(order({ op: "giveUp", actor: mage }), /belongs to the Player/);
  await assert.rejects(order({ op: "giveUp", actor: mage }, { id: slow, user: "bob" }));
  await quit();
  const b = await battle();
  assert.deepEqual([cast(b, mage).status, initiative(b, mage).currentInitiative, await mana()], ["abandoned", 15, used]);
  assert.ok(ordinary(b).includes(mage), "they may choose something else at once");
  assert.ok((await log()).includes("Mage gave up " + spell.label + "."));
  // Work that only the G.O.D. described.
  await begin();
  await order({ op: "offer", actor: mage, label: "Bar the door", cost: 9, reason: "A heavy beam" });
  await order({ op: "choose", actor: mage, pick: { source: (await battle()).offers[0].id } }, { id: mage, user: "ann" });
  await order({ op: "step" }); await quit();
  assert.deepEqual([await balance(mage), ordinary(await battle()).includes(mage)], [15, true]);
});

/** One person gets hold of another, as the G.O.D. rules it. */
async function grabbed(holder: number, captive: number, ...others: number[]) {
  const player = (await actorOf(holder)).player;
  await order({ op: "choose", actor: holder, pick: { source: "Grapple", target: captive } }, player ? { id: holder, user: player } : undefined); await hold(captive, ...others);
  await order({ op: "step" });
  const b = await battle(); await order({ op: "grip", work: b.rulings![0].work, success: true, reason: "Caught" });
  assert.equal((await actorOf(captive)).heldBy, holder);
}
test("13, 15, 16, 17: a captive walks free from the unconscious, breaks free from the paralyzed, and ties go to the holder", async () => {
  const holder = await character("Holder", "god", {}, true), captive = await character("Captive", "ann");
  const rolls = async () => (await rows<{ n: number }>("select count(*)::int n from campaign_session_roll where session_id=$1", [table.session]))[0].n;
  const hold1 = async () => { await open(holder, captive); await start(holder, captive); await grabbed(holder, captive); };
  /** The captive tries to get out at 10. The holder waits. */
  const escape = async (...numbers: number[]) => {
    await nextRound();
    const limp = !!(await actorOf(holder)).frozen;
    for (const id of limp ? [captive] : [holder, captive]) await order({ op: "balance", actor: id, value: 10, reason: "Test" });
    while (!ordinary(await battle()).includes(captive)) await order({ op: "step" });
    dice.push(...numbers);
    await order({ op: "choose", actor: captive, pick: { source: "Strength" } }, { id: captive, user: "ann" });
    if (!limp) await hold(holder);
    await order({ op: "step" });
    assert.deepEqual(dice, []);
    return (await actorOf(captive)).heldBy;
  };
  // Ruling 15: with a captive, the holder may still strike someone else.
  await hold1();
  const free = await seen(async (tx, c, b) => (await list(tx, c, b, holder)).options.filter(o => !o.unavailable).map(o => o.name));
  assert.ok(free.includes("Punch · left") && free.includes("Kick · right"));
  await hold1(); await hold(holder);
  await ruin(holder, "Head"); await order({ op: "round" });
  assert.equal((await actorOf(captive)).heldBy, undefined);
  await rows("delete from campaign_character_active_health_pool where character_id=$1", [holder]); await rows("update campaign_character_active_health set total_damage=0 where character_id=$1", [holder]);
  await hold1();
  // Equal successes, or both on double zero: still held. Double zero by the captive alone beats a tie.
  assert.equal(await escape(95, 95), holder);
  assert.equal(await escape(100, 100), holder);
  assert.equal(await escape(100, 95), undefined);
  await hold1();
  await order({ op: "freeze", actor: holder, aware: true, reason: "Venom" });
  assert.equal((await actorOf(captive)).heldBy, holder);
  const before = await rolls();
  assert.equal(await escape(), undefined);
  assert.deepEqual([await balance(captive), await rolls()], [9, before]);
});

test("15: a weapon needs a hand that isn't holding anyone", async () => {
  const holder = await character("Brawler", "god", {}, true), captive = await character("Clerk", "ann"), other = await character("Porter's friend", "god", {}, true);
  const { readyOwnedWeaponInTransaction } = await import("@/features/items/equipment-state-service"), weapons = { staff: await item("Bo Staff"), knife: await item("Dagger") };
  // The starter weapons have no Initiative cost yet, so these get one.
  await rows("update weapon_profiles set initiative_cost=3 where item_id=any($1)", [Object.values(weapons)]);
  for (const itemId of Object.values(weapons)) {
    await insert("campaign_character_item", { character_id: holder, item_id: itemId, quantity: 1, unit_cost_credits: 1 });
    await db.transaction(tx => readyOwnedWeaponInTransaction(tx, { characterId: holder, itemId, instanceId: null, wieldedQuantity: 1 }));
  }
  await open(holder, captive, other); await start(holder, captive, other);
  // Neither has a Skill linked to it, which is asked about only once the hands are free.
  const ready = async (weapon: string, target: number, yes = true) => assert.rejects(seen(async (tx, c, b) => {
    const source = (await list(tx, c, b, holder)).options.find(o => o.kind === "weapon" && o.name.includes(weapon))!;
    return inspectSource(tx, c, b, holder, { key: source.key, target, mode: source.rangeMode === "hybrid" ? "melee" : undefined, distance: 1 });
  }), yes ? /governing check/ : /need a free hand/);
  await ready("Bo Staff", other); await ready("Dagger", other);
  await grabbed(holder, captive, other);
  await ready("Dagger", other); await ready("Bo Staff", other, false);
  // Striking the captive is part of the hold.
  await ready("Bo Staff", captive);
  await order({ op: "hands", actor: holder, hands: "two-handed", reason: "Both arms around them" });
  await ready("Dagger", other, false);
});

test("14, 34, 35: overload and a captive slow someone down, and the G.O.D. may say otherwise", async () => {
  const { pace } = await import("@/features/tabletop-battle/load");
  const porter = await character("Porter", "ann"), captive = await character("Bundle", "god", {}, true);
  const weigh = (id: number, weight: number | null) => rows("update campaign_character_profile set weight=$2 where character_id=$1", [id, weight]);
  const speed = () => seen(async (tx, c, b) => { const { capacity, load, speed } = await pace(tx, c, b, b.actors.find(a => a.id === porter)!); return [load.percent, Number((speed / capacity.baseMovement).toFixed(3)), load.unknown ?? false]; });
  // One pound of their own, so what someone owns is weighed along with the captive.
  const [{ id: pound }] = await rows<{ id: number }>("select id from items where weight=1 and weight_unit='lb' and created_by_user_id is null order by id limit 1");
  await insert("campaign_character_item", { character_id: porter, item_id: pound, quantity: 1, unit_cost_credits: 1 });
  await open(porter, captive); await map({ [porter]: { x: 5, y: 5 } });
  await start({ character: porter }, { character: captive, at: { x: 6, y: 5 } });
  assert.deepEqual(await speed(), [100, 1, false]);
  await grabbed(porter, captive);
  // Nobody wrote down what the captive weighs, so the G.O.D. is asked.
  assert.deepEqual(await speed(), [0, 0, true]);
  const go = async () => order({ op: "choose", actor: porter, pick: { source: "move", path: [{ x: 4, y: 5 }] } }, { id: porter, user: "ann" });
  await assert.rejects(go(), /Ask the G.O.D. to set how fast/);
  // Strength 25 carries 250. Each full 10% over that takes 20% of normal, down to nothing.
  for (const [weight, percent] of [[250, 100], [275, 80], [299, 80], [300, 60], [325, 40], [350, 20], [375, 0], [900, 0]]) {
    await weigh(captive, weight - 1);
    assert.deepEqual(await speed(), [percent, percent / 100, false], weight + " lb");
  }
  await assert.rejects(go(), /carries too much to move/);
  await order({ op: "load", actor: porter, movement: 100, reason: "A cart" });
  assert.deepEqual(await speed(), [100, 1, false]);
  await order({ op: "load", actor: porter, movement: null, reason: "The cart broke" });
  await weigh(captive, 275);
  // One square of 3 feet at 80% of 3 feet for each Initiative costs 2 instead of 1. The captive comes along.
  const before = await balance(porter);
  await go(); await order({ op: "step" });
  assert.equal(await balance(porter), before - 2);
  assert.deepEqual([(await actorOf(porter)).at, (await actorOf(captive)).at], [{ x: 4, y: 5 }, { x: 5, y: 5 }]);
});

/** A Creature's first attack hits. The number rolled names the place. Returns what is left to decide, if anything. */
async function bitten(beast: number, id: number, roll = 95) {
  const player = (await actorOf(id)).player;
  await order({ op: "balance", actor: beast, value: await balance(id), reason: "Same moment" });
  while (!ordinary(await battle()).includes(beast)) await order({ op: "step" });
  dice.push(roll); await order(await strike(beast, id));
  for (let i = 0; i < 20; i++) {
    const b = await battle(), work = b.work.findLast(w => w.actor === beast && !w.settled), span = b.engine.pendingActions.find(a => a.id === work?.id), window = (await windowsOf())[0], idle = ordinary(b)[0];
    if (!work && !b.sealed.length) return;
    if (window && window.responder !== id) await order({ op: "awareness", opportunity: window.id, allow: false, reason: "Nobody steps in" });
    else if (window) await order({ op: "respond", actor: id, opportunity: window.id, choice: "decline" }, player ? { id, user: player } : undefined);
    else if (work?.plan) return work;
    else if (span?.status === "completed") await order({ op: "resolve" });
    else if (idle) await hold(idle);
    else await order({ op: "step" });
  }
  assert.fail("the attack never lands");
}
/** The Rattlesnake of the library, with what its bite does written down for this test. */
let snake = 0;
async function writeBite(damage: string, damageType: string, onHitEffects: object[] = []) {
  [{ id: snake }] = await rows<{ id: number }>("update creatures set is_system_canon=true, canon_marked_by_user_id='god', canon_marked_at=now() where canonical_name='Rattlesnake' returning id");
  await rows("insert into campaign_creature (campaign_id, creature_id) values ($1,$2) on conflict do nothing", [table.campaign, snake]);
  await rows("update creature_attacks set damage=$2, damage_type=$3, special_effect='', authoring_json=$4 where creature_id=$1", [snake, damage, damageType, JSON.stringify({ schemaVersion: 1, initiativeCost: 2, mode: "melee",
    range: { unit: "feet", reach: 5, short: null, medium: null, long: null }, magical: false, magic: null, onHitEffects })]);
}

test("36, 37: one piece for each armor layer, and layers that go together protect together", async () => {
  const id = await character("Knight", "ann"), { setStackEquipmentStateInTransaction } = await import("@/features/items/equipment-state-service");
  // Three pieces for the torso, with the numbers of the owner's example.
  const [plate, shirt, spare] = await rows<{ id: number; name: string }>("select i.id, i.name from items i join armor_profiles a on a.item_id=i.id where a.coverage='Torso' order by i.id limit 3");
  await rows("delete from item_armor_damage_modifiers where item_id=any($1)", [[plate.id, shirt.id, spare.id]]);
  for (const [{ id: what }, layer, soak] of [[plate, "Plate", 6], [shirt, "Padding", 2], [spare, "Padding", 3]] as const) {
    await rows("update armor_profiles set armor_layer=$2, base_soak=$3 where item_id=$1", [what, layer, soak]);
    await insert("campaign_character_item", { character_id: id, item_id: what, quantity: 2, unit_cost_credits: 1 });
  }
  const wear = (what: { id: number }, quantity = 1) => db.transaction(tx => setStackEquipmentStateInTransaction(tx, { characterId: id, itemId: what.id, state: "worn", quantity }));
  await wear(plate); await wear(shirt);
  await assert.rejects(wear(shirt, 2), { message: "Only one " + shirt.name + " fits on the Padding layer." });
  await assert.rejects(wear(spare), { message: shirt.name + " already covers the same part on the Padding layer. Take it off before wearing " + spare.name + "." });
  // The groin belongs to the Torso's Health, but these pieces don't reach it.
  const { anatomy } = await table.health(id), spot = (name: string) => anatomy.hitLocations.find(l => l.name === name)!.result;
  await writeBite("9", "Fire");
  const hurt = async () => {
    await open(id); await start(id, { creature: snake });
    const before = await lost(id), beast = who(await battle(), "Rattlesnake").id;
    assert.equal(await bitten(beast, id, 90 + spot("Chest")), undefined);
    await order({ op: "finish", reason: "Enough" }); await order({ op: "reconcile", reason: "Enough" });
    return await lost(id) - before;
  };
  const both = await hurt();
  await wear(shirt, 0); const alone = await hurt();
  await wear(plate, 0); const none = await hurt();
  assert.deepEqual([none - alone, none - both], [6, 8]);
});

test("a bonus or penalty to damage and Soak counts when someone is hit", async () => {
  const id = await character("Bare", "ann"), { anatomy } = await table.health(id), chest = anatomy.hitLocations.find(l => l.name === "Chest")!.result;
  await writeBite("9", "Piercing");
  const hurt = async (...changes: ["beast" | "id", "damage" | "soak", number][]) => {
    await open(id); await start(id, { creature: snake });
    const before = await lost(id), beast = who(await battle(), "Rattlesnake").id;
    for (const [whose, what, amount] of changes) await order({ op: "affect", actor: whose === "id" ? id : beast, name: what, what, amount, lasts: "scene", reason: "Test" });
    assert.equal(await bitten(beast, id, 90 + chest), undefined);
    await order({ op: "finish", reason: "Enough" }); await order({ op: "reconcile", reason: "Enough" });
    return await lost(id) - before;
  };
  const plain = await hurt();
  assert.equal(await hurt(["beast", "damage", 4]), plain + 4);
  assert.equal(await hurt(["beast", "damage", -2]), plain - 2);
  assert.equal(await hurt(["beast", "damage", 4], ["id", "soak", 3]), plain + 1);
});

test("39: Fate Points are given, or rolled once and worked out the way the G.O.D. chose", async () => {
  const { rollFatePointsInTransaction } = await import("@/features/characters/fate-point-service"), roll = (id: number) => db.transaction(tx => rollFatePointsInTransaction(tx, id));
  const setup = (method: string, share: string | null, rounding: string | null) => rows("update campaign set fate_point_method=$2, fate_point_share=$3, fate_point_rounding=$4 where id=$1", [table.campaign, method, share, rounding]);
  const saved = async (id: number) => (await rows<{ fate_roll: number; fate_points: number }>("select fate_roll, fate_points from campaign_character_profile where character_id=$1", [id]))[0];
  const given = await character("Given", "ann");
  await assert.rejects(roll(given), /does not roll/);
  for (const [share, rounding, points] of [["full", null, 7], ["half", "up", 4], ["half", "down", 3]] as const) {
    await setup("Rolled", share, rounding);
    const id = await character("Lucky " + points, "ann");
    dice.push(7); assert.deepEqual(await roll(id), { fateRoll: 7, fatePoints: points });
    assert.deepEqual(await saved(id), { fate_roll: 7, fate_points: points });
    await assert.rejects(roll(id), /already rolled/);
  }
  await setup("Assigned", null, null);
});

test("29, 30, 31: one poison system: a venom written down works by itself, everything else asks the G.O.D.", async () => {
  const { readActivePoisons } = await import("@/features/poison/poison-service");
  await insert("campaign_allowed_system", { campaign_id: table.campaign, system: "Derived Abilities", sort_order: 0 });
  await rows("update derived_ability set is_system_canon=true, canon_marked_by_user_id='god', canon_marked_at=now() where name='Poison Resistance'");
  const victim = await character("Victim", "ann"), tough = await character("Tough", "bob", { CON: 40 });
  const poisons = async (id: number) => (await seen((tx, c, b) => readActivePoisons(tx, b.encounter, id))).map(p => [p.name, p.amount, p.left]);
  const dose = (actor: number, name: string, checked = false) => order({ op: "poison", actor, name, amount: 1, every: "combat-rounds", times: 3, first: "next-interval", location: 3, checked, reason: "Bitten" });
  await open(victim, tough); await start(victim, tough);
  await assert.rejects(order({ op: "poison", actor: victim, name: "Mine", amount: 1, every: "combat-rounds", times: 3, first: "next-interval", checked: true, reason: "No" }, { id: victim, user: "ann" }));
  await dose(victim, "Snake venom");
  assert.deepEqual([await poisons(victim), await lost(victim)], [[["Snake venom", 1, 3]], 0]);
  await nextRound();
  assert.deepEqual([await poisons(victim), await lost(victim)], [[["Snake venom", 1, 2]], 1]);
  // Nobody has written down what a second poison or Poison Resistance does.
  await assert.rejects(dose(victim, "Spider venom"), /Already poisoned by Snake venom/);
  await dose(victim, "Spider venom", true);
  await assert.rejects(dose(tough, "Snake venom"), /Poison Resistance: its effect isn't written down yet/);
  await dose(tough, "Snake venom", true);
  await nextRound();
  assert.deepEqual([await lost(victim), await lost(tough)], [3, 1]);
  const [{ id }] = await seen((tx, c, b) => readActivePoisons(tx, b.encounter, victim));
  await order({ op: "cure", actor: victim, poison: id, reason: "Antidote" });
  await assert.rejects(order({ op: "cure", actor: victim, poison: id, reason: "Again" }), /already ended/);
  await nextRound();
  assert.deepEqual([await poisons(victim), await lost(victim)], [[["Spider venom", 1, 1]], 4]);

  // The bite pierces and its venom is poison, each with its own Damage Type.
  await writeBite("2", "Piercing", [{ effectKey: "venom", schemaVersion: 1, sortOrder: 0, effect: { kind: "health.damage", amount: 1, application: "full-body", damageType: "Poison",
    timing: { mode: "over-time", frequency: "combat-rounds", applications: 2, firstApplication: "next-interval" } } }]);
  const fresh = await character("Fresh", "ann"), hardy = await character("Hardy", "bob", { CON: 40 });
  await open(fresh, hardy); await start(fresh, hardy, { creature: snake });
  const beast = who(await battle(), "Rattlesnake").id;
  assert.equal(await bitten(beast, fresh), undefined);
  const bite = await lost(fresh);
  assert.ok(bite > 0); assert.deepEqual((await poisons(fresh)).map(p => p.slice(1)), [[1, 2]]);
  await nextRound();
  assert.equal(await lost(fresh), bite + 6, "1 in each of the six parts");
  const waiting = await bitten(beast, hardy);
  assert.ok(waiting?.plan, "Poison Resistance needs the G.O.D.");
  assert.deepEqual(await poisons(hardy), []);
});

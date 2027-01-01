// Spells made up or changed during play, with the tabletop Spell calculator.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { dice, initiative, openTable } from "../fixtures/table.mjs";
import type { SpellDocument } from "@/features/spell-construction/models/spell";

const table = await openTable("table_spells"), { battle, character, db, insert, open, order, pool, rows, seen, start } = table;
const { putAwayTableSpellInTransaction, readSpellTableInTransaction, readyTableSpellInTransaction } = await import("@/features/tabletop-spells/service");
const { castAtTable, openAtTable } = await import("@/features/spell-construction/at-the-table");
const { createEmptySpell } = await import("@/features/spell-construction/utilities/spellFactory");
const { executeCharacterSpellCastInCallerTransaction, prepareCharacterSpellCastInTransaction } = await import("@/features/characters/character-spell-runtime-service");
const { list, inspectSource } = await import("@/features/tabletop-battle/source");
const { ordinary } = await import("@/features/tabletop-battle/state");
const { decisions } = await import("@/features/tabletop-battle/resolve");
const { windows } = await import("@/features/tabletop-battle/response");
const { optionsForRuling } = await import("@/features/tabletop-battle/source-ruling");
after(() => pool.end());

const skill = async (name: string) => (await rows<{ id: number }>("select id from skill where name=$1 and created_by_user_id is null", [name]))[0].id;
/** A Master of Spellcraft who knows Scorching Ray, and has Fire as their only Sphere. */
async function caster(name: string) {
  const id = await character(name, "ann");
  await rows("update campaign_character_profile set base_magic_steps=4 where character_id=$1", [id]);
  let parent: number | null = null;
  for (const name of ["Spellcraft", "Fire", "Scorching Ray"]) parent = await insert("campaign_character_skill_allocation", { character_id: id, skill_id: await skill(name), points: 25, parent_allocation_id: parent });
  await insert("campaign_character_skill_allocation", { character_id: id, skill_id: await skill("Channeling"), points: 20 });
  return id;
}
const look = (id: number, user = "ann") => db.transaction(tx => readSpellTableInTransaction(tx, user, id));
const ready = (characterId: number, from: string | null, spell: SpellDocument, { user = "ann" } = {}) => db.transaction(tx => readyTableSpellInTransaction(tx, user, { characterId, from, spell }));
const hurts = (spell: SpellDocument) => spell.containers.flatMap(({ effects }) => effects).find(({ ruleId }) => ruleId === "damage")!;
const request = (id: number, tableSpellId: number, groups: Record<string, number[]> = {}, target?: number) =>
  ({ casterCharacterId: id, source: { kind: "table" as const, tableSpellId }, selections: { targetGroups: groups, applications: {} }, target });
const plan = (...given: Parameters<typeof request>) => db.transaction(tx => prepareCharacterSpellCastInTransaction(tx, request(...given), "ann")).then(found => found.plan);
const cast = (roll: number, ...given: Parameters<typeof request>) => { dice.push(roll); return db.transaction(tx => executeCharacterSpellCastInCallerTransaction(tx, request(...given), "ann", true)); };
/** Scorching Ray with this much more damage. */
async function stronger(id: number, more: number) {
  const [known] = (await look(id)).known, spell = openAtTable(known.spell, known.level);
  hurts(spell).quantity += more;
  return { known, spell };
}
/** A Spell made from nothing: 4 Fire damage to one person within touch. */
function fresh(frameworkSkillId: number): SpellDocument {
  return { ...createEmptySpell(), name: "Ember Tap", castingSystem: "Spellcraft", frameworkSkillId, containers: [{ id: "one", containerRuleId: "target", rangeRuleId: "touch",
    effects: [{ id: "burn", ruleId: "damage", quantity: 4, damageType: "Fire" }], modifiers: [], durations: [], children: [] }] };
}

test("a known Spell that was changed rolls its own Skill, and costs what the change costs more", async () => {
  const id = await caster("Ann"), friend = await character("Patient", "ann"), { known, spell } = await stronger(id, 3), before = await look(id);
  assert.deepEqual([before.fighting, before.ready, before.known.map(({ spell: { name }, system, level }) => [name, system, level])], [false, null, [["Scorching Ray", "Spellcraft", "Master"]]]);
  assert.deepEqual(before.magic.map(({ system, level, frameworks }) => [system, level, frameworks.filter(({ has }) => has.length).map(({ name, has }) => [name, has])]), [["Spellcraft", "Master", [["Fire", ["Spellcraft"]]]]]);

  const made = await ready(id, known.key, spell), price = castAtTable(spell, known.spell, "Master", "have-spell");
  assert.deepEqual([made.mana, made.initiative, made.from, made.asks], [price.finalCastingMana, price.finalCombatCastingTime, known.key, false]);
  assert.ok(made.mana > castAtTable(openAtTable(known.spell, "Master"), known.spell, "Master", "have-spell").finalCastingMana);
  assert.deepEqual((await look(id)).ready, made);

  const [group] = (await plan(id, made.id)).targetGroups, groups = { [group.id]: [friend] }, shown = await plan(id, made.id, groups);
  assert.deepEqual([shown.ready, shown.check!.fromGod, shown.finalManaCost], [true, false, made.mana]);
  const done = await cast(50, id, made.id, groups);
  assert.deepEqual([done.roll.succeeded, done.finalMana.manaSpent], [true, made.mana]);
  assert.equal((await table.health(friend)).state.totalDamage, hurts(spell).quantity + done.roll.totalSuccesses - 1);
  // The Spell on the sheet is as it was, and this one can be cast again.
  const then = await look(id);
  assert.deepEqual([then.known, then.ready], [before.known, made]);
});

test("taking a part out makes a known Spell cheaper", async () => {
  const id = await caster("Ann"), { known, spell } = await stronger(id, -1), made = await ready(id, known.key, spell);
  assert.ok(made.mana <= castAtTable(openAtTable(known.spell, "Master"), known.spell, "Master", "have-spell").finalCastingMana);
  assert.equal(made.mana, castAtTable(spell, known.spell, "Master", "have-spell").finalCastingMana);
});

test("a new Spell costs more without its Sphere, and rolls like a tier 3 Skill they haven't learned", async () => {
  const id = await caster("Ann"), friend = await character("Patient", "ann"), spheres = (await look(id)).magic[0].frameworks;
  const fire = spheres.find(({ name }) => name === "Fire")!, other = spheres.find(({ has }) => !has.length)!;
  const costs: number[] = [];
  // Intelligence 25 allows 8 Spheres, and 5 allows the one they have.
  assert.equal((await look(id)).magic[0].most, 8);
  for (const [sphere, intelligence, rule] of [[fire, 5, "have-framework"], [other, 25, "no-framework"], [other, 5, "no-open-framework-slot"]] as const) {
    await rows("update campaign_character_attribute set value=$2 where character_id=$1 and attribute_key='INT'", [id, intelligence]);
    const spell = fresh(sphere.id), made = await ready(id, null, spell);
    assert.deepEqual([made.circumstance, made.from, made.spell.sphere, made.mana], [rule, null, sphere.name, castAtTable(spell, null, "Master", rule).finalCastingMana]);
    costs.push(made.mana);
  }
  assert.ok(costs[0] < costs[1] && costs[1] < costs[2], String(costs));
  await rows("update campaign_character_attribute set value=25 where character_id=$1 and attribute_key='INT'", [id]);

  // It rolls its Sphere. Without that Sphere it rolls the Skill of the magic itself, which is further back.
  const far = await ready(id, null, fresh(other.id)), spellcraft = (await plan(id, far.id)).check!;
  const made = await ready(id, null, fresh(fire.id)), [group] = (await plan(id, made.id)).targetGroups, groups = { [group.id]: [friend] }, check = (await plan(id, made.id, groups)).check!;
  assert.deepEqual([[far.rolls, spellcraft.fromGod, spellcraft.target], [made.rolls, check.fromGod, check.target]], [["Spellcraft", false, 50], ["Fire", false, 25]]);
  const done = await cast(25, id, made.id, groups);
  assert.deepEqual([done.roll.succeeded, done.finalMana.manaSpent, (await table.health(friend)).state.totalDamage], [true, made.mana, 4]);
  assert.equal((await cast(24, id, made.id, groups)).roll.succeeded, false);

  // Someone with no Skill for it needs a number from the G.O.D.
  await rows("update skill set primary_attribute='NA' where id=any($1)", [[await skill("Spellcraft"), fire.id]]);
  const waiting = await plan(id, made.id, groups);
  assert.deepEqual([waiting.check!.fromGod, waiting.check!.target, (await look(id)).ready!.rolls], [true, null, null]);
  await assert.rejects(cast(60, id, made.id, groups)); dice.length = 0;
  assert.equal((await cast(60, id, made.id, groups, 60)).roll.succeeded, true);
  await rows("update skill set primary_attribute='INT' where id=any($1)", [[await skill("Spellcraft"), fire.id]]);
});

test("only Spells of this Character, for the people who may cast for them", async () => {
  const id = await caster("Ann"), { known, spell } = await stronger(id, 1), fire = await skill("Fire");
  await assert.rejects(look(id, "bob")); await assert.rejects(ready(id, known.key, spell, { user: "bob" }));
  await assert.rejects(db.transaction(tx => putAwayTableSpellInTransaction(tx, "bob", id)));
  // Any Spell of the game, or one of somebody else.
  const else_ = await caster("Ann too");
  for (const key of ["catalog:999999", "personal:1", (await look(else_)).known[0].key]) await assert.rejects(ready(id, key, spell), /knows/);
  await assert.rejects(ready(id, known.key, openAtTable(known.spell, known.level)), /Nothing is different yet/);
  await assert.rejects(ready(id, null, { ...fresh(fire), castingSystem: "Psyonics" }), /kind of magic/);
  await assert.rejects(ready(id, null, fresh(await skill("Channeling"))), /Choose the Sphere/i);
  await assert.rejects(ready(id, null, { ...fresh(fire), name: " " }), /name/);
  await assert.rejects(ready(id, null, { ...fresh(fire), containers: [] }));
  assert.equal((await look(id)).ready, null);
  // The G.O.D. may do it for them. Another one takes the place of the first.
  const first = await ready(id, known.key, spell, { user: "god" }), second = await ready(id, null, fresh(fire));
  assert.notEqual(first.id, second.id);
  await assert.rejects(plan(id, first.id), /Another Spell is ready/);
  await assert.rejects(plan(else_, second.id), /Another Spell is ready/);
  await db.transaction(tx => putAwayTableSpellInTransaction(tx, "ann", id));
  assert.equal((await look(id)).ready, null);
});

test("in a fight, a changed Spell is cast as it was when it began, and a new one rolls its Sphere", async () => {
  const id = await caster("Ann"), rival = await character("Rival", "god", {}, true), { known, spell } = await stronger(id, 2);
  await open(id); await start({ character: id, side: "ally" }, { character: rival, side: "enemy" });
  const made = await ready(id, known.key, spell), fire = await skill("Fire");
  assert.equal((await look(id)).fighting, true);
  const offered = (ending: string) => seen(async (tx, c, b) => (await list(tx, c, b, id)).options.find(({ name }) => name.endsWith(ending)));
  const options = await seen(async (tx, c, b) => (await list(tx, c, b, id)).options.filter(({ kind }) => kind === "spell").map(({ name }) => name));
  assert.deepEqual(options, ["Scorching Ray", "Scorching Ray (changed)"]);
  const begin = async (key: string) => {
    const pick = await seen(async (tx, c, b) => {
      const { groups } = await import("@/features/tabletop-battle/magic"), ref = (await list(tx, c, b, id)).options.find(option => option.key === key)!.ref;
      const spell = (await groups(tx, id, "ann", ref)).groups.map(() => [rival]), use = { key, target: rival, spell, distance: 1 } as Parameters<typeof inspectSource>[4];
      return { use, review: (await inspectSource(tx, c, b, id, use)).review };
    });
    await order({ op: "choose", actor: id, pick: { source: "authored", use: { ...pick.use, review: pick.review.review } } }, { id, user: "ann" });
    return pick.review;
  };
  const land = async () => {
    for (let i = 0; i < 40; i++) {
      const b = await battle(), span = b.engine.pendingActions.find(a => a.actorCharacterId === id && b.work.some(w => w.id === a.id && !w.settled)), idle = ordinary(b)[0];
      const window = (await seen((tx, c, b) => windows(tx, b, c)))[0];
      if (span?.status === "completed") { await order({ op: "resolve" }); const work = (await battle()).work.find(w => w.id === span.id)!; if (work.plan && !work.settled) await order({ op: "ruleEffect", work: work.id, decision: "approve", reason: "It lands" }); return; }
      if (window) await order({ op: "respond", actor: rival, opportunity: window.id, choice: "decline" }); else if (idle) await order({ op: "choose", actor: idle, pick: { source: "hold" } }); else await order({ op: "step" });
    }
    assert.fail("it never lands");
  };
  const mana = async () => (await look(id)).magic[0].mana, before = await mana(), review = await begin((await offered("(changed)"))!.key);
  assert.deepEqual([review.cost, review.resources.find(({ name }) => /mana/i.test(name))!.amount], [made.initiative, made.mana]);
  // The choice waits for Rival's, so its Spell stays.
  await assert.rejects(ready(id, null, fresh(fire)), /waits for the others/);
  await assert.rejects(db.transaction(tx => putAwayTableSpellInTransaction(tx, "ann", id)), /waits for the others/);
  await order({ op: "choose", actor: rival, pick: { source: "hold" } });
  // Once it has begun, something else can be made ready. The first goes on as it was.
  const other = await ready(id, null, fresh(fire));
  await land();
  assert.equal(await mana(), before - made.mana);
  const dealt = (await table.health(rival)).state.totalDamage;
  assert.ok(dealt >= hurts(spell).quantity, String(dealt));

  const fresher = (await offered("(new)"))!, asked = async () => (await seen((tx, c, b) => optionsForRuling(tx, c, b, id))).options.map(({ name }) => name);
  assert.ok(!(await asked()).includes(fresher.name), "the G.O.D. isn't asked for a number it doesn't need");
  const turn = async () => { while (!ordinary(await battle()).includes(id)) { const idle = ordinary(await battle())[0]; if (idle) await order({ op: "choose", actor: idle, pick: { source: "hold" } }); else if (initiative(await battle(), id).currentInitiative <= 0) await order({ op: "round" }); else await order({ op: "step" }); } };
  await turn();
  await begin(fresher.key); await land();
  assert.equal(await mana(), before - made.mana - other.mana);
  // A 95 against 25 is 8 successes: 4 damage and 1 for each one more, where the roll's last digit points.
  const { state, anatomy } = await table.health(rival), poolKey = anatomy.hitLocations.find(({ result }) => result === 5)!.poolKey;
  assert.deepEqual([state.totalDamage, state.pools.find(pool => pool.poolKey === poolKey)!.damage], [dealt + 4 + 7, state.totalDamage]);

  // With no Skill for it, the G.O.D. says what to roll first. Without a roll, they also say where it hits.
  await rows("update skill set primary_attribute='NA' where id=any($1)", [[await skill("Spellcraft"), fire]]);
  const third = await ready(id, null, { ...fresh(fire), name: "Sure Spark" }), sure = (await offered("Sure Spark (new)"))!;
  assert.ok((await asked()).includes(sure.name));
  await order({ op: "sourceRule", actor: id, key: sure.key, method: "automatic", usable: false, reason: "It can't miss" });
  await rows("update skill set primary_attribute='INT' where id=any($1)", [[await skill("Spellcraft"), fire]]);
  await turn(); await begin(sure.key); await land();
  const [waiting] = await seen((tx, _, b) => decisions(tx, b)), [hit] = waiting.effects;
  assert.deepEqual([hit.target, hit.waiting, hit.location], [rival, true, null]);
  await order({ op: "incoming", work: waiting.work, effect: hit.id, decision: "location", location: 2, reason: "The left arm" });
  await order({ op: "ruleEffect", work: waiting.work, decision: "approve", reason: "It lands" });
  const now = (await table.health(rival)).state;
  assert.deepEqual([now.totalDamage, await mana()], [state.totalDamage + 4, before - made.mana - other.mana - third.mana]);
});

// Life given for Mana, and Spells that cost more Mana than their caster has. See docs/rules/owner-rulings-2027-01-01.md.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { dice, horse, initiative, openTable, who } from "../fixtures/table.mjs";

const table = await openTable("life_for_mana"), { battle, caster, character, db, health, land, open, order, pool, rows, seen, skill, start, strike } = table;
const { giveLifeForManaInTransaction, readActiveManaInTransaction, restoreAllActiveManaInTransaction, spendActiveManaInTransaction } = await import("@/features/active-state/active-mana-service");
const { applyLocalizedDamageInTransaction, healBurnedHpInTransaction, healFullBodyInTransaction } = await import("@/features/active-state/active-health-service");
const { executeCharacterSpellCastInCallerTransaction, prepareCharacterSpellCastInTransaction } = await import("@/features/characters/character-spell-runtime-service");
const { readyTableSpellInTransaction } = await import("@/features/tabletop-spells/service");
const { createEmptySpell } = await import("@/features/spell-construction/utilities/spellFactory");
const { prepareResponses, windows } = await import("@/features/tabletop-battle/response");
after(() => pool.end());

/** A finished Character of ann's, so their life is theirs to give. */
async function mage(name: string, how: Parameters<typeof caster>[1] = {}) {
  const id = await caster(name, how);
  await rows("update campaign_character_profile set creation_completed_at=now() where character_id=$1", [id]);
  return id;
}
const give = (characterId: number, kind: "hit-points" | "constitution", amount: number) => db.transaction(tx => giveLifeForManaInTransaction(tx, { characterId, system: "Spellcraft", kind, amount }));
const mana = (id: number) => db.transaction(tx => readActiveManaInTransaction(tx, id)).then(({ pools: [{ maximumMana, currentMana, manaSpent }] }) => ({ maximumMana, currentMana, manaSpent }));
const keep = async (id: number, left: number) => { const { currentMana } = await mana(id); await db.transaction(tx => spendActiveManaInTransaction(tx, { characterId: id, system: "Spellcraft", amount: currentMana - left })); };
const con = async (id: number) => (await rows<{ value: number; given: number }>("select a.value, p.constitution_given given from campaign_character_attribute a join campaign_character_profile p using (character_id) where character_id=$1 and attribute_key='CON'", [id]))[0];
const burned = async (id: number) => (await rows<{ burned: number }>("select burned_hp burned from campaign_character_active_health where character_id=$1", [id]))[0]?.burned ?? 0;
/** Raw magic: 4 Fire damage to one person within touch, made up on the spot. */
const makesUp = async (id: number) => {
  const spell = { ...createEmptySpell(), name: "Ember Tap", castingSystem: "Spellcraft" as const, frameworkSkillId: await skill("Fire"), containers: [{ id: "one", containerRuleId: "target", rangeRuleId: "touch",
    effects: [{ id: "burn", ruleId: "damage", quantity: 4, damageType: "Fire" as const }], modifiers: [], durations: [], children: [] }] };
  await db.transaction(tx => readyTableSpellInTransaction(tx, "ann", { characterId: id, from: null, spell }));
};
/** What ann is shown of her Character's fight, and what the G.O.D. is shown of them. */
const shown = async (id: number) => (await table.views()).map(view => view?.kind === "battle" ? view.participants.find(p => p.id === id) : undefined).map(p => p && { controls: p.controls, decide: p.decide, raw: p.detail?.pending?.raw });
const windowsOf = () => seen((tx, c, b) => windows(tx, b, c));

test("a hit point gives 25 Mana, makes every part of the body weaker, and no healing but time brings it back", async () => {
  const id = await mage("Giver"), before = await health(id), pools = before.anatomy.pools;
  await keep(id, 0);
  const full = (await mana(id)).maximumMana, given = await give(id, "hit-points", 4), after = await health(id);
  assert.deepEqual([given.mana.pools[0].currentMana, given.health.total.remainingHp], [100, before.view.total.maximumHp! - 4]);
  assert.equal(after.view.total.maximumHp, before.view.total.maximumHp! - 4);
  const sizes = after.anatomy.pools.map(({ maximumHp }) => maximumHp!);
  assert.ok(sizes.every((size, i) => size <= pools[i].maximumHp!) && sizes.some((size, i) => size < pools[i].maximumHp!), String(sizes));
  // Healing brings back damage. It doesn't bring back what was given.
  await db.transaction(tx => applyLocalizedDamageInTransaction(tx, { characterId: id, hitLocationNumber: 3, amount: 2 }, "race"));
  assert.equal((await health(id)).state.totalDamage, 2);
  await db.transaction(tx => healFullBodyInTransaction(tx, id, "race", 1000));
  assert.deepEqual([(await health(id)).view.total.remainingHp, await burned(id)], [before.view.total.maximumHp! - 4, 4]);
  // Time does, in the G.O.D.'s hands.
  await db.transaction(tx => healBurnedHpInTransaction(tx, id, 3));
  assert.deepEqual([(await health(id)).view.total.maximumHp, await burned(id)], [before.view.total.maximumHp! - 1, 1]);
  await db.transaction(tx => healBurnedHpInTransaction(tx, id, 9));
  assert.deepEqual((await health(id)).anatomy.pools, pools);
  // The Mana can go past what they normally hold. Resting doesn't take it away.
  await keep(id, 0); await db.transaction(tx => restoreAllActiveManaInTransaction(tx, id));
  await give(id, "hit-points", 2); await db.transaction(tx => restoreAllActiveManaInTransaction(tx, id));
  assert.deepEqual(await mana(id), { maximumMana: full, currentMana: full + 50, manaSpent: -50 });
  await assert.rejects(give(id, "hit-points", 1000), /only \d+ hit points left/);
  for (const amount of [0, -1, 1.5]) await assert.rejects(give(id, "hit-points", amount), /whole number/);
});

test("a point of Constitution gives 50 Mana and is gone for good, from the value and its maximum", async () => {
  const id = await mage("Giver"), before = await health(id), { getAttributeMaximum } = await import("@/features/characters/character-rules");
  await keep(id, 0);
  const given = await give(id, "constitution", 5);
  assert.deepEqual([given.mana.pools[0].currentMana, given.constitution, await con(id)], [250, { value: 20, given: 5 }, { value: 20, given: 5 }]);
  assert.ok((await health(id)).view.total.maximumHp! < before.view.total.maximumHp!);
  assert.equal(getAttributeMaximum({ attributeCaps: [{ attributeKey: "CON", maxValue: 50 }] }, "CON", (await con(id)).given), 45);
  await db.transaction(tx => healFullBodyInTransaction(tx, id, "race", 1000)); await db.transaction(tx => healBurnedHpInTransaction(tx, id, 50));
  assert.equal((await con(id)).value, 20);
  await assert.rejects(give(id, "constitution", 21), /only 20 points of Constitution/);
});

test("nobody gives life before they are finished, or for magic they don't have", async () => {
  const id = await caster("Draft"), plain = await character("Plain", "ann");
  await rows("update campaign_character_profile set creation_completed_at=now() where character_id=$1", [plain]);
  await assert.rejects(give(id, "hit-points", 1), /Finish creating/);
  await assert.rejects(give(plain, "hit-points", 1));
  assert.deepEqual([await burned(id), await burned(plain)], [0, 0]);
});

test("outside a fight, a Spell beyond the caster's Mana takes hit points, and only when it works", async () => {
  const id = await mage("Reckless"), friend = await character("Patient", "ann");
  const [{ allocation }] = await rows<{ allocation: number }>("select id allocation from campaign_character_skill_allocation where character_id=$1 and skill_id=$2", [id, await skill("Scorching Ray")]);
  const request = (groups: Record<string, number[]>, risksLife?: true) => ({ casterCharacterId: id, source: { kind: "catalog" as const, allocationId: allocation }, selections: { targetGroups: groups, applications: {} }, risksLife });
  const look = (...given: Parameters<typeof request>) => db.transaction(tx => prepareCharacterSpellCastInTransaction(tx, request(...given), "ann")).then(({ plan }) => plan);
  const cast = (roll: number, ...given: Parameters<typeof request>) => { dice.push(roll); return db.transaction(tx => executeCharacterSpellCastInCallerTransaction(tx, request(...given), "ann", true)); };
  const groups = { [(await look({})).targetGroups[0].id]: [friend] }, cost = (await look(groups)).finalManaCost, whole = (await health(id)).view.total.maximumHp!;
  await keep(id, 1);
  const short = await look(groups), needed = Math.ceil((cost - 1) / 25);
  assert.deepEqual([short.status, short.life!.missingMana, short.life!.hitPoints, (await look(groups, true)).status], ["insufficient-mana", cost - 1, needed, "ready"]);
  await assert.rejects(cast(95, groups), /Mana/); dice.length = 0;
  const failed = await cast(1, groups, true);
  assert.deepEqual([failed.roll.succeeded, failed.life, failed.manaSpent, (await mana(id)).currentMana, await burned(id)], [false, null, 1, 0, 0]);
  const worked = await cast(95, groups, true), all = Math.ceil(cost / 25);
  assert.deepEqual([worked.roll.succeeded, worked.manaSpent, worked.life, await burned(id)], [true, 0, { hitPoints: all, hitPointsLeft: whole - all }, all]);
  assert.ok((await health(friend)).state.totalDamage > 0);
  assert.equal((await con(id)).value, 25);
  // With too little life left, the Spell kills its caster.
  await give(id, "hit-points", whole - all); await keep(id, 0);
  const last = await cast(95, groups, true);
  assert.ok(last.life!.hitPointsLeft! <= 0, String(last.life!.hitPointsLeft));
  assert.ok((await health(id)).view.total.remainingHp! <= 0);
});

test("in a fight, a caster short of Mana has to say they risk their life, and it is taken when the Spell works", async () => {
  const id = await mage("Reckless"), rival = await character("Rival", "god", {}, true), ann = { id, user: "ann" }, whole = (await health(id)).view.total.maximumHp!;
  await keep(id, 1);
  await open(id, rival); await start({ character: id, side: "ally" }, { character: rival, side: "enemy" });
  await assert.rejects(table.cast(id, "Scorching Ray", rival), /enough Mana/);
  const review = await table.cast(id, "Scorching Ray", rival, { risk: true }), { missingMana, hitPoints, hitPointsLeft, risked } = review.life!;
  assert.deepEqual([hitPoints, hitPointsLeft, risked], [Math.ceil(missingMana / 25), whole, true]);
  assert.deepEqual(review.resources.map(({ name, amount }) => [name, amount]), [["Spellcraft mana", 1], ["Hit points, if it works", hitPoints]]);
  // Without a choice of the Rival's, nothing has begun and nothing is gone.
  assert.deepEqual([(await mana(id)).currentMana, await burned(id)], [1, 0]);
  await order({ op: "choose", actor: rival, pick: { source: "hold" } });
  await land(id, rival);
  assert.deepEqual([(await mana(id)).currentMana, await burned(id), (await con(id)).value], [0, hitPoints, 25]);
  assert.ok((await health(rival)).state.totalDamage > 0);

  // Their own life, on their own say, without losing Initiative. Someone else can't give it for them.
  const clock = async () => (await battle()).engine.participants.find(({ characterId }) => characterId === id)!.currentInitiative, had = await clock();
  const gift = { op: "giveLife" as const, actor: id, system: "Spellcraft" as const, kind: "hit-points" as const, amount: 3 };
  await assert.rejects(order(gift, { id, user: "bob" })); await assert.rejects(order(gift), /belongs to the Player/);
  await order(gift, ann);
  assert.deepEqual([(await mana(id)).currentMana, await burned(id), await clock()], [75, hitPoints + 3, had]);
  await order({ ...gift, kind: "constitution", amount: 1 }, ann);
  assert.deepEqual([(await mana(id)).currentMana, (await con(id)).value], [125, 24]);
  assert.ok(who(await battle(), "Reckless"));
});

test("in a fight, a Spell that fails takes the Mana and leaves its caster's life alone", async () => {
  const id = await mage("Lucky"), rival = await character("Rival", "god", {}, true);
  await keep(id, 1);
  await open(id, rival); await start({ character: id, side: "ally" }, { character: rival, side: "enemy" });
  await table.cast(id, "Scorching Ray", rival, { risk: true });
  // The Spell begins, and rolls, once everyone has chosen.
  dice.push(1); await order({ op: "choose", actor: rival, pick: { source: "hold" } });
  await land(id, rival);
  assert.deepEqual([(await mana(id)).currentMana, await burned(id), (await health(rival)).state.totalDamage], [0, 0, 0]);
});

test("in a fight, a caster who knows the price can give up the Spell before it is finished, and keeps their life", async () => {
  const id = await mage("Careful"), rival = await character("Rival", "god", {}, true), ann = { id, user: "ann" };
  await keep(id, 1);
  await open(id, rival); await start({ character: id, side: "ally" }, { character: rival, side: "enemy" });
  const { life } = await table.cast(id, "Scorching Ray", rival, { risk: true });
  await order({ op: "choose", actor: rival, pick: { source: "hold" } });
  await order({ op: "respond", actor: rival, opportunity: (await windowsOf())[0].id, choice: "decline" });
  // They know this Spell, so stopping it is up to them, and not to the G.O.D.
  assert.equal(life!.raw, undefined); await assert.rejects(order({ op: "giveUp", actor: id }), /belongs to the Player/);
  for (const view of await table.views()) assert.equal(view?.kind === "battle" && view.participants.find(p => p.id === id)?.detail?.pending?.life, life!.hitPoints);
  await order({ op: "giveUp", actor: id }, ann);
  assert.deepEqual([(await mana(id)).currentMana, await burned(id), (await health(rival)).state.totalDamage], [0, 0, 0]);
});

test("in a fight, only the G.O.D. can stop raw magic that takes its caster's life", async () => {
  const id = await mage("Wild"), rival = await character("Rival", "god", {}, true), ann = { id, user: "ann" };
  await makesUp(id); await keep(id, 1);
  await open(id, rival); await start({ character: id, side: "ally" }, { character: rival, side: "enemy" });
  const begin = async () => {
    const { life } = await table.cast(id, "(new)", rival, { risk: true });
    await order({ op: "choose", actor: rival, pick: { source: "hold" } });
    await order({ op: "respond", actor: rival, opportunity: (await windowsOf())[0].id, choice: "decline" });
    return life!;
  };
  assert.equal((await begin()).raw, true);
  assert.deepEqual(await shown(id), [{ controls: false, decide: false, raw: true }, { controls: true, decide: false, raw: true }]);
  await assert.rejects(order({ op: "giveUp", actor: id }, ann), /Your G\.O\.D\. says/);

  // The same goes for a caster who was held up, and could go on or leave it.
  await order({ op: "freeze", actor: id, aware: true, reason: "Held" }); await order({ op: "recover", actor: id, mayStop: true, reason: "Free again" });
  assert.deepEqual(await shown(id), [{ controls: false, decide: true, raw: true }, { controls: true, decide: true, raw: true }]);
  await assert.rejects(order({ op: "disposition", actor: id, resume: false }, ann), /Your G\.O\.D\. says/);
  await order({ op: "disposition", actor: id, resume: true }, ann);

  await order({ op: "giveUp", actor: id });
  assert.deepEqual([(await mana(id)).currentMana, await burned(id), (await health(rival)).state.totalDamage], [0, 0, 0]);
  assert.ok((await table.log()).includes("The G.O.D. let Wild stop Ember Tap (new)."), (await table.log()).join("\n"));
});

test("in a fight, raw magic within the caster's own Mana is theirs to give up", async () => {
  const id = await mage("Steady"), rival = await character("Rival", "god", {}, true);
  await makesUp(id);
  await open(id, rival); await start({ character: id, side: "ally" }, { character: rival, side: "enemy" });
  assert.equal((await table.cast(id, "(new)", rival)).life, undefined);
  await order({ op: "choose", actor: rival, pick: { source: "hold" } });
  await order({ op: "respond", actor: rival, opportunity: (await windowsOf())[0].id, choice: "decline" });
  await assert.rejects(order({ op: "giveUp", actor: id }), /belongs to the Player/);
  await order({ op: "giveUp", actor: id }, { id, user: "ann" });
});

test("in a fight, a caster can't leave raw magic that takes their life to defend, unless the G.O.D. stops it", async () => {
  const id = await mage("Wild", { channeling: 10 }), ann = { id, user: "ann" };
  await makesUp(id); await keep(id, 0);
  await open(id); await start(id, { creature: horse });
  const beast = who(await battle(), "Horse").id;
  await order({ op: "balance", actor: beast, value: initiative(await battle(), id).currentInitiative, reason: "Same moment" }); await order({ op: "step" });
  await table.cast(id, "(new)", beast, { risk: true }); await order(await strike(beast, id));
  const choices = () => seen(async (tx, c, b) => (await prepareResponses(tx, c, b, (await windows(tx, b, c)).find(w => w.responder === id)!)).choices.map(({ label }) => label));
  assert.deepEqual(await choices(), ["No defense · keep casting"]);
  const opportunity = (await windowsOf()).find(w => w.responder === id)!.id;
  await assert.rejects(order({ op: "respond", actor: id, opportunity, choice: "stop-casting" }, ann), /no longer available/);
  await assert.rejects(order({ op: "giveUp", actor: id }, ann), /Your G\.O\.D\. says/);
  await order({ op: "giveUp", actor: id });
  assert.deepEqual([await choices(), await burned(id)], [["No defense", "Dodge"], 0]);
  await order({ op: "respond", actor: id, opportunity, choice: "dodge" }, ann);
});

test("in a fight, the last hit points make the caster fall", async () => {
  const id = await mage("Doomed"), rival = await character("Rival", "god", {}, true), whole = (await health(id)).view.total.maximumHp!;
  await give(id, "hit-points", whole - 1); await keep(id, 0);
  await open(id, rival); await start({ character: id, side: "ally" }, { character: rival, side: "enemy" });
  const { life } = await table.cast(id, "Scorching Ray", rival, { risk: true });
  assert.ok(life!.hitPoints >= 1 && life!.hitPointsLeft === 1);
  await order({ op: "choose", actor: rival, pick: { source: "hold" } });
  await land(id, rival);
  assert.ok((await health(id)).view.total.remainingHp! <= 0);
  const fallen = who(await battle(), "Doomed");
  assert.ok(fallen.unable, JSON.stringify(fallen));
});

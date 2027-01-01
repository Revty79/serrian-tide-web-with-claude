// Ruling 32, as the owner settled it on December 31, 2026: a Creature's Evolution raises the actual Attribute, a Race's only how far it may advance.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { horse, human, openTable, slime } from "../fixtures/table.mjs";

const table = await openTable("evolutions"), { campaign, character, db, health, insert, pool, rows } = table;
const { executePersistentEvolution, executePersistentEvolutionReturn, previewPersistentEvolution, previewPersistentEvolutionReturn, readEvolutionHistory } = await import("@/features/evolutions/evolution-execution-service");
const { createCreatureNpcInTransaction, readCreatureNpcTemplateInTransaction } = await import("@/features/creatures/creature-npc-constructor-service");
const { validateQuintessenceAttributeIncrease } = await import("@/features/characters/quintessence-rules");
const { emptyRaceEvolutionTransition } = await import("@/features/races/race-evolution-transition");
type Transition = import("@/features/races/race-evolution-transition").RaceEvolutionTransition;
const god = { userId: "god", roles: ["god" as const] };
const races = { tide: 0, storm: 0 };
before(async () => {
  for (const [key, name, strength] of [["tide", "Tideborn", 45], ["storm", "Stormborn", 55]] as const) {
    // The same Race apart from how strong it may become.
    const id = races[key] = (await rows<{ id: number }>("insert into races (name, size, base_magic, anatomy_json) select $2, size, base_magic, anatomy_json from races where id=$1 returning id", [human, name]))[0].id;
    await insert("race_attribute_caps", { race_id: id, attribute_key: "STR", max_value: strength });
    await insert("race_attribute_caps", { race_id: id, attribute_key: "DEX", max_value: 50 });
    for (const list of ["campaign_race", "campaign_allowed_race"]) await insert(list, { campaign_id: campaign, race_id: id, sort_order: strength });
  }
});
after(() => pool.end());

let order = 0;
const path = (transition: Partial<Transition> = {}) => insert("race_evolution_paths", { source_race_id: races.tide, destination_race_id: races.storm, name: "Storm-touched " + ++order, sort_order: order,
  transition_json: JSON.stringify({ ...emptyRaceEvolutionTransition(), ...transition }) });
const creaturePath = () => insert("creature_evolution_paths", { source_creature_id: horse, destination_creature_id: slime, name: "Grown " + ++order, sort_order: order });
const tideborn = async (name: string, npc = false, attributes = {}) => {
  const id = await character(name, npc ? "god" : "ann", { STR: 45, ...attributes }, npc);
  if (npc) await rows("update campaign_character set npc_kind='race' where id=$1", [id]);
  await rows("update campaign_character_profile set race_id=$2, hp_multiplier_steps=1, base_movement_steps=2, base_magic_steps=3 where character_id=$1", [id, races.tide]);
  return id;
};
const attributes = async (id: number) => Object.fromEntries((await rows<{ key: string; value: number }>("select attribute_key key, value from campaign_character_attribute where character_id=$1", [id])).map(r => [r.key, r.value]));
const profile = async (id: number) => (await rows("select race_id race, hp_multiplier_steps health, base_movement_steps movement, base_magic_steps magic from campaign_character_profile where character_id=$1", [id]))[0];
const total = async (id: number) => (await health(id)).anatomy.pools.reduce((sum, pool) => sum + (pool.maximumHp ?? 0), 0);
const consent = { confirmHealthConsequences: true, confirmReplaceOverrides: true };
async function evolve(kind: "race" | "creature", id: number, pathId: number) {
  const preview = await previewPersistentEvolution(kind, id, pathId, god);
  const { event } = await executePersistentEvolution({ kind, characterId: id, pathId, expectedVersion: preview.pathVersion, idempotencyKey: randomUUID(), reviewToken: preview.reviewToken, confirmedRequirementKeys: [], ...consent }, god);
  return { preview, event };
}
async function goBack(kind: "race" | "creature", id: number) {
  const preview = await previewPersistentEvolutionReturn(kind, id, god);
  await executePersistentEvolutionReturn({ kind, characterId: id, expectedEventId: preview.returning.eventId, idempotencyKey: randomUUID(), reviewToken: preview.reviewToken, ...consent }, god);
  return preview;
}

for (const [who, npc] of [["a player's Character", false], ["an NPC with a Race", true]] as const)
  test(who + " keeps 45 Strength through an Evolution and can now advance to 55", async () => {
    const id = await tideborn(npc ? "Gatekeeper" : "Wren", npc), before = await attributes(id), healthBefore = await total(id);
    const increase = (racialMaximum: number | null, quantity: number) => validateQuintessenceAttributeIncrease({ currentAttributeValue: before.STR, quantity, racialMaximum });
    const { preview } = await evolve("race", id, await path());
    const { before: from, after: to } = preview.definitionChanges!;
    assert.deepEqual([from.maximums!.STR, to.maximums!.STR, to.maximums!.DEX, to.maximums!.CHR], [45, 55, 50, null]);
    assert.deepEqual(await attributes(id), before);
    assert.deepEqual(await profile(id), { race: races.storm, health: 1, movement: 2, magic: 3 });
    assert.equal(await total(id), healthBefore);
    assert.throws(() => increase(from.maximums!.STR, 1)); assert.equal(increase(to.maximums!.STR, 10), 55); assert.throws(() => increase(to.maximums!.STR, 11));

    // Going back to the first Race takes nothing that was earned since.
    await rows("update campaign_character_attribute set value=50 where character_id=$1 and attribute_key='STR'", [id]);
    await goBack("race", id);
    assert.equal((await profile(id)).race, races.tide); assert.deepEqual(await attributes(id), { ...before, STR: 50 });
  });

test("the steps an Evolution gives to Health, movement and magic work as before", async () => {
  const id = await tideborn("Marrow"), healthBefore = await total(id);
  await evolve("race", id, await path({ hpMultiplierSteps: { operation: "add", value: 2 }, baseMovementSteps: { operation: "set", value: 0 }, baseMagicSteps: { operation: "add", value: 1 } }));
  assert.deepEqual(await profile(id), { race: races.storm, health: 3, movement: 0, magic: 4 });
  assert.ok(await total(id) > healthBefore);
  await goBack("race", id);
  assert.deepEqual(await profile(id), { race: races.tide, health: 1, movement: 2, magic: 3 });
});

test("an older path that lists an Attribute doesn't count it, and a value above the maximum is never lowered", async () => {
  const id = await tideborn("Old Salt", false, { DEX: 60 }), before = await attributes(id);
  const { preview, event } = await evolve("race", id, await path({ attributes: [{ key: "STR", operation: "add", value: 10 }] }));
  assert.ok(preview.warnings.some(w => /older path also lists Attribute changes/.test(w)));
  assert.ok(preview.warnings.some(w => /^Dexterity stays 60\. .*Stormborn allows 50/.test(w)));
  assert.deepEqual(await attributes(id), before);
  assert.deepEqual(event.evidence.raceTransition!.authored.attributes, [{ key: "STR", operation: "add", value: 10 }], "what the path said stays in the history");
  assert.equal((await readEvolutionHistory(id, god)).length, 1);
});

test("an Evolution from before this ruling still takes back exactly what it gave", async () => {
  const id = await tideborn("Elder"), pathId = await path(), { event } = await evolve("race", id, pathId);
  // History can't be rewritten, so this one is recorded again as it would have been then: 35 Strength that became 45.
  const old = structuredClone(event.evidence), then = old.raceTransition!;
  then.before.attributes.find(a => a.attributeKey === "STR")!.value = 35; delete then.appliedAdjustments; delete old.definitionChanges!.before.maximums; delete old.definitionChanges!.after.maximums;
  await goBack("race", id);
  await rows("update campaign_character_profile set race_id=$2 where character_id=$1", [id, races.storm]);
  await insert("race_evolution_events", { campaign_id: campaign, character_id: id, executed_by_user_id: "god", path_id: pathId, path_version: 1, idempotency_key: randomUUID(), request_hash: "a".repeat(64), evidence: JSON.stringify(old), source_race_id: races.tide, destination_race_id: races.storm });
  await goBack("race", id);
  assert.equal((await attributes(id)).STR, 35);
});

test("a Creature takes the evolved Creature's own numbers, counted once", async () => {
  // A Horse has 45 Strength. What it grows into has 55 of its own.
  await rows("update creature_attributes set value=55 where creature_id=$1 and attribute_key='Strength'", [slime]);
  const pathId = await creaturePath();
  const template = (id: number) => db.transaction(tx => readCreatureNpcTemplateInTransaction(tx, id)), small = (await template(horse))!, grown = (await template(slime))!;
  const id = await db.transaction(tx => createCreatureNpcInTransaction(tx, { campaignId: campaign, controllerUserId: "god", creatureId: horse, name: "Spark", snapshot: small }));
  const values = (c: { attributes: Array<{ attributeKey: string; value: number | null }> }) => Object.fromEntries(c.attributes.map(a => [a.attributeKey, a.value]));
  const own = async () => values(JSON.parse((await rows<{ body: string }>("select current_snapshot_json body from campaign_creature_npc_profile where character_id=$1", [id]))[0].body));
  assert.equal((await own()).Strength, 45);
  await evolve("creature", id, pathId);
  assert.equal((await own()).Strength, 55, "not 45 with something added to 55");
  assert.deepEqual(await own(), values(grown));
  await goBack("creature", id);
  assert.deepEqual(await own(), values(small));
});

test("a Race never becomes a Creature this way, nor the other way around", async () => {
  const id = await tideborn("Fixed");
  await assert.rejects(previewPersistentEvolution("creature", id, await creaturePath(), god), /existing Race or Creature type/);
});

// Fighting and defending without a weapon. See docs/rules/live-fight-gaps-2027-01-01.md.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { defenses, dice, horse, initiative, openTable, who } from "../fixtures/table.mjs";

const table = await openTable("bare_hands"), { battle, campaign, character, db, health, insert, lands, log, map, open, order, pool, rows, seen, skill, start, strike } = table;
const { inspectSource, list } = await import("@/features/tabletop-battle/source");
type Use = Parameters<typeof inspectSource>[4];
after(() => pool.end());

const first = (id: number, value = 60) => order({ op: "balance", actor: id, value, reason: "First" });
const hurt = async (id: number) => (await health(id)).state.pools.reduce((sum, { damage }) => sum + damage, 0);
const spent = async (id: number) => 60 - initiative(await battle(), id).currentInitiative;
/** A Skill with the Skills it grew from. */
async function learns(id: number, ...path: [string, number][]) {
  let parent: number | null = null;
  for (const [name, points] of path) parent = await insert("campaign_character_skill_allocation", { character_id: id, skill_id: await skill(name), points, parent_allocation_id: parent });
}
const holds = async (id: number, name: string, handedness: string) => {
  const [{ id: item }] = await rows<{ id: number }>("select id from items where name=$1 and created_by_user_id is null", [name]);
  await rows("update weapon_profiles set handedness=$2, initiative_cost=4 where item_id=$1", [item, handedness]);
  await insert("campaign_character_item_instance", { character_id: id, item_id: item, current_charges: 0, unit_cost_credits: 1, equipment_state: "wielded" });
};
/** A Creature that hits for 3 and takes 3 Initiative, and someone it kicks. */
async function kicked(...people: number[]) {
  await rows(`update creature_attacks set damage='3', special_effect='', attack_percentage=50, authoring_json='{"schemaVersion":1,"mode":"melee","initiativeCost":3,"range":{"reach":5,"short":null,"medium":null,"long":null,"unit":"ft"}}' where creature_id=$1`, [horse]);
  await open(...people); await start(...people.map(character => ({ character, side: "ally" as const })), { creature: horse, side: "enemy" });
  const beast = who(await battle(), "Horse").id; for (const id of [...people, beast]) await first(id);
  return beast;
}

test("Someone without a weapon blocks with a bare hand or a leg, for what a punch or a kick costs", async () => {
  const id = await character("Ann", "ann", { CON: 60 }), beast = await kicked(id);
  await order(await strike(beast, id)); dice.push(60, 90);
  const could = await lands(beast, { [id]: "Block · leg" }); dice.length = 0;
  assert.deepEqual(could[id], defenses());
  // The attack took 3. A good Block costs 1, and the attacker pays for the 3 of a kick as well.
  assert.deepEqual([await hurt(id), await spent(id), await spent(beast)], [0, 1, 6]);

  // Who fails pays in full, and is hit.
  for (const actor of [id, beast]) await first(actor);
  await order(await strike(beast, id)); dice.push(60, 20); await lands(beast, { [id]: "Parry · bare hand" }); dice.length = 0;
  assert.ok(await hurt(id) >= 3); assert.deepEqual([await spent(id), await spent(beast)], [2, 3]);
});

test("When the fight ends right after a good Block, nobody has to decide about the blow it stopped", async () => {
  const id = await character("Ann", "ann", { CON: 60 }), beast = await kicked(id);
  await order(await strike(beast, id)); dice.push(60, 90);
  // Time passes until Ann has answered and the kick is over, and no further.
  const { ordinary } = await import("@/features/tabletop-battle/state"), { prepareResponses, windows } = await import("@/features/tabletop-battle/response");
  for (let i = 0, over = false; i < 20 && !over; i++) {
    const b = await battle(), window = (await seen((tx, c, b) => windows(tx, b, c)))[0], idle = ordinary(b)[0];
    if (window) await order({ op: "respond", actor: id, opportunity: window.id, choice: (await seen((tx, c, b) => prepareResponses(tx, c, b, window))).choices.find(c => c.label.startsWith("Block · leg"))!.key }, { id, user: "ann" });
    else if (b.engine.pendingActions.at(-1)?.status === "completed") { await order({ op: "resolve" }); over = true; }
    else if (idle) await order({ op: "choose", actor: idle, pick: { source: "hold" } }, idle === id ? { id, user: "ann" } : undefined); else await order({ op: "step" });
  }
  dice.length = 0; const left = (await battle()).engine.pendingActions.at(-1)!; assert.deepEqual([left.status, left.remainingInitiativeCost], ["active", 3]);
  await order({ op: "finish", reason: "The horse runs off" }); assert.ok((await battle()).actors.every(a => a.disposition === undefined));
  await order({ op: "resolve" }); assert.ok((await battle()).work.every(w => w.settled)); assert.equal(await hurt(id), 0);
  await order({ op: "reconcile", reason: "On they go" });
});

test("Nobody stops a shot with a bare hand", async () => {
  const id = await character("Ann", "ann", { CON: 60 }), beast = await kicked(id);
  await rows(`update campaign_session_encounter_participant set creature_snapshot_json=jsonb_set(creature_snapshot_json,'{attacks,0,authoring}',
    '{"schemaVersion":1,"mode":"ranged","initiativeCost":3,"range":{"reach":null,"short":30,"medium":60,"long":90,"unit":"ft"}}') where character_id=$1`, [beast]);
  const use = await seen(async (tx, c, b) => ({ key: (await list(tx, c, b, beast)).options.find(o => o.rangeMode === "ranged")!.key, target: id, distance: 20 }));
  const { review } = await seen((tx, c, b) => inspectSource(tx, c, b, beast, use));
  await order({ op: "choose", actor: beast, pick: { source: "authored", use: { ...use, review: review.review } } });
  assert.deepEqual((await lands(beast))[id], ["No defense", "Dodge"]);
});

test("They defend with the best Skill they have under Hand to Hand Combat, else with Dexterity", async () => {
  const target = async (...skills: [string, number][][]) => {
    const id = await character("Ann", "ann", { CON: 60, STR: 60 }); for (const path of skills) await learns(id, ...path);
    await kicked(id); return (await seen(async (tx, c, b) => {
      const source = (await list(tx, c, b, id)).options.find(o => o.name === "Punch · left")!; assert.equal(source.missing, undefined, "nobody has to settle a check for it");
      return inspectSource(tx, c, b, id, { key: source.key, target: who(b, "Horse").id, distance: 1 });
    })).review.targetNumber!;
  };
  // The library of a new site doesn't have this branch yet.
  let above: number | undefined;
  for (const [i, name] of ["Hand to Hand Combat", "Striking Arts", "Boxing"].entries()) {
    const made = await insert("skill", { name, classification: "standard", tier: i + 1, primary_attribute: "DEX", definition: "", is_system_canon: true, canon_marked_by_user_id: "god", canon_marked_at: new Date() });
    if (above) await insert("skill_relationship", { skill_id: made, related_skill_id: above, relationship_type: "parent" });
    above = made;
  }
  const plain = await target(), trained = await target([["Hand to Hand Combat", 20]]), boxer = await target([["Hand to Hand Combat", 20], ["Striking Arts", 20], ["Boxing", 20]]);
  assert.equal(plain, 75, "Dexterity 25, and not their Strength"); assert.ok(trained < plain && boxer < trained, [plain, trained, boxer].join(", "));
  assert.equal(await target([["Combat Casting", 40]]), plain, "another Skill doesn't count");
});

test("A hand has to be free, and a leg still is", async () => {
  const labels = async (...held: [string, string][]) => {
    const id = await character("Ann", "ann", { CON: 60 }); for (const [name, handedness] of held) await holds(id, name, handedness);
    const beast = await kicked(id); await order(await strike(beast, id)); return (await lands(beast))[id].filter(label => label.startsWith("Block")).map(label => label.slice(8));
  };
  assert.deepEqual(await labels(["Bo Staff", "Two-Handed"]), ["leg"]);
  assert.deepEqual(await labels(["Gladius", "One-Handed"]), ["bare hand", "leg"]);
  const id = await character("Ann", "ann"); await holds(id, "Bo Staff", "Two-Handed"); const beast = await kicked(id);
  const punch = (await seen((tx, c, b) => list(tx, c, b, id))).options.find(o => o.name === "Punch · left")!;
  await assert.rejects(seen((tx, c, b) => inspectSource(tx, c, b, id, { key: punch.key, target: beast, distance: 1 })), /no free hand/);
});

test("A punch reaches the next square without anyone confirming it, and no further", async () => {
  const id = await character("Ann", "ann", { DEX: 40 }), near = await character("Near", "god", { CON: 60 }, true), far = await character("Far", "god", { CON: 60 }, true);
  await open(id, near, far); await map({ [id]: { x: 20, y: 20 } });
  await start({ character: id, side: "ally" }, { character: near, side: "enemy", at: { x: 21, y: 21 } }, { character: far, side: "enemy", at: { x: 22, y: 20 } }); for (const who of [id, near, far]) await first(who);
  const { key } = (await seen((tx, c, b) => list(tx, c, b, id))).options.find(o => o.name === "Kick · right")!, look = (target: number) => seen((tx, c, b) => inspectSource(tx, c, b, id, { key, target } as Use));
  await assert.rejects(look(far), /Far is out of reach/);
  const { review } = await look(near); assert.equal(review.cost, 3);
  await order({ op: "choose", actor: id, pick: { source: "authored", use: { key, target: near, review: review.review } } }, { id, user: "ann" });
  await lands(id); assert.ok(await hurt(near) >= 3, (await log()).join("\n"));
});

test("A Creature blocks with what it attacks with, and one that is kept dodges by its own number", async () => {
  const { createCreatureNpcInTransaction, readCreatureNpcTemplateInTransaction } = await import("@/features/creatures/creature-npc-constructor-service");
  const id = await character("Ann", "ann", { STR: 40, CON: 60 }), beast = await kicked(id);
  const kicks = async (target: number, answer: string) => {
    const kick = (await seen((tx, c, b) => list(tx, c, b, id))).options.find(o => o.name === "Kick · left")!;
    const { review } = await seen((tx, c, b) => inspectSource(tx, c, b, id, { key: kick.key, target, distance: 1 }));
    await order({ op: "choose", actor: id, pick: { source: "authored", use: { key: kick.key, target, distance: 1, review: review.review } } }, { id, user: "ann" });
    return (await lands(id, { [target]: answer }))[target];
  };
  dice.push(80, 90); const could = await kicks(beast, "Block"); dice.length = 0;
  assert.ok(could.some(label => label.startsWith("Parry"))); assert.deepEqual([await spent(beast), await spent(id)], [1, 6], (await log()).join("\n"));

  const body = (await db.transaction(tx => readCreatureNpcTemplateInTransaction(tx, horse)))!;
  const own = { ...body, defenses: [{ seedIdentity: "own-dodge", defenseType: "Dodge", against: "Any aware attack", value: "11", notes: "", sortOrder: 0, crImpact: "None" }] } as typeof body;
  const grey = await db.transaction(tx => createCreatureNpcInTransaction(tx, { campaignId: campaign, controllerUserId: "god", creatureId: horse, name: "Old Grey", snapshot: own }));
  await open(id, grey); await start({ character: id, side: "ally" }, { character: grey, side: "enemy" }); for (const who of [id, grey]) await first(who);
  dice.push(80, 40); await kicks(grey, "Dodge"); dice.length = 0;
  assert.equal(await spent(grey), 1);
  const [{ needed }] = await rows<{ needed: number }>("select (r.declaration_snapshot_json->'source'->'governingSnapshot'->>'originalTarget')::int needed from campaign_session_encounter_reaction r where reactor_character_id=$1", [grey]);
  assert.equal(needed, 11, "its own number, and not its Dexterity");
});

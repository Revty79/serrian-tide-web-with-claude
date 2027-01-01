// Dodge, as the owner ruled: the Skill furthest down that someone has under Evasion, else Evasion, else Agile Movement, else DEX.
// A whole tree of someone's own can dodge as well.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { horse, initiative, openTable, who } from "../fixtures/table.mjs";

const table = await openTable("dodge"), { battle, character, insert, open, order, pool, rows, seen, start, strike } = table;
const { addDodgeSkill, dodgeSkills, removeDodgeSkill } = await import("@/platform/system/dodge-skills");
const { chooseForDodge } = await import("@/features/tabletop-operations/dodge-skills");
const { authorityOf } = await import("@/platform/authority/core");
const member = async (id: string) => ({ id, name: id, username: id, email: id + "@example.test", ...await authorityOf(table.db, id) });
const { prepareResponses, windows } = await import("@/features/tabletop-battle/response");
after(() => pool.end());

/** A Horse kicks at someone, and they Dodge. Gives the number they need to roll. */
async function dodging(id: number) {
  await open(id); await start(id, { creature: horse });
  const beast = who(await battle(), "Horse").id;
  await order({ op: "balance", actor: beast, value: initiative(await battle(), id).currentInitiative, reason: "Same moment" }); await order({ op: "step" });
  await order(await strike(beast, id));
  await order({ op: "choose", actor: id, pick: { source: "hold" } }, { id, user: "ann" });
  const [window] = await seen((tx, c, b) => windows(tx, b, c)), before = initiative(await battle(), id).currentInitiative;
  const { choices } = await seen((tx, c, b) => prepareResponses(tx, c, b, window));
  assert.ok(choices.some(({ key }) => key === "dodge"));
  await order({ op: "respond", actor: id, opportunity: window.id, choice: "dodge" }, { id, user: "ann" });
  assert.equal(initiative(await battle(), id).currentInitiative, before - 1);
  for (let i = 0; i < 5; i++) {
    const [roll] = await rows<{ target: number }>("select target_number::float target from campaign_session_roll where purpose_kind='defense' and roller_character_id=$1 order by id desc limit 1", [id]);
    if (roll) return roll.target;
    await order({ op: (await battle()).engine.pendingActions.some(a => a.status === "completed") ? "resolve" : "step" });
  }
  assert.fail("nobody rolled to Dodge");
}

const named = async (name: string) => (await rows<{ id: number }>("select id from skill where name=$1 order by id", [name]))[0].id;

/** Someone with Dexterity 30 and these points, from the top of the branch down. */
async function trained(name: string, points: Record<string, number> = {}) {
  const id = await character(name, "ann", { DEX: 30, INT: 60 });
  let above: number | null = null;
  for (const [skill, spent] of Object.entries(points)) above = await insert("campaign_character_skill_allocation", { character_id: id, skill_id: await named(skill), points: spent, parent_allocation_id: above });
  return dodging(id);
}

/** A Skill a G.O.D. made. It isn't official. */
async function made(name: string, tier: number, parents: string[] = [], attribute = "DEX") {
  assert.deepEqual(await rows("select id from skill where name=$1", [name]), []);
  const id = await insert("skill", { name, classification: "standard", tier, primary_attribute: attribute, created_by_user_id: "god" });
  for (const parent of parents) await insert("skill_relationship", { skill_id: id, related_skill_id: await named(parent), relationship_type: "parent" });
  return id;
}
const choose = (id: number, on: boolean) => table.db.transaction(tx => chooseForDodge(tx, id, on, "god"));
let agile = 0;

test("nobody chose anything: a Skill under Evasion, else Evasion, else Agile Movement, else DEX", async () => {
  await insert("user_role", { user_id: "god", role: "admin" });
  const { counting: [evasion, ...more] } = await dodgeSkills();
  assert.deepEqual(more, []); assert.deepEqual([evasion.name, evasion.always, evasion.without], ["Evasion", true, "Agile Movement, then DEX"]); assert.ok(evasion.below.includes("Quick Duck"));
  assert.equal(await trained("Plain"), 70);
  agile = await trained("First", { "Agile Movement": 10 });
  assert.ok(agile <= 60);
  assert.equal(await trained("Second", { "Agile Movement": 10, Evasion: 7 }), agile - 7);
  assert.equal(await trained("Third", { "Agile Movement": 10, Evasion: 7, "Quick Duck": 5 }), agile - 12);
});

test("a new Skill under Evasion counts as soon as it exists, also with a second parent. One beside Evasion doesn't", async () => {
  await made("Mist Step", 3, ["Evasion"]); await made("Tightrope Walk", 2, ["Agile Movement"]); await made("Double Roots", 3, ["Evasion", "Tightrope Walk"]);
  assert.equal(await trained("Mist", { "Agile Movement": 10, Evasion: 7, "Mist Step": 9 }), agile - 16);
  assert.equal(await trained("Twofold", { "Agile Movement": 10, Evasion: 7, "Double Roots": 4 }), agile - 11);
  assert.equal(await trained("Rope", { "Agile Movement": 10, "Tightrope Walk": 40 }), agile);
  assert.ok((await dodgeSkills()).counting[0].below.includes("Mist Step"));
});

test("a whole tree of someone's own dodges once its top does", async () => {
  const top = await made("Mirror Arts", 1, [], "INT"), middle = await made("Mirror Dance", 2, ["Mirror Arts"], "INT"); await made("Mirror Image", 3, ["Mirror Dance"], "INT");
  const points = { "Mirror Arts": 5, "Mirror Dance": 5, "Mirror Image": 5 };
  assert.equal(await trained("Early", points), 70);
  assert.equal(await choose(top, true), true); assert.equal(await choose(top, true), false);
  const all = await trained("Mirror", points);
  assert.ok(all <= 25); assert.equal(await trained("Dancer", { "Mirror Arts": 5, "Mirror Dance": 5 }), all + 5); assert.equal(await trained("Novice", { "Mirror Arts": 5 }), all + 10);
  // It changes nothing for anyone without it: they still roll DEX, never this tree's Intelligence.
  assert.equal(await trained("Stranger"), 70);
  assert.equal(await trained("Both", { "Agile Movement": 10, Evasion: 7 }), agile - 7);

  // Chosen in the middle, it works the same way down and up, and with everything off it stops.
  await choose(top, false); await choose(middle, true);
  assert.equal(await trained("Again", points), all); assert.equal(await trained("Beginner", { "Mirror Arts": 5 }), all + 10);
  await choose(middle, false);
  assert.equal(await trained("Late", points), 70);
});

test("an administrator looks a Skill up, adds it and removes it. Evasion always stays", async () => {
  const admin = await member("god"), player = await member("ann"), top = await named("Mirror Arts");
  await assert.rejects(addDodgeSkill(player, top), /Only an administrator/); await assert.rejects(removeDodgeSkill(player, top), /Only an administrator/);
  for (const id of [Number.NaN, 999999]) await assert.rejects(addDodgeSkill(admin, id), /Choose a standard Skill/);
  for (const name of ["Evasion", "Mist Step"]) await assert.rejects(addDodgeSkill(admin, await named(name)), /already counts/);
  const look = async (name: string) => (({ tier, under, from, counts }) => [tier, under, from, counts])((await dodgeSkills()).skills.find(entry => entry.name === name)!);
  assert.deepEqual(await look("Mirror Dance"), [2, "Mirror Arts", "by god", false]); assert.deepEqual(await look("Quick Duck"), [3, "Evasion", "starter library", true]);

  const old = await made("Old Trick", 1); await rows("update skill set archived_at=now(), archived_by_user_id='god' where id=$1", [old]);
  await assert.rejects(addDodgeSkill(admin, old), /Choose a standard Skill/);

  assert.equal(await addDodgeSkill(admin, top), "Mirror Arts");
  assert.equal((await look("Mirror Dance"))[3], true);
  assert.deepEqual((await dodgeSkills()).counting.map(({ name, below, without, always }) => [name, below.length > 1, without, always]), [["Evasion", true, "Agile Movement, then DEX", true], ["Mirror Arts", true, "DEX", false]]);
  assert.equal(await removeDodgeSkill(admin, top), "Mirror Arts");
  for (const id of [top, await named("Evasion")]) await assert.rejects(removeDodgeSkill(admin, id), /no longer counts/);
  assert.deepEqual(await rows("select action, subject from admin_event where action like 'setting.dodge%' order by id"), [{ action: "setting.dodge-skill-added", subject: "Mirror Arts" }, { action: "setting.dodge-skill-removed", subject: "Mirror Arts" }]);
});

test("deleting a Skill takes its Dodge setting with it", async () => {
  const { permanentlyDeleteLifecycleEntityForActor } = await import("@/features/lifecycle/lifecycle-service");
  const id = await made("Feint", 1); await choose(id, true);
  await permanentlyDeleteLifecycleEntityForActor({ entityKind: "skill", entityId: id }, { userId: "god", roles: ["god"] }, "Feint");
  assert.deepEqual(await rows("select (select count(*) from skill where id=$1)::int skills, (select count(*) from defense_skill_path_mapping where endpoint_skill_id=$1)::int settings", [id]), [{ skills: 0, settings: 0 }]);
});

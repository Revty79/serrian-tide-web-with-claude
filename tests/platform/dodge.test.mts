// Which Skill counts for Dodge is chosen by an administrator. Until then nobody's Character can Dodge, and the table says why.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { horse, initiative, openTable, who } from "../fixtures/table.mjs";

const table = await openTable("dodge"), { battle, character, insert, open, order, pool, rows, seen, start, strike } = table;
const { addDodgeSkill, dodgeSkills, removeDodgeSkill } = await import("@/platform/system/dodge-skills");
const { authorityOf } = await import("@/platform/authority/core");
const member = async (id: string) => ({ id, name: id, username: id, email: id + "@example.test", ...await authorityOf(table.db, id) });
const { prepareResponses, windows } = await import("@/features/tabletop-battle/response");
after(() => pool.end());

/** What someone may answer when a Horse kicks at them, and the number they need for Dodge. */
async function answers(id: number) {
  await open(id); await start(id, { creature: horse });
  const beast = who(await battle(), "Horse").id;
  await order({ op: "balance", actor: beast, value: initiative(await battle(), id).currentInitiative, reason: "Same moment" }); await order({ op: "step" });
  await order(await strike(beast, id));
  await order({ op: "choose", actor: id, pick: { source: "hold" } }, { id, user: "ann" });
  const [window] = await seen((tx, c, b) => windows(tx, b, c)), before = initiative(await battle(), id).currentInitiative;
  const { choices, note } = await seen((tx, c, b) => prepareResponses(tx, c, b, window));
  if (!choices.some(({ key }) => key === "dodge")) return { note };
  await order({ op: "respond", actor: id, opportunity: window.id, choice: "dodge" }, { id, user: "ann" });
  assert.equal(initiative(await battle(), id).currentInitiative, before - 1);
  for (let i = 0; i < 5; i++) {
    const [roll] = await rows<{ target: number }>("select target_number::float target from campaign_session_roll where purpose_kind='defense' and roller_character_id=$1 order by id desc limit 1", [id]);
    if (roll) return { note, target: roll.target };
    await order({ op: (await battle()).engine.pendingActions.some(a => a.status === "completed") ? "resolve" : "step" });
  }
  assert.fail("nobody rolled to Dodge");
}

test("an administrator chooses the Skills for Dodge, and the best one counts", async () => {
  await insert("user_role", { user_id: "god", role: "admin" });
  const admin = await member("god"), player = await member("ann");
  // The starter Skills in a new database aren't official yet.
  await rows("update skill set is_system_canon=true, canon_marked_by_user_id='god', canon_marked_at=now() where created_by_user_id is null and classification='standard'");
  const quick = await character("Quick", "ann", { DEX: 30 });
  assert.deepEqual((await dodgeSkills()).chosen, []);
  assert.match((await answers(quick)).note!, /Admin → System → Dodge/);

  await assert.rejects(addDodgeSkill(player, "Evasion"), /Only an administrator/);
  await assert.rejects(addDodgeSkill(admin, "Ducking"), /Choose an official Skill/);
  assert.equal(await addDodgeSkill(admin, " evasion "), "Evasion");
  await assert.rejects(addDodgeSkill(admin, "Evasion"), /already counts/);
  const { chosen: [evasion], offered } = await dodgeSkills();
  assert.equal(evasion.name, "Evasion"); assert.match(evasion.falls!, /DEX$/); assert.ok(!offered.some(({ label }) => label === "Evasion"));

  // Untrained, it falls back on Dexterity 30. Trained, the Skill's own number counts.
  assert.deepEqual(await answers(quick), { note: undefined, target: 70 });
  const [{ id: skill, parent }] = await rows<{ id: number; parent: number }>("select s.id, r.related_skill_id parent from skill s join skill_relationship r on r.skill_id=s.id where s.name='Evasion' and s.created_by_user_id is null");
  const above = await insert("campaign_character_skill_allocation", { character_id: quick, skill_id: parent, points: 25 });
  await insert("campaign_character_skill_allocation", { character_id: quick, skill_id: skill, points: 20, parent_allocation_id: above });
  assert.ok((await answers(quick)).target! < 70);

  assert.equal(await removeDodgeSkill(admin, evasion.id), "Evasion");
  await assert.rejects(removeDodgeSkill(admin, evasion.id), /no longer counts/);
  assert.deepEqual((await rows("select action, subject from admin_event where action like 'setting.dodge%' order by id")), [{ action: "setting.dodge-skill-added", subject: "Evasion" }, { action: "setting.dodge-skill-removed", subject: "Evasion" }]);
});

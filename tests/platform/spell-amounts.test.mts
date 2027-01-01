// The first import read some Spell amounts wrong. An administrator puts them right with one button, once.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import type { Member } from "@/platform/authority/core";
import { amountCorrections, amountState, bonusCorrections } from "@/features/spell-construction/amount-corrections";
import { calculateSpell } from "@/features/spell-construction/engine/calculateSpell";
import { spellGrowth } from "@/features/spell-construction/spell-growth";
import { spellSides } from "@/features/spell-construction/spell-sides";
import { parseSpellDocument } from "@/features/spell-construction/spellDocumentCodec";
import { loadEnvironment } from "../../tools/lib/database.mjs";
import { createTestDatabase } from "../../tools/test-database.mjs";
import { imported, named } from "../fixtures/imported-spell";

process.env.DATABASE_URL = await createTestDatabase("spells", loadEnvironment());
const { db, pool } = await import("@/db");
const { correctSpellAmounts, correctSpellBonuses, setSpellGrowth, setSpellSides, spellAmounts, spellBonuses, spellGrowthReport, spellSidesReport } = await import("@/platform/system/spell-amounts");
const { authorityOf } = await import("@/platform/authority/core");
const rows = async (text: string, values: unknown[] = []) => (await pool.query(text, values)).rows;
const member = async (id: string): Promise<Member> => ({ id, name: id, username: id, email: id + "@example.test", ...await authorityOf(db, id) });
const names = async (state: string) => (await spellAmounts()).filter(spell => spell.state === state).map(({ name }) => name);
const saved = async (name: string) => parseSpellDocument((await rows("select data_json from skill_extension e join skill s on s.id=e.skill_id where s.name=$1 and s.created_by_user_id is null and extension_type='spell-construction'", [name]))[0].data_json);
const others = "select md5(string_agg(md5(e::text), '' order by e.id)) as sum from skill_extension e join skill s on s.id=e.skill_id where not (s.name = any($1) and s.created_by_user_id is null and e.extension_type='spell-construction')";
const wrong = ["Cataclysm", "Edge Sigil", "Lightning Chain", "Pale Legion", "Scorching Ray", "Storm Nexus", "Vital Wellspring"];
let backups = 0;
const backUp = async () => { backups++; return "site-20270101000000"; };

before(async () => {
  for (const [id, role] of [["owner", "admin"], ["guide", "god"]]) {
    await pool.query(`insert into "user" (id, name, email, username, display_username) values ($1,$1,$2,$1,$1)`, [id, id + "@example.test"]);
    await pool.query("insert into user_role (user_id, role) values ($1,$2)", [id, role]);
  }
});
after(() => pool.end());

test("a new site starts with the right amounts", async () => {
  assert.equal((await names("done")).length, amountCorrections.length);
  await assert.rejects(correctSpellAmounts(await member("owner"), backUp), /nothing left to correct/);
  assert.equal(backups, 0);
});
test("a site with the old amounts sees what is wrong, and only an administrator can correct it", async () => {
  for (const name of wrong) {
    const old = await saved(name);
    await pool.query("update skill_extension set data_json=$2 where extension_type='spell-construction' and skill_id in (select id from skill where name=$1 and created_by_user_id is null)", [name, JSON.stringify({ ...imported(named(name)), tradition: old.tradition, frameworkSkillId: old.frameworkSkillId })]);
  }
  // Someone gave this one their own amount.
  await pool.query("update skill_extension set data_json=replace(data_json, '\"quantity\":1', '\"quantity\":6') where extension_type='spell-construction' and skill_id in (select id from skill where name='Scorching Ray')");
  assert.deepEqual(await names("waiting"), ["Cataclysm", "Edge Sigil", "Lightning Chain", "Pale Legion", "Storm Nexus", "Vital Wellspring"]);
  assert.deepEqual(await names("changed"), ["Scorching Ray"]);
  const [sigil] = (await spellAmounts()).filter(({ name }) => name === "Edge Sigil");
  assert.deepEqual([sigil.before, sigil.after], [["1 damage"], ["+6 damage. Resonant, each hit: one weapon"]]);
  const [legion, wellspring] = (await spellAmounts()).filter(({ name }) => ["Pale Legion", "Vital Wellspring"].includes(name));
  assert.deepEqual(legion.before.slice(0, 2), ["1 damage", "50% bonus"]); assert.match(legion.after[1], /^\+10% morale and attack/); assert.match(wellspring.after.join("\n"), /\nGrand Master: 10 healed\. /);
  assert.equal(sigil.mana.after - sigil.mana.before, 10); assert.equal(sigil.mana.sheet, 21);
  await assert.rejects(correctSpellAmounts(await member("guide"), backUp), /Only an administrator/);
});
test("who each part is for waits until the amounts are right, and bonuses wait for everything else", async () => {
  await assert.rejects(setSpellSides(await member("owner"), backUp), /Correct the amounts first/);
  await assert.rejects(correctSpellBonuses(await member("owner"), backUp), /other Spell lists on this page first/);
  // The list is complete before its turn.
  assert.deepEqual((await spellBonuses()).filter(({ state }) => state !== "waiting"), []);
});
test("the list of Spells that grow is complete before its turn", async () => {
  const report = await spellGrowthReport();
  assert.deepEqual(report.map(({ name, state }) => [name, state]), spellGrowth.map(({ name }) => [name, "waiting"]).sort(([a], [b]) => a.localeCompare(b)));
});
test("without a backup nothing changes", async () => {
  await assert.rejects(correctSpellAmounts(await member("owner"), async () => { throw new Error("disk full"); }), /backup didn’t work, so no Spell was changed/);
  assert.equal((await names("waiting")).length, 6);
});
test("one click corrects them all, leaves everything else alone and is recorded", async () => {
  const [{ sum }] = await rows(others, [wrong]), ray = await saved("Scorching Ray");
  assert.equal(await correctSpellAmounts(await member("owner"), backUp), 6); assert.equal(backups, 1);
  assert.equal((await rows(others, [wrong]))[0].sum, sum); assert.deepEqual(await saved("Scorching Ray"), ray);
  for (const name of wrong) if (name !== "Scorching Ray") assert.equal(amountState(await saved(name), named(name)), "done", name);
  assert.deepEqual(await names("waiting"), []);
  assert.deepEqual(await rows("select actor_id, subject, resulting from admin_event where action='system.spells-corrected'"), [{ actor_id: "owner", subject: "6 Spells", resulting: { corrected: 6, backup: "site-20270101000000" } }]);
  await assert.rejects(correctSpellAmounts(await member("owner"), backUp), /nothing left to correct/);
});
test("then one more click tells allies from enemies, and leaves everything else alone", async () => {
  // Someone made this one work for enemies already.
  await pool.query("update skill_extension set data_json=replace(data_json, '\"ruleId\":\"healing\"', '\"ruleId\":\"healing\",\"affects\":\"enemies\"') where extension_type='spell-construction' and skill_id in (select id from skill where name='Healing Chorus')");
  const report = await spellSidesReport(), listed = spellSides.map(({ name }) => name);
  assert.deepEqual([report.length, report.filter(({ state }) => state === "waiting").length], [listed.length, listed.length - 1]);
  assert.deepEqual(report.filter(({ state }) => state === "changed").map(({ name }) => name), ["Healing Chorus"]);
  const dominion = report.find(({ name }) => name === "Genesis Dominion")!;
  assert.deepEqual([dominion.allies.length, dominion.enemies.length], [1, 2]); assert.match(dominion.allies[0], /^Healing 8/); assert.match(dominion.text, /^Allies heal 8 HP/);
  await assert.rejects(setSpellSides(await member("guide"), backUp), /Only an administrator/);
  const vortex = report.find(({ name }) => name === "Maelstrom Vortex")!;
  assert.deepEqual([vortex.allies, vortex.enemies, vortex.everyone], [[], [], ["Damage 4: Each Step: everyone in the vortex"]]);
  await assert.rejects(setSpellGrowth(await member("owner"), backUp), /set allies and enemies/);
  const [{ sum }] = await rows(others, [listed]), before = await saved("Genesis Dominion"), chorus = await saved("Healing Chorus");
  assert.equal(await setSpellSides(await member("owner"), backUp), listed.length - 1);
  const after = await saved("Genesis Dominion"), told: unknown[] = [];
  assert.deepEqual(JSON.parse(JSON.stringify(after.containers, (key, value) => key === "affects" ? (told.push(value), undefined) : value)), JSON.parse(JSON.stringify(before.containers)));
  assert.deepEqual([calculateSpell(after).baseSpellManaCost, after.modifiers], [calculateSpell(before).baseSpellManaCost, before.modifiers]);
  assert.deepEqual(told, ["allies", "enemies", "enemies"]);
  assert.equal((await rows(others, [listed]))[0].sum, sum); assert.deepEqual(await saved("Healing Chorus"), chorus);
  assert.deepEqual((await spellAmounts()).filter(({ state }) => state === "waiting"), []);
  await assert.rejects(setSpellSides(await member("owner"), backUp), /nothing left to correct/);
});
test("one more click lets Spells grow, and leaves everything else alone", async () => {
  // Someone gave this one a level of their own.
  await pool.query("update skill_extension set data_json=replace(data_json, '\"quantity\":1', '\"quantity\":3') where extension_type='spell-construction' and skill_id in (select id from skill where name='Stone Pebble')");
  const report = await spellGrowthReport(), listed = spellGrowth.map(({ name }) => name), named = (state: string) => report.filter(spell => spell.state === state).map(({ name }) => name);
  // Healing Chorus was made to work for enemies above, so it is someone's own as well.
  assert.deepEqual(named("changed"), ["Healing Chorus", "Stone Pebble"]); assert.equal(named("waiting").length, listed.length - 2);
  const lash = report.find(({ name }) => name === "Aqua Lash")!;
  assert.deepEqual(lash.levels.map(({ level }) => level), ["Apprentice", "Novice", "Master", "High Master", "Grand Master"]);
  assert.match(lash.levels[1].text, /damage becomes 2\.$/); assert.match(lash.levels[1].does[0], /^2 .*damage\. Water/); assert.equal(lash.mana.before, lash.mana.after);
  await assert.rejects(setSpellGrowth(await member("guide"), backUp), /Only an administrator/);

  const [{ sum }] = await rows(others, [listed]), before = await saved("Aqua Lash"), pebble = await saved("Stone Pebble");
  assert.equal(await setSpellGrowth(await member("owner"), backUp), listed.length - 2);
  const after = await saved("Aqua Lash");
  assert.deepEqual(after.progressive.milestones.map(({ changes, description }, i) => [changes.length > 0, description === before.progressive.milestones[i].description]), [[false, true], [true, true], [true, true], [true, true], [true, true]]);
  assert.equal((await rows(others, [listed]))[0].sum, sum); assert.deepEqual(await saved("Stone Pebble"), pebble);
  // The two earlier lists still count these as right, and nothing is offered twice.
  assert.deepEqual([...await spellAmounts(), ...await spellSidesReport(), ...await spellGrowthReport()].filter(({ state }) => state === "waiting"), []);
  assert.deepEqual((await spellAmounts()).filter(({ state }) => state === "changed").map(({ name }) => name), ["Scorching Ray"]);
  assert.equal((await rows("select subject from admin_event where action='system.spells-grown'"))[0].subject, `${listed.length - 2} Spells`);
  await assert.rejects(setSpellGrowth(await member("owner"), backUp), /nothing left to correct/);
});
test("one click makes every bonus and penalty what the text says, and keeps who it is for", async () => {
  // Someone gave this one their own bonus.
  await pool.query("update skill_extension set data_json=replace(data_json, '\"quantity\":5', '\"quantity\":4') where extension_type='spell-construction' and skill_id in (select id from skill where name='Tuning Note')");
  const report = await spellBonuses(), listed = bonusCorrections.map(({ name }) => name);
  assert.deepEqual(report.map(({ name, state }) => [name, state]), listed.map(name => [name, name === "Tuning Note" ? "changed" : "waiting"]).sort(([a], [b]) => a.localeCompare(b)));
  const field = report.find(({ name }) => name === "Biofeedback Field")!;
  assert.deepEqual([field.before, field.after], [["50% bonus", "50% penalty"], ["+10% defense. In a fight: +10% · defense rolls", "−5% attack. In a fight: −5% · attack rolls"]]);
  const hymn = report.find(({ name }) => name === "Battle Hymn of Fury")!, veil = report.find(({ name }) => name === "Chains of Dread")!;
  assert.match(hymn.after[0], /^\+10% accuracy\. In a fight: \+10% · attack rolls \(2 Combat Rounds\)$/); assert.match(veil.after.join(), /In a fight: /); assert.ok(field.mana.after < field.mana.before);
  await assert.rejects(correctSpellBonuses(await member("guide"), backUp), /Only an administrator/);
  const [{ sum }] = await rows(others, [listed]), note = await saved("Tuning Note");
  assert.equal(await correctSpellBonuses(await member("owner"), backUp), listed.length - 1);
  assert.deepEqual((await saved("Biofeedback Field")).containers[0].effects.map(({ quantity, affects, runtimeApplication }) => [quantity, affects, runtimeApplication?.harmful]), [[2, "allies", false], [1, "enemies", true]]);
  assert.equal((await rows(others, [listed]))[0].sum, sum); assert.deepEqual(await saved("Tuning Note"), note);
  // The other lists still count these as right, and nothing is offered twice. Nobody but this test changed a Spell.
  assert.deepEqual([...await spellAmounts(), ...await spellSidesReport(), ...await spellGrowthReport(), ...await spellBonuses()].filter(({ state }) => state === "waiting"), []);
  assert.deepEqual(await names("changed"), ["Scorching Ray"]);
  await assert.rejects(correctSpellBonuses(await member("owner"), backUp), /nothing left to correct/);
});

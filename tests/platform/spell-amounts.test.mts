// The first import read some Spell amounts wrong. An administrator puts them right with one button, once.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import type { Member } from "@/platform/authority/core";
import { amountCorrections, amountState } from "@/features/spell-construction/amount-corrections";
import { parseSpellDocument } from "@/features/spell-construction/spellDocumentCodec";
import { loadEnvironment } from "../../tools/lib/database.mjs";
import { createTestDatabase } from "../../tools/test-database.mjs";
import { imported, named } from "../fixtures/imported-spell";

process.env.DATABASE_URL = await createTestDatabase("spells", loadEnvironment());
const { db, pool } = await import("@/db");
const { correctSpellAmounts, spellAmounts } = await import("@/platform/system/spell-amounts");
const { authorityOf } = await import("@/platform/authority/core");
const rows = async (text: string, values: unknown[] = []) => (await pool.query(text, values)).rows;
const member = async (id: string): Promise<Member> => ({ id, name: id, username: id, email: id + "@example.test", ...await authorityOf(db, id) });
const names = async (state: string) => (await spellAmounts()).filter(spell => spell.state === state).map(({ name }) => name);
const saved = async (name: string) => parseSpellDocument((await rows("select data_json from skill_extension e join skill s on s.id=e.skill_id where s.name=$1 and s.created_by_user_id is null and extension_type='spell-construction'", [name]))[0].data_json);
const others = "select md5(string_agg(md5(e::text), '' order by e.id)) as sum from skill_extension e join skill s on s.id=e.skill_id where not (s.name = any($1) and s.created_by_user_id is null and e.extension_type='spell-construction')";
const wrong = ["Cataclysm", "Edge Sigil", "Lightning Chain", "Scorching Ray", "Storm Nexus"];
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
  assert.deepEqual(await names("waiting"), ["Cataclysm", "Edge Sigil", "Lightning Chain", "Storm Nexus"]);
  assert.deepEqual(await names("changed"), ["Scorching Ray"]);
  const [sigil] = (await spellAmounts()).filter(({ name }) => name === "Edge Sigil");
  assert.deepEqual([sigil.before, sigil.after], [["1 damage"], ["+6 damage. Resonant, each hit: one weapon"]]);
  assert.equal(sigil.mana.after - sigil.mana.before, 10); assert.equal(sigil.mana.sheet, 21);
  await assert.rejects(correctSpellAmounts(await member("guide"), backUp), /Only an administrator/);
});
test("without a backup nothing changes", async () => {
  await assert.rejects(correctSpellAmounts(await member("owner"), async () => { throw new Error("disk full"); }), /backup didn’t work, so no Spell was changed/);
  assert.equal((await names("waiting")).length, 4);
});
test("one click corrects them all, leaves everything else alone and is recorded", async () => {
  const [{ sum }] = await rows(others, [wrong]), ray = await saved("Scorching Ray");
  assert.equal(await correctSpellAmounts(await member("owner"), backUp), 4); assert.equal(backups, 1);
  assert.equal((await rows(others, [wrong]))[0].sum, sum); assert.deepEqual(await saved("Scorching Ray"), ray);
  for (const name of wrong) if (name !== "Scorching Ray") assert.equal(amountState(await saved(name), named(name)), "done", name);
  assert.deepEqual(await names("waiting"), []);
  assert.deepEqual(await rows("select actor_id, subject, resulting from admin_event where action='system.spells-corrected'"), [{ actor_id: "owner", subject: "4 Spells", resulting: { corrected: 4, backup: "site-20270101000000" } }]);
  await assert.rejects(correctSpellAmounts(await member("owner"), backUp), /nothing left to correct/);
});

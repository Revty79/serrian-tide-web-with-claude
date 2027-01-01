// A site whose Rattlesnake came over with only the word gets its venom with one button, once.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import type { Member } from "@/platform/authority/core";
import { loadEnvironment } from "../../tools/lib/database.mjs";
import { createTestDatabase } from "../../tools/test-database.mjs";

process.env.DATABASE_URL = await createTestDatabase("venoms", loadEnvironment());
const { db, pool } = await import("@/db");
const { setVenoms, waitingVenoms } = await import("@/platform/system/venoms"), { authorityOf } = await import("@/platform/authority/core");
const rows = async (text: string, values: unknown[] = []) => (await pool.query(text, values)).rows;
const member = async (id: string): Promise<Member> => ({ id, name: id, username: id, email: id + "@example.test", ...await authorityOf(db, id) });
const bite = async () => (await rows("select a.special_effect, a.authoring_json, b.mechanical_effect, b.authoring_json as ability from creature_attacks a join creature_abilities b on b.creature_id=a.creature_id where a.canonical_id='ATK-RATTLESNAKE-VENOMOUS-BITE'"))[0];
/** As the first import left it. */
const bare = async () => {
  await rows("update creature_attacks set authoring_json=null, special_effect='Venom' where canonical_id='ATK-RATTLESNAKE-VENOMOUS-BITE'");
  await rows("update creature_abilities set authoring_json=null, mechanical_effect='A successful venom-delivering bite exposes the target to a venom effect; exact poison resolution remains to be defined.' where canonical_id='ABL-RATTLESNAKE-VENOM'");
};
let backups = 0;
const backUp = async () => { backups++; return "site-20270101000000"; };

before(async () => {
  for (const [id, role] of [["owner", "admin"], ["guide", "god"]]) {
    await rows(`insert into "user" (id, name, email, username, display_username) values ($1,$1,$2,$1,$1)`, [id, id + "@example.test"]);
    await rows("insert into user_role (user_id, role) values ($1,$2)", [id, role]);
  }
});
after(() => pool.end());

test("a new site starts with the venom written down, and the button writes down the same", async () => {
  const fresh = await bite();
  assert.deepEqual([(await waitingVenoms()).length, fresh.special_effect, fresh.authoring_json.onHitEffects.length, fresh.ability.activationType], [0, "", 1, "passive"]);
  await assert.rejects(setVenoms(await member("owner"), backUp), /nothing left to set/);
  await bare();
  assert.deepEqual((await waitingVenoms()).map(({ name, attack }) => [name, attack]), [["Rattlesnake", "Venomous Bite"]]);
  await assert.rejects(setVenoms(await member("guide"), backUp), /Only an administrator/);
  await assert.rejects(setVenoms(await member("owner"), async () => { throw new Error("full"); }), /no Creature was changed/);
  assert.equal(backups, 0);
  assert.deepEqual(await setVenoms(await member("owner"), backUp), ["Rattlesnake"]);
  assert.deepEqual([backups, await bite(), await waitingVenoms()], [1, fresh, []]);
});

test("what someone wrote on it stays, and so does a Creature that isn't the site's own", async () => {
  await bare();
  await rows("update creature_abilities set mechanical_effect='It hurts.' where canonical_id='ABL-RATTLESNAKE-VENOM'");
  await setVenoms(await member("owner"), backUp);
  assert.equal((await bite()).mechanical_effect, "It hurts.");
  await bare();
  await rows("update creature_attacks set special_effect='Venom, 5 damage' where canonical_id='ATK-RATTLESNAKE-VENOMOUS-BITE'");
  assert.deepEqual(await waitingVenoms(), []);
  await bare();
  await rows("update creatures set created_by_user_id='guide' where canonical_name='Rattlesnake'");
  assert.deepEqual(await waitingVenoms(), []);
});

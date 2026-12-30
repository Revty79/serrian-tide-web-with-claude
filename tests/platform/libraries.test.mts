// The official libraries are hidden from members until an administrator marks them, using the original classifier.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import type { Member } from "@/platform/authority/core";
import { loadEnvironment } from "../../tools/lib/database.mjs";
import { createTestDatabase } from "../../tools/test-database.mjs";

process.env.DATABASE_URL = await createTestDatabase("libraries", loadEnvironment());
const { db, pool } = await import("@/db");
const { librariesAreHidden, libraryReport, publishLibraries } = await import("@/platform/system/libraries");
const { authorityOf } = await import("@/platform/authority/core");
const count = async (text: string) => Number((await pool.query(text)).rows[0].count);
const member = async (id: string): Promise<Member> => ({ id, name: id, username: id, email: id + "@example.test", ...await authorityOf(db, id) });

before(async () => {
  for (const [id, role] of [["owner", "admin"], ["guide", "god"]]) {
    await pool.query(`insert into "user" (id, name, email, username, display_username) values ($1,$1,$2,$1,$1)`, [id, id + "@example.test"]);
    await pool.query("insert into user_role (user_id, role) values ($1,$2)", [id, role]);
  }
  // Someone's own Item, made to look as much like a shipped one as possible.
  await pool.query(`insert into items overriding system value select (jsonb_populate_record(i, '{"id":900000001,"name":"My homebrew blade","canonical_id":"HOMEBREW-1","source_external_id":"HOMEBREW-1","created_by_user_id":"guide"}')).* from items i order by id limit 1`);
});
after(() => pool.end());

test("shipped content starts hidden and complete", async () => {
  assert.equal(await librariesAreHidden(), true);
  const report = await libraryReport();
  assert.equal(report.ready, true);
  assert.deepEqual(report.kinds.map(kind => [kind.label, kind.total, kind.official]), [["Races", 56, 0], ["Creatures", 90, 0], ["Skills", 1137, 0], ["Derived Abilities", 6, 0]]);
  assert.deepEqual(report.items, { total: 1008, official: 0 });
});
test("only an administrator can mark it", async () => {
  await assert.rejects(publishLibraries(await member("guide"), { items: true, later: true }), /Only an administrator/);
  assert.equal(await count("select count(*) from races where is_system_canon"), 0);
});
test("marking changes the designation only, records who did it, and is safe to repeat", async () => {
  const content = "select md5(string_agg(md5((to_jsonb(s) - 'is_system_canon' - 'canon_marked_at' - 'canon_marked_by_user_id' - 'updated_at')::text), '' order by id)) as count from skill s";
  const before = (await pool.query(content)).rows[0].count;
  assert.equal(await publishLibraries(await member("owner"), { items: true, later: false }), 56 + 90 + 1137 + 6 + 1007);
  assert.equal((await pool.query(content)).rows[0].count, before);
  assert.equal(await librariesAreHidden(), false);
  assert.equal(await count("select count(*) from items where is_system_canon and canon_marked_by_user_id='owner'"), 1007);
  assert.equal(await count("select count(*) from items where is_system_canon and created_by_user_id is not null"), 0);
  assert.equal(await publishLibraries(await member("owner"), { items: true, later: false }), 0);
  const { later } = await libraryReport();
  assert.equal(await publishLibraries(await member("owner"), { items: true, later: true }), later.length);
  assert.equal((await libraryReport()).later.length, 0);
});

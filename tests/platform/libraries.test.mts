// Members see a library record only once an administrator marks it official. The lists show the site's own records.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import type { Member } from "@/platform/authority/core";
import { loadEnvironment } from "../../tools/lib/database.mjs";
import { createTestDatabase } from "../../tools/test-database.mjs";

process.env.DATABASE_URL = await createTestDatabase("libraries", loadEnvironment());
const { db, pool } = await import("@/db");
const { librariesAreHidden, libraryReport, publishLibraries } = await import("@/platform/system/libraries");
const { authorityOf } = await import("@/platform/authority/core");
const rows = async (text: string, values: unknown[] = []) => (await pool.query(text, values)).rows;
const count = async (text: string) => Number((await rows(text))[0].count);
const member = async (id: string): Promise<Member> => ({ id, name: id, username: id, email: id + "@example.test", ...await authorityOf(db, id) });
const library = async (id: string) => (await libraryReport()).find(entry => entry.id === id)!;
const copyRace = async (name: string, creator: string | null, archived = false) => (await rows(`insert into races (name, size, created_by_user_id, archived_at, archive_reason) values ($1,'Medium',$2,$3,$4) returning id`, [name, creator, archived ? new Date() : null, archived ? "Not used" : ""]))[0].id as number;
let homebrew = 0;

before(async () => {
  for (const [id, role] of [["owner", "admin"], ["helper", "admin"], ["guide", "god"]]) {
    await pool.query(`insert into "user" (id, name, email, username, display_username) values ($1,$1,$2,$1,$1)`, [id, id + "@example.test"]);
    await pool.query("insert into user_role (user_id, role) values ($1,$2)", [id, role]);
  }
  homebrew = await copyRace("Marsh Folk", "guide");
});
after(() => pool.end());

test("every record that isn't official yet is listed by name, whatever list it came from", async () => {
  assert.equal(await librariesAreHidden(), true);
  const races = await count("select count(*) from races where created_by_user_id is null");
  await copyRace("Newly Written", null); await copyRace("Put Away", null, true);
  const report = await libraryReport();
  assert.deepEqual(report.map(entry => entry.label), ["Races", "Creatures", "Skills", "Derived Abilities", "Equipment", "Inventory"]);
  assert.ok(report.every(entry => entry.official === 0));
  assert.equal(report[0].waiting.length, races + 1); assert.ok(report[0].waiting.some(row => row.name === "Newly Written"));
  assert.ok(!report[0].waiting.some(row => row.name === "Put Away" || row.name === "Marsh Folk"), "archived records and a member's own aren't listed");
  assert.equal(report[4].waiting.length + report[5].waiting.length, await count("select count(*) from items where archived_at is null"));
});
test("only an administrator can mark records, and never a member's own", async () => {
  const [first, second] = (await library("race")).waiting;
  await assert.rejects(publishLibraries(await member("guide"), { race: [first.id] }), /Only an administrator/);
  await assert.rejects(publishLibraries(await member("owner"), {}), /Tick at least one/);
  await assert.rejects(publishLibraries(await member("owner"), { race: ["1; drop table races" as unknown as number] }), /isn’t readable/);
  await assert.rejects(publishLibraries(await member("owner"), { race: [first.id, second.id, homebrew] }), /belong to a member, so nothing was changed/);
  assert.equal(await count("select count(*) from races where is_system_canon"), 0);
});
test("marking changes only what was ticked, records who did it, and is safe to repeat", async () => {
  const content = "select md5(string_agg(md5((to_jsonb(s) - 'is_system_canon' - 'canon_marked_at' - 'canon_marked_by_user_id' - 'updated_at')::text), '' order by id)) as sum from skill s";
  const [{ sum }] = await rows(content), races = (await library("race")).waiting.slice(0, 2).map(row => row.id), skills = (await library("skill")).waiting.map(row => row.id);
  const sword = (await library("equipment")).waiting[0].id;
  assert.equal(await publishLibraries(await member("owner"), { race: races, skill: skills, equipment: [sword] }), 2 + skills.length + 1);
  assert.equal((await rows(content))[0].sum, sum); assert.equal(await librariesAreHidden(), false);
  assert.deepEqual((await rows("select id from races where is_system_canon and canon_marked_by_user_id='owner' order by id")).map(row => row.id), [...races].sort((a, b) => a - b));
  assert.equal((await library("skill")).waiting.length, 0); assert.equal((await library("race")).official, 2);
  assert.deepEqual(await rows("select resulting from admin_event where action='system.libraries-published'"), [{ resulting: { marked: 3 + skills.length, Races: 2, Skills: skills.length, Equipment: 1 } }]);
  assert.deepEqual((await rows("select catalog_key, activation_method, activated_by_user_id from catalog_visibility_scope_activation order by 1")).map(row => Object.values(row).join(" ")), ["equipment manual owner", "race manual owner", "skill manual owner"]);
  assert.equal(await publishLibraries(await member("owner"), { race: races }), 0);
});
test("the Website Owner's own records count as the site's, and nobody else's do", async () => {
  const mine = await copyRace("Owner's Folk", "owner"), theirs = await copyRace("Helper's Folk", "helper");
  const listed = async () => (await library("race")).waiting.map(row => row.id);
  assert.ok((await listed()).includes(mine) && (await listed()).includes(theirs), "before anyone claims the site, its administrators stand in");
  await pool.query("insert into website_owner (user_id) values ('owner')");
  assert.ok((await listed()).includes(mine) && !(await listed()).includes(theirs));
  await assert.rejects(publishLibraries(await member("owner"), { race: [theirs] }), /belong to a member/);
  assert.equal(await publishLibraries(await member("helper"), { race: [mine] }), 1);
});

test("an administrator says which armor can be layered, in one list", async () => {
  const { armorLayers, setArmorLayers } = await import("@/platform/system/armor-layers");
  // Someone's own armor isn't the site's.
  const [{ id: own }] = await rows("update items set created_by_user_id='guide', is_system_canon=false, canon_marked_by_user_id=null, canon_marked_at=null where name='Scale Mail' returning id");
  const owner = await member("owner"), before = await armorLayers(), piece = (name: string) => before.find(entry => entry.name === name)!;
  assert.equal(before.length, await count("select count(*) from armor_profiles a join items i on i.id=a.item_id where i.name<>'Scale Mail' and i.archived_at is null and i.catalog_scope='equipment'")); assert.ok(!before.some(({ id }) => id === own));
  assert.deepEqual(["Padded Vest", "Chain Shirt", "Chainmail", "Plate Armor", "Half Plate", "Ballistic Vest"].map(name => [piece(name).layer, piece(name).suggested]), [["", "Padding"], ["", "Mail"], ["", "Mail"], ["", "Plate"], ["", "Plate"], ["", ""]]);

  const chosen = new Map([[piece("Padded Vest").id, " Padding "], [piece("Plate Armor").id, "Plate"], [own, "Plate"], [999999, "Plate"]]);
  await assert.rejects(setArmorLayers(await member("guide"), chosen), /Only an administrator/);
  await assert.rejects(setArmorLayers(owner, new Map([[piece("Padded Vest").id, "x".repeat(81)]])), /80 characters/);
  assert.equal(await setArmorLayers(owner, chosen), 2);
  assert.deepEqual(await rows("select i.name, a.armor_layer layer from armor_profiles a join items i on i.id=a.item_id where a.armor_layer<>'' order by 1"), [{ name: "Padded Vest", layer: "Padding" }, { name: "Plate Armor", layer: "Plate" }]);
  await assert.rejects(setArmorLayers(owner, chosen), /Nothing was changed/);
  assert.equal(await setArmorLayers(owner, new Map([[piece("Plate Armor").id, ""]])), 1);
  assert.deepEqual((await rows("select subject, previous, resulting from admin_event where action='system.armor-layers-set' order by id desc limit 1"))[0], { subject: "1 piece of armor", previous: { "Plate Armor": "Plate" }, resulting: { "Plate Armor": "" } });
});

// What the original site records about Fate, armor layers, adventures and a Session under way arrives here in this site's
// own form, still works, and comes back the same from a backup. Everything in it is made up.
import assert from "node:assert/strict";
import { rmSync } from "node:fs";
import path from "node:path";
import { after, before, test } from "node:test";
import { randomUUID } from "node:crypto";
import { dropTestDatabase, createDatabase, loadEnvironment, openWritable, root, TEST_PREFIX, withDatabase } from "../../tools/lib/database.mjs";
import { describeTables, readChecksums, steady, summarize } from "../../tools/lib/records.mjs";
import { createTestDatabase } from "../../tools/test-database.mjs";
import { makeOriginal } from "../fixtures/original-site.mjs";

const real = loadEnvironment(), originUrl = await createTestDatabase("handoff_origin", real), siteUrl = await createTestDatabase("handoff_site", real);
process.env.DATABASE_URL = siteUrl; // From here on, the disposable site is the website.
const engine = await import("../../tools/lib/transfer.mjs");
const file = path.join(root, ".local/test-storage/handoff.dump"), saved = path.join(root, ".local/test-storage/handoff-backup.dump");
type Row = Record<string, unknown>;
const query = async <T = Row,>(url: string, text: string, values: unknown[] = []) => { const pool = await openWritable(url, { testOnly: true }); try { return (await pool.query(text, values)).rows as T[]; } finally { await pool.end(); } };
const insert = async (table: string, values: Row) => (await query<{ id: number }>(originUrl, `insert into ${table} (${Object.keys(values)}) values (${Object.keys(values).map((_, i) => "$" + (i + 1))}) returning *`, Object.values(values)))[0].id;

const ids: Record<string, number> = {}, [adventure, harbor, marsh, letter, dart, wall, pending, request] = Array.from({ length: 8 }, () => randomUUID()), map = randomUUID();
const picture = Buffer.from("a chart of the drowned quarter").toString("base64"), hash = "5a".repeat(32);
const layer = "Quilted lining under everything, second winter issue";
const card = { body: "", instructions: "", quantity: 1, credits: 0, experience: 0, fame: 0, quintessence: 0 };
const draft = (notes: string) => ({ format: 1, title: "The seventh tide", introduction: "The bell rings twice.", description: "Who rang it?", notes, players: "Bring rope", objectives: "Find the ringer", endings: "The bell sinks", start: harbor,
  cast: [], facts: [{ id: randomUUID(), name: "Bells rung", value: 17 }, { id: randomUUID(), name: "Trusted", value: true }],
  scenes: [{ id: harbor, title: "Harbor", chapter: "One", optional: false, location: "Pier 9", description: "Fog", notes: "", routes: [marsh], people: [], encounters: [], cards: [{ ...card, id: letter, kind: "handout", title: "Chart", image: hash }] },
    { id: marsh, title: "Marsh", chapter: "", optional: true, location: "", description: "", notes: "", routes: [], people: [], encounters: [], cards: [{ ...card, id: randomUUID(), kind: "note", title: "Tide table", body: "High at 4:40" }] }] });
const [older, newer] = [draft("First thoughts"), draft("The mayor did it")];
// A Session under way, held by a trap, with two pauses and settings nobody has by default.
const settings = { mode: "manual", passive: true, preference: { mode: "automatic", passive: true, policy: 7 } };
let play: Row = {}, pause: Row = {};

before(async () => {
  const origin = await openWritable(originUrl, { testOnly: true });
  await makeOriginal(origin).finally(() => origin.end());
  for (const [id, name, roles] of [["g1", "Maris", ["god", "admin"]], ["p1", "Oren", ["player"]]] as const) {
    await query(originUrl, `insert into "user" (id, name, email, username, display_username) values ($1,$2,$3,lower($2),$2)`, [id, name, name + "@example.test"]);
    for (const role of roles) await query(originUrl, "insert into user_role (user_id, role) values ($1,$2)", [id, role]);
  }
  for (const [key, method, policy] of [["down", "Rolled", "half-down"], ["up", "Rolled", "half-up"], ["full", "Rolled", "full"], ["undecided", "Rolled", null], ["assigned", "Assigned", "half-up"]] as const) {
    ids[key] = await insert("campaign", { name: "Tide " + key, created_by_user_id: "g1", attribute_points: 137, skill_points: 41, max_starting_skill: 23, points_to_unlock_next_tier: 29, max_points_in_skill: 97,
      starting_credit_amount: 313, currency_system: "Credits", fate_point_method: method, assigned_fate_points: method === "Assigned" ? 6 : null });
    if (policy) await query(originUrl, "insert into campaign_fate_policy values ($1,$2)", [ids[key], policy]);
    for (const user of ["g1", "p1"]) await insert("campaign_player", { campaign_id: ids[key], user_id: user, is_npc_controller: user === "g1" });
  }
  // Oren's Characters: 9 rolled at half, rounded down, is 4. The other rolled before the G.O.D. changed the setting.
  for (const [key, campaign, policy, face, award] of [["oren", "down", "half-down", 9, 4], ["early", "up", "full", 7, 7], ["unrolled", "down", null, 0, null]] as const) {
    ids[key] = await insert("campaign_character", { campaign_id: ids[campaign], player_user_id: "p1", name: "Oren " + key, is_npc: false });
    await query(originUrl, "insert into campaign_character_profile (character_id, fate_points) values ($1,$2)", [ids[key], award]);
    if (policy) await query(originUrl, "insert into character_fate_roll values ($1,$2,$3,$4,'2026-12-30 21:14')", [ids[key], policy, face, award]);
  }
  for (const [key, name] of [["coat", "Tidewarden coat"], ["plain", "Plain vest"], ["charm", "Tin charm"]]) ids[key] = await insert("items", { canonical_id: "TIDE-" + key.toUpperCase(), name, catalog_scope: "equipment", equipment_group: "armor", record_type: "Armor", family: "Armor", category: "Coats", price_basis: "each", created_by_user_id: "g1" });
  for (const key of ["coat", "plain"]) await query(originUrl, "insert into armor_profiles (item_id) values ($1)", [ids[key]]);
  await query(originUrl, "insert into item_armor_layer values ($1,$2),($3,'Left over')", [ids.coat, `  ${layer} `, ids.charm]);

  await query(originUrl, "insert into tabletop_adventure (id, owner, revision, title) values ($1,'g1',2,'The seventh tide')", [adventure]);
  for (const [i, document] of [older, newer].entries()) await query(originUrl, "insert into tabletop_adventure_revision (adventure, revision, document) values ($1,$2,$3)", [adventure, i + 1, JSON.stringify({ document, pictures: { [hash]: picture } })]);
  ids.session = await insert("campaign_session", { campaign_id: ids.down, title: "The seventh tide", sequence_number: 4, status: "active", started_at: new Date() });
  for (const [i, key] of ["pier", "cellar"].entries()) ids[key] = await insert("campaign_session_scene", { campaign_id: ids.down, session_id: ids.session, title: key, sequence_number: i + 1, status: "active", started_at: new Date() });
  await insert("campaign_session_roster", { campaign_id: ids.down, session_id: ids.session, character_id: ids.oren });
  await insert("campaign_session_scene_member", { campaign_id: ids.down, session_id: ids.session, scene_id: ids.pier, character_id: ids.oren });
  await query(originUrl, "insert into tabletop_adventure_instance (request, campaign_id, session_id, adventure, revision, playthrough, manifest, facts, version) values ($1,$2,$3,$4,1,3,$5,$6,5)", [randomUUID(), ids.down, ids.session, adventure,
    JSON.stringify({ scenes: { [harbor]: ids.pier, [marsh]: ids.cellar }, encounters: {}, people: {}, pins: [], dependencies: [], stamp: "s", links: {}, matches: {} }), JSON.stringify([{ ...older.facts[0], value: 23 }, older.facts[1]])]);
  const who = { id: ids.oren, owner: "p1" }, field = { map, pin: 4, from: { x: 31, y: 12 }, to: { x: 33, y: 14 } };
  play = { targets: [], replies: [{ actor: who, note: "You hear a click." }], requests: [{ id: request, actor: who, manual: true, intent: { op: "act", id: wall, version: 3, action: "Search", step: 11, pin: 4 } }],
    hazards: [{ id: dart, by: "g1", version: 9, kind: "Pressure plate", control: "review", name: "Dart wall", publicName: "Loose tile", detail: "Holes", reason: "Guards the bell", field, trigger: "entry", once: true, hidden: true, stop: true, blocked: false, reveal: true,
      damage: 13, location: 6, automatic: ["Detect"], state: "Armed", attempts: [{ actor: who, verb: "Detect", status: "Failed", roll: 812 }], bypassed: [], readers: [who], hits: 2, marked: [who], noticed: [who] }],
    events: [{ id: pending, hazard: dart, actor: who, map, at: { x: 31, y: 13 }, trigger: "entry", destination: { x: 38, y: 13 }, roll: 813, reaction: true }], resume: [{ actor: { id: 99, owner: "p1" }, map, to: { x: 5, y: 6 }, step: 2 }] };
  for (const [subject, revision, details] of [["scene:control:" + ids.session, 6, settings], ["scene:" + ids.pier + ":interactions", 14, play]] as const)
    await insert("tabletop_map_state", { campaign_id: ids.down, session_id: ids.session, subject, actor: "g1", revision, details: JSON.stringify(details) });
  pause = { paused: false, scenes: [ids.cellar], characters: [ids.oren] };
  for (const [revision, details] of [[1, { paused: true }], [2, pause]] as const) await insert("tabletop_live_decision", { campaign_id: ids.down, session_id: ids.session, actor: "g1", kind: "pause", subject: "table", revision, details: JSON.stringify(details) });
});
after(async () => {
  await (await import("@/db")).pool.end();
  for (const name of ["handoff_origin", "handoff_site", "handoff_restored", "handoff_scratch"]) await dropTestDatabase(real, TEST_PREFIX + name);
  for (const dump of [file, saved]) rmSync(dump, { force: true });
});
/** Each table's records as one checksum, but not the sign-ins, which never leave a site. */
async function everything(url: string) {
  const pool = await openWritable(url, { testOnly: true }), client = await pool.connect();
  try {
    await steady(client);
    const found: Record<string, string> = {};
    for (const table of await describeTables(client)) found[table.name] = JSON.stringify(summarize(await readChecksums(client, table)));
    return found;
  } finally { client.release(); await pool.end(); }
}
async function arrived(url: string) {
  assert.deepEqual(await query(url, "select name, fate_point_share share, fate_point_rounding rounding from campaign order by id"), [["down", "half", "down"], ["up", "half", "up"], ["full", "full", null], ["undecided", null, null], ["assigned", null, null]]
    .map(([name, share, rounding]) => ({ name: "Tide " + name, share, rounding })));
  assert.deepEqual(await query(url, "select fate_roll roll, fate_points points from campaign_character_profile order by character_id"), [{ roll: 9, points: 4 }, { roll: 7, points: 7 }, { roll: null, points: null }]);
  assert.deepEqual(await query(url, "select i.name, a.armor_layer layer from armor_profiles a join items i on i.id=a.item_id where i.id=any($1) order by i.id", [[ids.coat, ids.plain]]), [{ name: "Tidewarden coat", layer }, { name: "Plain vest", layer: "" }]);
  assert.deepEqual(await query(url, "select revision, document from tabletop_adventure_revision order by revision"), [{ revision: 1, document: older }, { revision: 2, document: newer }]);
  assert.deepEqual(await query(url, "select adventure, hash, artwork from tabletop_adventure_picture"), [{ adventure, hash, artwork: picture }]);
  assert.deepEqual(await query(url, "select revision, playthrough, version, facts->0->'value' bells from tabletop_adventure_instance"), [{ revision: 1, playthrough: 3, version: 5, bells: 23 }]);
  assert.deepEqual(await query(url, "select revision, details from tabletop_map_state order by revision"), [{ revision: 6, details: settings }, { revision: 14, details: play }]);
  assert.deepEqual(await query(url, "select revision, details from tabletop_live_decision order by revision"), [{ revision: 1, details: { paused: true } }, { revision: 2, details: pause }]);
}

test("every record finds its place, and what has none is named", async () => {
  await engine.backupDatabase(originUrl, file);
  const source = await engine.prepareSource({ file, scratch: "handoff_scratch" }), left = Object.fromEntries(source.notUsed.map((entry: { table: string; column?: string; records: number }) => [entry.table + (entry.column ? "." + entry.column : ""), entry.records]));
  // A policy of a Campaign that doesn't roll, a layer on something that isn't armor, when each Fate roll was made, and the setting it was made under if that changed since.
  for (const [what, records] of Object.entries({ campaign_fate_policy: 1, item_armor_layer: 1, "character_fate_roll.rolled_at": 2, "character_fate_roll.policy": 1 })) assert.equal(left[what], records, what);
  assert.deepEqual(Object.keys(left).filter(name => /adventure|fate|armor|map_state|decision/.test(name)).length, 4);
  await arrived(source.url);
  await engine.replaceAll(source, { owner: "Maris" });
  await arrived(siteUrl);
});

test("this site's own pages read them: the adventure, its picture and the Session prepared from it", async () => {
  const { adventureCommand } = await import("@/features/tabletop-adventure/service"), ask = (action: Parameters<typeof adventureCommand>[1] extends infer T ? T : never) => adventureCommand("g1", { campaign: ids.down, action } as never);
  const open = await ask({ op: "open", id: adventure, revision: 2 } as never), guide = await ask({ op: "guide", session: ids.session } as never);
  assert.ok(open.kind === "open" && guide.kind === "guide");
  assert.deepEqual(open.saved.document, newer);
  assert.deepEqual([guide.guide.facts[0].value, guide.guide.plan.notes, guide.guide.scenes[harbor]], [23, "First thoughts", ids.pier]);
  // Editing it keeps both older versions and the picture.
  const edited = await ask({ op: "save", existing: { id: adventure, revision: 2 }, draft: { ...newer, notes: "The bell did it" } } as never);
  assert.ok(edited.kind === "open" && edited.saved.revision === 3);
  await query(siteUrl, "delete from tabletop_adventure_revision where revision=3"); await query(siteUrl, "update tabletop_adventure set revision=2");
});

test("a backup of this site restores to exactly the same records", async () => {
  await engine.backupDatabase(siteUrl, saved);
  const url = withDatabase(real, TEST_PREFIX + "handoff_restored");
  await dropTestDatabase(real, TEST_PREFIX + "handoff_restored"); await createDatabase(real, TEST_PREFIX + "handoff_restored");
  await engine.restoreDatabase(saved, url);
  await arrived(url);
  const [before, after] = [await everything(siteUrl), await everything(url)];
  assert.ok(Object.keys(before).length > 390);
  assert.deepEqual(after, before);
});

test("the Session goes on where it stopped: still held, still paused, with the same decision open", async () => {
  const { db } = await import("@/db"), { access } = await import("@/features/tabletop-interaction/records"), { checkCloseout, held, pauses } = await import("@/features/tabletop-multiplayer/holds");
  const { executeCommand } = await import("@/features/tabletop-session/service"), at = { campaign: ids.down, session: ids.session, scene: ids.pier };
  assert.deepEqual(await db.transaction(tx => access(tx, at)), { mode: "manual", passive: true, version: 6, policy: 7 });
  assert.deepEqual(await db.transaction(tx => pauses(tx, ids.session)), { table: false, scenes: [ids.cellar], characters: [ids.oren], aside: [], revision: 2 });
  const holding = () => db.transaction(tx => held(tx, ids.session, ids.oren));
  const god = async (action: Row) => executeCommand("g1", { ...at, playRevision: (await db.transaction(tx => pauses(tx, ids.session))).revision, request: randomUUID(), action });
  await god({ kind: "pause", paused: false, revision: 2, target: "character", character: ids.oren });
  assert.equal(await holding(), true, "The trap holds him still.");
  await assert.rejects(db.transaction(tx => checkCloseout(tx, ids.session, ids.pier)), /still waiting on the map/);
  await god({ kind: "hazard", order: { op: "adjudicate", event: pending, choice: "resume", reason: "He steps back" } });
  assert.equal(await holding(), false);
  await god({ kind: "interact", operation: { op: "rule", request, result: "manual", note: "You find a brass key." } });
  await db.transaction(tx => checkCloseout(tx, ids.session, ids.pier));
});

test("the original was only read", async () => {
  assert.deepEqual(await query(originUrl, "select count(*)::int n, min(policy) policy from character_fate_roll"), [{ n: 2, policy: "full" }]);
  assert.equal((await query<{ has: boolean }>(originUrl, "select bool_and(document ? 'pictures') has from tabletop_adventure_revision"))[0].has, true);
});

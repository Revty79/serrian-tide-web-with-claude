// What exists in a World, its dates on the timeline, and starting a Campaign from it.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { loadEnvironment } from "../../tools/lib/database.mjs";
import { createTestDatabase } from "../../tools/test-database.mjs";
import { emptyLists, existsIn, type Moment, type MomentKind, type WorldLists, type WorldStart, worldListsSchema } from "@/platform/worlds/library";
import type { HistoricalTime } from "@/features/worlds/history";

process.env.DATABASE_URL = await createTestDatabase("worlds", loadEnvironment());
const { db, pool } = await import("@/db");
const worlds = await import("@/features/worlds/world-service"), library = await import("@/platform/worlds/library-service"), starts = await import("@/platform/worlds/start-service");
const continuity = await import("@/features/worlds/world-continuity-service"), { withWorldRequestAuthority } = await import("@/features/worlds/world-authorization-context");

const rows = async <T = Record<string, unknown>,>(text: string, values: unknown[] = []) => (await pool.query(text, values)).rows as T[];
async function person(id: string, ...roles: string[]) {
  await rows(`insert into "user" (id, name, email, username, display_username) values ($1,$1,$2,$1,$1)`, [id, id + "@example.test"]);
  await rows("insert into session (id, expires_at, token, updated_at, user_id) values ($1, now() + interval '1 day', $1, now(), $2)", ["session-" + id, id]);
  for (const role of roles) await rows("insert into user_role (user_id, role) values ($1,$2)", [id, role]);
}
/** Runs the way a request from that person's browser does. */
const as = <T,>(userId: string, run: () => Promise<T>) => withWorldRequestAuthority({ userId, sessionId: "session-" + userId, proof: null, review: false, operationId: randomUUID(), reads: new Map() }, run);
const refused = (work: Promise<unknown>, words: RegExp) => assert.rejects(work, (error: Error) => { assert.match(error.message, words); return true; });
const year = (value: number): HistoricalTime => ({ version: 1, scale: "world-year", kind: "known", year: value });
const moment = (what: MomentKind, time: HistoricalTime, extra: Partial<Moment["entry"]> = {}): Moment => ({ id: 1, what, entry: { id: "x", title: "x", time, narrative: "recorded", archived: false, ...extra } });
const campaign = async (userId: string, name: string) => (await rows<{ id: number }>("insert into campaign (name,overview,attribute_points,skill_points,max_starting_skill,points_to_unlock_next_tier,max_points_in_skill,starting_credit_amount,currency_system,fate_point_method,assigned_fate_points,created_by_user_id) values ($1,'',1,1,1,1,1,1,'Credits','Assigned',1,$2) returning id", [name, userId]))[0].id;
/** Takes one record of the seeded library and makes it canon, or somebody's own. */
async function record(kind: "race" | "creature" | "item", name: string, owner: string | null) {
  const [{ id }] = await rows<{ id: number }>(`select id from ${kind}s where not is_system_canon and created_by_user_id is null order by id limit 1`);
  await rows(`update ${kind}s set ${kind === "creature" ? "canonical_name" : "name"}=$1, archived_at=null, created_by_user_id=$2, is_system_canon=$2::text is null, canon_marked_by_user_id=case when $2::text is null then 'maker' end, canon_marked_at=case when $2::text is null then now() end where id=$3`, [name, owner, id]);
  return id;
}

let worldId = "", timelineId = "", ids: Record<"human" | "tidefolk" | "ownRace" | "drake" | "ownCreature" | "rope", number>;
const start = (extra: Partial<WorldStart> = {}): WorldStart => ({ requestId: randomUUID(), worldId, timelineId, releaseId: null, protectedContent: false, name: "Tidefall for the Long Tide", description: "", classification: "primary", startingYear: null, divergenceYear: null, divergenceEvent: "", home: true, ...extra });
const lists = (extra: Partial<WorldLists> = {}): WorldLists => ({ ...emptyLists(), races: [ids.human, ids.tidefolk, ids.ownRace], playableRaces: [ids.human], creatures: [ids.drake, ids.ownCreature], items: [ids.rope], systems: ["Tier 1", "Faith"], ...extra });
const read = (userId = "maker", timeline: string | null = null) => as(userId, () => library.readWorldLibrary(userId, worldId, timeline));
const change = (input: unknown, userId = "maker") => library.changeWorldLibrary(userId, worldId, input);

before(async () => {
  await person("maker", "god"); await person("other", "god"); await person("player", "player");
  worldId = await worlds.createWorld("maker", { name: "Tidefall" });
  timelineId = (await rows<{ id: string }>("select id from world_timeline where world_id=$1 and is_primary", [worldId]))[0].id;
  ids = { human: await record("race", "Human", null), tidefolk: await record("race", "Tidefolk", null), ownRace: await record("race", "Maker's Secret Race", "maker"), drake: await record("creature", "Reef Drake", null), ownCreature: await record("creature", "Maker's Beast", "maker"), rope: await record("item", "Rope", null) };
});
after(() => pool.end());

test("dates decide what is there in a year", () => {
  assert.equal(existsIn(5, []), true);
  assert.equal(existsIn(499, [moment("appeared", year(500))]), false); assert.equal(existsIn(500, [moment("appeared", year(500))]), true);
  // It was already there before anyone found it.
  assert.equal(existsIn(10, [moment("discovered", year(500))]), true);
  const gone = [moment("appeared", year(100)), moment("vanished", year(300)), moment("returned", year(900))];
  assert.deepEqual([50, 200, 300, 600, 900].map(at => existsIn(at, gone)), [false, true, false, false, true]);
  assert.deepEqual([200, 400].map(at => existsIn(at, [moment("vanished", year(300))])), [true, false]);
  // Unsure, planned and archived accounts never take something away.
  const between: HistoricalTime = { version: 1, scale: "world-year", kind: "window", startYear: 100, endYear: 200 };
  assert.equal(existsIn(100, [moment("appeared", between)]), true); assert.equal(existsIn(150, [moment("vanished", between)]), true); assert.equal(existsIn(200, [moment("vanished", between)]), false);
  assert.equal(existsIn(1, [moment("appeared", { version: 1, scale: "world-year", kind: "undated" })]), true);
  assert.equal(existsIn(1, [moment("appeared", year(500), { narrative: "planned" })]), true); assert.equal(existsIn(1, [moment("appeared", year(500), { archived: true })]), true);
});

test("a list keeps playable Races among its Races, and a currency needs details", () => {
  assert.throws(() => worldListsSchema.parse({ ...emptyLists(), playableRaces: [4] }), /playable Race/);
  assert.throws(() => worldListsSchema.parse({ ...emptyLists(), currency: { system: "Derived Currency", currencies: [] } }), /at least one currency/);
  assert.deepEqual(worldListsSchema.parse({ ...emptyLists(), races: [3, 3], systems: ["Faith", "Tier 1"] }), { ...emptyLists(), races: [3], systems: ["Tier 1", "Faith"] });
});

test("a World without a list leaves everything open", async () => {
  assert.deepEqual(await read(), { records: [], lists: null, revision: 0, hidden: 0 });
  const fill = await as("maker", () => library.worldFill("maker", worldId, timelineId, null));
  assert.equal(fill.lists, null);
});

test("only the World's own creator changes its list, from their own library", async () => {
  await refused(change({ action: "save", revision: 0, lists: lists() }, "other"), /./);
  await refused(read("other"), /./);
  const secret = await record("race", "Not Yours", "other");
  await refused(change({ action: "save", revision: 0, lists: lists({ races: [ids.human, secret] }) }), /Races is no longer in your library/);
  assert.deepEqual(await change({ action: "save", revision: 0, lists: lists() }), { revision: 1 });
  await refused(change({ action: "save", revision: 0, lists: lists() }), /changed somewhere else/);
  const view = await read();
  assert.deepEqual(view.lists, lists()); assert.equal(view.records.length, 8); assert.equal(view.records.find(row => row.name === "Human")?.playable, true);
});

test("a date is a real History entry, and stays when the list changes", async () => {
  const drake = { action: "date", kind: "creature", recordId: String(ids.drake), timelineId };
  const draft = { title: "The first Reef Drake", account: "It came with the black tide.", time: year(500), accuracy: "established", narrative: "recorded" };
  await refused(change({ ...drake, recordId: "999999", what: "appeared", draft }), /Add this to the World/);
  await refused(change({ ...drake, what: "appeared" }), /Choose a History entry/);
  await change({ ...drake, what: "appeared", draft });
  const bundle = await as("maker", () => worlds.getWorld("maker", worldId)), entry = bundle.entries.find(row => row.title === "The first Reef Drake")!;
  assert.equal(entry.eventType, "First appeared"); assert.deepEqual(entry.time, year(500));
  // The same entry can tell about more than one thing.
  await change({ action: "date", kind: "race", recordId: String(ids.tidefolk), timelineId, what: "discovered", entryId: entry.id });
  await change({ action: "save", revision: 1, lists: lists({ races: [ids.human, ids.tidefolk, ids.ownRace], systems: ["Tier 1", "Faith", "Psyonics"], items: [] }) });
  await change({ action: "save", revision: 2, lists: lists() });
  const view = await read(), kept = view.records.filter(row => row.moments.length);
  assert.deepEqual(kept.map(row => [row.name, row.moments[0].what]).sort(), [["Reef Drake", "appeared"], ["Tidefolk", "discovered"]]);
});

test("a starting year leaves out what isn't there yet, and another creator's private records never show", async () => {
  const at = (userId: string, value: number | null) => as(userId, () => library.worldFill(userId, worldId, timelineId, value));
  const early = await at("maker", 300), later = await at("maker", 500);
  assert.deepEqual(early.lists?.creatures, [ids.ownCreature]); assert.equal(early.notYet, 1); assert.ok(early.lists?.races.includes(ids.tidefolk)); assert.ok(early.listed.creatures);
  assert.deepEqual([...later.lists!.creatures].sort(), [ids.drake, ids.ownCreature].sort()); assert.equal(later.notYet, 0);
  await refused(at("other", null), /not authorized/);
  // Once its creator shares the World for use, the other creator gets what they can really use.
  await as("maker", async () => (await import("@/features/worlds/world-usage-service")).changeWorldUsageGrant("maker", worldId, { requestId: randomUUID(), username: "other", state: "active", releaseIds: [], protectedContent: false, revision: 0, note: "For the other table" }));
  const shared = await at("other", null);
  assert.deepEqual([...shared.lists!.races].sort(), [ids.human, ids.tidefolk].sort()); assert.deepEqual(shared.lists!.creatures, [ids.drake]);
});

test("checking a World changes nothing, and a Campaign gets its own copy with the dates", async () => {
  const count = async () => (await rows<{ n: number }>("select count(*)::int n from world_source_release"))[0].n;
  const checked = await as("maker", () => starts.checkWorldStart("maker", start()));
  assert.deepEqual(checked.problems, []); assert.ok(checked.records > 0); assert.equal(await count(), 0);
  await refused(as("other", () => starts.checkWorldStart("other", start())), /versions this World/);

  const campaignId = await campaign("maker", "The Long Tide"), chosen = start({ startingYear: 600 });
  const made = await as("maker", () => db.transaction(async tx => {
    await starts.prepareWorldStart(tx, "maker", chosen, campaignId);
    return continuity.initializeWorldContinuityInTransaction(tx, "maker", { requestId: chosen.requestId, previewId: chosen.requestId, campaignId, confirm: true }, "hash");
  }));
  assert.notEqual(made.worldId, worldId); assert.equal(await count(), 1);
  assert.equal((await rows<{ context_id: string }>("select context_id from world_campaign_home where campaign_id=$1", [campaignId]))[0].context_id, made.contextId);
  const copy = await as("maker", () => library.readWorldLibrary("maker", made.worldId, null)), dated = copy.records.find(row => row.name === "Reef Drake")!;
  assert.deepEqual(copy.lists, lists()); assert.equal(dated.moments[0].entry.title, "The first Reef Drake");
  const original = (await read()).records.find(row => row.name === "Reef Drake")!;
  assert.notEqual(dated.moments[0].entry.id, original.moments[0].entry.id);
  // The Campaign's World is its own: changing it leaves the original alone.
  await library.changeWorldLibrary("maker", made.worldId, { action: "undate", id: dated.moments[0].id });
  assert.equal((await read()).records.find(row => row.name === "Reef Drake")!.moments.length, 1);
  assert.ok((await as("maker", () => worlds.getWorld("maker", made.worldId))).entries.some(row => row.title === "The first Reef Drake"));
});

test("a failed Campaign leaves no World copy behind", async () => {
  const campaignId = await campaign("maker", "Never Made"), chosen = start(), before = await rows("select id from world");
  await refused(as("maker", () => db.transaction(async tx => { await starts.prepareWorldStart(tx, "maker", chosen, campaignId); throw new Error("stopped"); })), /stopped/);
  assert.equal((await rows("select id from world")).length, before.length); assert.equal((await rows("select id from world_continuity_preview where campaign_id=$1", [campaignId])).length, 0);
});

test("someone's own copy of an official World gets its places, without the secret notes", async () => {
  const { changeWorldCanon, createPersonalCanonWorld } = await import("@/features/worlds/world-canon-service");
  await rows("insert into user_role (user_id, role) values ('other','admin')");
  const official = await as("maker", () => worlds.createWorld("maker", { name: "The Official World" }));
  const place = async (name: string, context: string, parent: string | null, archived = false) => { const id = randomUUID(); await rows("insert into world_geography (id,world_id,parent_id,name,description,kind,context,archived_at) values ($1,$2,$3,$4,'Seen by everyone','location',$5,case when $6 then now() end)", [id, official, parent, name, context, archived]); return id; };
  const region = await place("The North", "region", null), town = await place("Harbor Town", "settlement", region), inn = await place("The Rusty Hook", "building site", town);
  await place("A Lost Village", "settlement", region, true);
  await rows("insert into world_settlement_profile (geography_id,world_id,category,population,god_notes) values ($1,$2,'Town',900,'The mayor is a spy')", [town, official]);
  await rows("insert into world_town_place (geography_id,world_id,town_id,place_kind,god_notes) values ($1,$2,$3,'building','A hidden cellar')", [inn, official, town]);

  await refused(as("maker", () => changeWorldCanon("maker", official, { requestId: randomUUID(), revision: 0, isCanon: true, confirm: true, note: "Ready" })), /Only an Administrator/);
  const { revision } = await as("other", () => changeWorldCanon("other", official, { requestId: randomUUID(), revision: 0, isCanon: true, confirm: true, note: "Ready" })) as { revision: number };
  const request = { requestId: randomUUID(), revision, name: "My Own Copy" };
  const copy = await as("other", () => createPersonalCanonWorld("other", official, request));
  assert.deepEqual(await as("other", () => createPersonalCanonWorld("other", official, request)), copy);

  const copied = await rows<{ id: string; name: string; parent: string | null; description: string }>("select g.id, g.name, p.name as parent, g.description from world_geography g left join world_geography p on p.id=g.parent_id where g.world_id=$1 order by g.name", [copy.id]);
  assert.deepEqual(copied.map(({ name, parent }) => [name, parent]), [["Harbor Town", "The North"], ["The North", null], ["The Rusty Hook", "Harbor Town"]]);
  assert.equal(copied.some(({ id }) => [region, town, inn].some(old => old === id)), false);
  assert.deepEqual(await rows("select category, population, god_notes from world_settlement_profile where world_id=$1", [copy.id]), [{ category: "Town", population: "900", god_notes: "" }]);
  assert.deepEqual(await rows("select t.place_kind, t.god_notes, g.name as town from world_town_place t join world_geography g on g.id=t.town_id where t.world_id=$1", [copy.id]), [{ place_kind: "building", god_notes: "", town: "Harbor Town" }]);
  assert.equal((await rows("select id from world_geography where world_id=$1", [official])).length, 4);
});

test("a Campaign's lists can start a World's list", async () => {
  const campaignId = await campaign("maker", "Copied From");
  await rows("insert into campaign_race (campaign_id, race_id, sort_order) values ($1,$2,0)", [campaignId, ids.tidefolk]); await rows("insert into campaign_allowed_race (campaign_id, race_id, sort_order) values ($1,$2,0)", [campaignId, ids.tidefolk]);
  await rows("insert into campaign_allowed_system (campaign_id, system, sort_order) values ($1,'Spellcraft',0)", [campaignId]);
  const copied = await library.campaignLists("maker", campaignId);
  assert.deepEqual(copied.races, [ids.tidefolk]); assert.deepEqual(copied.playableRaces, [ids.tidefolk]); assert.deepEqual(copied.systems, ["Spellcraft"]);
  worldListsSchema.parse(copied);
  await refused(library.campaignLists("other", campaignId), /your own Campaigns/);
});

test("with limits on, restoring a Campaign or copying a World needs room, and a Campaign's own World never does", async () => {
  const { saveSettings } = await import("@/platform/authority/settings"), { archiveLifecycleEntityForActor: archive, restoreLifecycleEntityForActor: restore } = await import("@/features/lifecycle/lifecycle-service");
  const { createPersonalCanonWorld } = await import("@/features/worlds/world-canon-service"), { usageOf } = await import("@/platform/membership/service");
  await person("host", "god"); const actor = { userId: "host", roles: ["god" as const] }, staff = { userId: "other", roles: ["god" as const, "admin" as const] };
  const old = { entityKind: "campaign" as const, entityId: await campaign("host", "The First Voyage") }; await archive(old, actor);
  for (const name of ["Second", "Third", "Fourth"]) await campaign("host", name);
  await worlds.createWorld("host", { name: "The Host's World" });
  await rows("insert into website_owner (singleton, user_id) values (true,'other')"); await db.transaction(tx => saveSettings(tx, "other", { "hosting.enforceLimits": true }));
  await refused(restore(old, actor), /no room for another Campaign/); await restore(old, staff); assert.equal((await usageOf("host")).campaigns, 4);
  const [official] = await rows<{ id: string }>("select id from world where name='The Official World'");
  await refused(as("host", () => createPersonalCanonWorld("host", official.id, { requestId: randomUUID(), revision: 1, name: "One Too Many" })), /no room for another World/);
  // The World copied for a Campaign is the Campaign's, not one of its owner's places.
  const copies = (await rows("select 1 from world w join world_campaign_continuity c on c.world_id=w.id where w.owner_id='maker'")).length, all = (await rows("select 1 from world where owner_id='maker'")).length;
  assert.ok(copies > 0); assert.equal((await usageOf("maker")).worlds, all - copies);
  await db.transaction(tx => saveSettings(tx, "other", { "hosting.enforceLimits": false }));
});

// A G.O.D.'s private adventures, against a disposable database: written once, prepared in any of their Campaigns.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { newCard, newDraft, newKey, newScene, type Draft } from "@/features/tabletop-adventure/model";
import type { Action, Answer } from "@/features/tabletop-adventure/service";
import { horse, openTable, slime } from "../fixtures/table.mjs";

const { character, campaign, insert, open, pool, rows } = await openTable("adventures");
const { adventureCommand } = await import("@/features/tabletop-adventure/service");
const { fingerprint } = await import("@/features/tabletop-adventure/sources");
const { previewLifecycleEntityForActor } = await import("@/features/lifecycle/lifecycle-service");
type Of<Kind extends Answer["kind"]> = Extract<Answer, { kind: Kind }>;
const ask = async <Kind extends Answer["kind"]>(kind: Kind, action: Action, at = campaign, user = "god") => {
  const answer = await adventureCommand(user, { campaign: at, action });
  assert.equal(answer.kind, kind); return answer as Of<Kind>;
};
const refused = (action: unknown, message: RegExp, at = campaign, user = "god") => assert.rejects(adventureCommand(user, { campaign: at, action }), message);
const count = async (table: string, where = "true") => (await rows<{ n: number }>(`select count(*)::int n from ${table} where ${where}`))[0].n;
const at = ({ id, revision }: { id: string; revision: number }) => ({ id, revision });
const write = async (draft: Draft) => (await ask("open", { op: "save", draft })).saved;

const picture = Buffer.from("a private letter").toString("base64");
let backpack = 0, second = 0, guard = 0, stall = 0;
/** Two Scenes: a harbor with a guard, a stall and a reward, and a road with bandits. */
function example(title = "Found in the fog") {
  const draft = newDraft(title), harbor = newScene("Harbor"), road = newScene("Road"), bandits = { id: newKey(), title: "Bandits", type: "combat" as const, description: "They want the cargo.", notes: "Five of them" };
  Object.assign(draft, { description: "Can you help?", introduction: "Fog rolls in.", notes: "The merchant lies." });
  draft.cast.push({ id: newKey(), name: "Watch captain", role: "Tired" });
  draft.facts.push({ id: newKey(), name: "Rescued", value: false }, { id: newKey(), name: "Hours left", value: 6 }, { id: newKey(), name: "Password", value: "herring" });
  harbor.people.push(draft.cast[0].id); harbor.routes.push(road.id); road.routes.push(harbor.id); road.encounters.push(bandits);
  harbor.cards.push({ ...newCard("shop", "Fish stall"), body: "Sells rope" }, { ...newCard("check", "Spot the smuggler"), body: "WIS, −10%" }, { ...newCard("reward", "Thanks"), item: backpack, quantity: 2, credits: 25 }, { ...newCard("handout", "Letter"), body: "Come at once." });
  road.cards.push({ ...newCard("reinforcement", "Second wave"), creature: slime, quantity: 3, encounter: bandits.id });
  draft.scenes = [harbor, road]; draft.start = harbor.id;
  return draft;
}
const confirm = async (saved: { id: string; revision: number }, more: Partial<Extract<Action, { op: "apply" }>> = {}, where = campaign) => {
  const { review } = await ask("review", { op: "review", ...at(saved) }, where);
  return { op: "apply" as const, ...at(saved), request: randomUUID(), stamp: review.stamp, again: false, confirm: true as const, ...more };
};

before(async () => {
  backpack = (await rows<{ id: number }>("select id from items where name='Backpack' order by id limit 1"))[0].id;
  await rows("update items set is_system_canon=true, canon_marked_by_user_id='god', canon_marked_at=now() where id=$1", [backpack]);
  await insert("campaign_inventory_item", { campaign_id: campaign, item_id: backpack });
  second = await insert("campaign", { name: "Highlands", created_by_user_id: "god", attribute_points: 150, skill_points: 50, max_starting_skill: 25,
    points_to_unlock_next_tier: 25, max_points_in_skill: 100, starting_credit_amount: 100, currency_system: "Credits", fate_point_method: "Assigned", assigned_fate_points: 1 });
  // This Campaign chose its Creatures, and none of them.
  await insert("campaign_creature_selection", { campaign_id: second });
  guard = await character("Sergeant Holt", "god", {}, true);
  stall = await insert("shop", { campaign_id: campaign, name: "Dockside Nets", category: "General", description: "Nets and rope" });
});
after(() => pool.end());

test("a draft saves with only a title, keeps every version, and an old tab can’t overwrite a newer one", async () => {
  const first = await write(newDraft("  Sea  ")); assert.equal(first.document.title, "Sea");
  const newer = (await ask("open", { op: "save", existing: at(first), draft: { ...first.document, notes: "A storm" } })).saved;
  assert.deepEqual([newer.id, newer.revision], [first.id, 2]);
  await refused({ op: "save", existing: at(first), draft: { ...first.document, notes: "Calm" } }, /changed in another tab/);
  const separate = (await ask("open", { op: "save", existing: at(first), separate: true, draft: { ...first.document, title: "Sea (copy)", notes: "Calm" } })).saved;
  assert.notEqual(separate.id, first.id); assert.equal((await ask("open", { op: "open", ...at(newer) })).saved.document.notes, "A storm");
  assert.deepEqual(await rows("select revision, document->>'notes' notes from tabletop_adventure_revision where adventure=$1 order by 1", [first.id]), [{ revision: 1, notes: "" }, { revision: 2, notes: "A storm" }]);
  await assert.rejects(rows("update tabletop_adventure_revision set document='{}' where adventure=$1", [first.id]), /never changes/);
});
test("only its author opens an adventure, and only from a Campaign of their own", async () => {
  const saved = await write(example("Private")), mine = { op: "open", ...at(saved) };
  await refused(mine, /./, campaign, "ann");
  await insert("user_role", { user_id: "bob", role: "god" });
  const other = await insert("campaign", { name: "Bob's", created_by_user_id: "bob", attribute_points: 150, skill_points: 50, max_starting_skill: 25,
    points_to_unlock_next_tier: 25, max_points_in_skill: 100, starting_credit_amount: 100, currency_system: "Credits", fate_point_method: "Assigned", assigned_fate_points: 1 });
  for (const action of [mine, { ...mine, op: "review" }, { ...mine, op: "preview" }, { ...mine, op: "duplicate", title: "Mine now" }, { ...mine, op: "archive", archived: true }, { op: "save", existing: at(saved), draft: saved.document }])
    await refused(action, /isn't in your library/, other, "bob");
  assert.deepEqual((await ask("library", { op: "library" }, other, "bob")).adventures, []);
  assert.deepEqual((await ask("preview", { op: "preview", ...at(saved) })).preview, { description: "Can you help?", players: "" });
});
test("Prep is copied as it was written, and nothing from play comes along", async () => {
  await open(await character("Ada", "ann"));
  const session = (await rows<{ id: number }>("select id from campaign_session order by id desc limit 1"))[0].id, scene = (await rows<{ id: number }>("select id from campaign_session_scene where session_id=$1", [session]))[0].id;
  await rows("update campaign_session_scene set god_notes='Ada nearly drowned here' where id=$1", [scene]);
  const planned = await insert("campaign_session_scene", { campaign_id: campaign, session_id: session, title: "The mill", description: "It creaks.", god_notes: "Trapdoor", sequence_number: 2, status: "planned" });
  const fight = await insert("campaign_session_encounter", { campaign_id: campaign, session_id: session, scene_id: planned, title: "Rats", encounter_type: "combat", description: "", god_notes: "Many", sequence_number: 1, status: "planned" });
  const material = (kind: string, title: string, more: Record<string, unknown> = {}, details: Record<string, unknown> = {}) => insert("tabletop_preparation", { campaign_id: campaign, session_id: session, scene_id: planned, kind, title, body: title + " text", instructions: "", actor: "god", details: JSON.stringify({ quantity: 1, ...details }), ...more });
  await material("handout", "Letter", { artwork: picture }); await material("reinforcement", "More rats", {}, { creature: horse, quantity: 4, encounter: fight });
  await material("note", "Ada’s secret", {}, { characters: [1] }); await material("group", "The heroes", {}, { characters: [1] });
  const prep = await ask("prep", { op: "prep", session }), titles = prep.entries.map(entry => entry.title), text = JSON.stringify(prep.entries);
  for (const title of ["Sergeant Holt", "Dockside Nets", "The yard", "The mill", "Rats", "Letter", "More rats"]) assert.ok(titles.includes(title), title);
  assert.doesNotMatch(text, /drowned|secret|heroes/); assert.ok(!text.includes(picture));
  const key = (title: string) => prep.entries.find(entry => entry.title === title)!.key, all = ["The mill", "Rats", "Letter", "More rats", "Sergeant Holt", "Dockside Nets"].map(key);
  await refused({ op: "import", session, stamp: prep.stamp, title: "Mill", chosen: [key("The mill"), key("More rats")] }, /Encounter of More rats/);
  await refused({ op: "import", session, stamp: prep.stamp, title: "Mill", chosen: [key("Letter")] }, /Scene of Letter/);
  await refused({ op: "import", session, stamp: "0".repeat(64), title: "Mill", chosen: all }, /Prep changed/);
  const { saved } = await ask("open", { op: "import", session, stamp: prep.stamp, title: "Mill", chosen: all }), [mill] = saved.document.scenes;
  assert.deepEqual([saved.document.start, mill.title, mill.notes, mill.encounters[0].title, saved.document.cast[0]], [mill.id, "The mill", "Trapdoor", "Rats", { ...saved.document.cast[0], name: "Sergeant Holt", role: "" }]);
  assert.deepEqual(mill.cards.map(card => [card.kind, card.title, card.creature, card.quantity]).sort(), [["handout", "Letter", undefined, 1], ["reinforcement", "More rats", horse, 4], ["shop", "Dockside Nets", undefined, 1]]);
  assert.equal(mill.cards.find(card => card.kind === "reinforcement")!.encounter, mill.encounters[0].id);

  const hash = fingerprint(picture), stored = () => rows("select artwork from tabletop_adventure_picture where adventure=$1 and hash=$2", [saved.id, hash]);
  assert.equal(mill.cards.find(card => card.kind === "handout")!.image, hash); assert.deepEqual(await stored(), [{ artwork: picture }]);
  const again = (await ask("open", { op: "save", existing: at(saved), draft: { ...saved.document, notes: "Later" } })).saved;
  assert.equal((await stored()).length, 1);
  const copy = (await ask("open", { op: "duplicate", ...at(again), title: "Mill 2" })).saved;
  assert.equal(await count("tabletop_adventure_picture", `adventure='${copy.id}'`), 1);
  // A picture has to come from the author's own Prep. Its name alone isn't enough.
  await refused({ op: "save", draft: { ...copy.document, title: "Borrowed" } }, /picture is missing/);
  assert.equal(await count("tabletop_adventure", "title='Borrowed'"), 0);

  const { session: made } = await ask("applied", await confirm(copy));
  assert.deepEqual(await rows("select title, artwork from tabletop_preparation where session_id=$1 and kind='handout'", [made]), [{ title: "Letter", artwork: picture }]);
});
test("a review lists everything, and one confirmation prepares one planned Session", async () => {
  const saved = await write(example()), before = await count("campaign_session"), roster = await count("campaign_session_roster");
  const { review } = await ask("review", { op: "review", ...at(saved) });
  assert.deepEqual([review.name, review.blockers, review.scenes.map(scene => scene.opening)], ["Harbor", [], [true, false]]);
  assert.deepEqual(review.uses, [`Thanks: 2 × Backpack`, `Second wave: 3 × ${(await rows<{ name: string }>("select canonical_name name from creatures where id=$1", [slime]))[0].name}`]);
  assert.equal(await count("campaign_session"), before);
  const [captain, shop] = [review.roles[0].id, review.shops[0].id];
  await refused(await confirm(saved, { links: { [captain]: guard + 99 } }), /shop or an NPC of this Campaign/);
  await refused({ ...await confirm(saved), stamp: "0".repeat(64) }, /Something in this Campaign changed/);
  const order = await confirm(saved, { links: { [captain]: guard, [shop]: stall } });
  // The same click twice, at the same moment.
  const [{ session }, twice] = await Promise.all([ask("applied", order), ask("applied", order)]);
  assert.equal(twice.session, session); assert.equal(await count("campaign_session"), before + 1); assert.equal(await count("campaign_session_roster"), roster);
  await refused({ ...order, links: {} }, /already confirmed with other choices/);
  assert.deepEqual(await rows("select title, status, god_notes from campaign_session where id=$1", [session]), [{ title: "Found in the fog", status: "planned", god_notes: "Fog rolls in.\n\nThe merchant lies." }]);
  const scenes = await rows<{ id: number; title: string; status: string }>("select id, title, status from campaign_session_scene where session_id=$1 order by sequence_number", [session]);
  assert.deepEqual(scenes.map(({ title, status }) => [title, status]), [["Harbor", "planned"], ["Road", "planned"]]);
  assert.deepEqual(await rows("select title, status, god_notes from campaign_session_encounter where session_id=$1", [session]), [{ title: "Bandits", status: "planned", god_notes: "Five of them" }]);
  assert.deepEqual(await rows("select kind, title, jsonb_array_length(audience) shared from tabletop_preparation where session_id=$1 order by kind, title", [session]), [
    { kind: "handout", title: "Letter", shared: 0 }, { kind: "note", title: "Fish stall", shared: 0 }, { kind: "note", title: "Spot the smuggler", shared: 0 },
    { kind: "opening", title: "Opening Scene", shared: 0 }, { kind: "reinforcement", title: "Second wave", shared: 0 }, { kind: "reward", title: "Thanks", shared: 0 }]);
  assert.deepEqual(await rows("select shop_id from campaign_session_prepared_shop where session_id=$1", [session]), [{ shop_id: stall }]);

  const { guide } = await ask("guide", { op: "guide", session });
  assert.deepEqual(guide.matches, { [captain]: "Sergeant Holt", [shop]: "Dockside Nets" }); assert.deepEqual(guide.scenes, Object.fromEntries(saved.document.scenes.map(({ id }, i) => [id, scenes[i].id])));
  await refused({ ...await confirm(saved) }, /Something in this Campaign changed/);
  const other = await ask("applied", await confirm(saved, { again: true }));
  assert.deepEqual(await rows("select playthrough from tabletop_adventure_instance where adventure=$1 order by 1", [saved.id]), [{ playthrough: 1 }, { playthrough: 2 }]);

  // Facts belong to one Session.
  const facts = guide.facts.map((fact, i) => ({ ...fact, value: [true, 2, "mackerel"][i] }));
  assert.equal((await ask("facts", { op: "facts", session, version: guide.version, facts })).version, 2);
  await refused({ op: "facts", session, version: 1, facts }, /changed in another tab/);
  await refused({ op: "facts", session, version: 2, facts: facts.slice(1) }, /Only the values/); await refused({ op: "facts", session, version: 2, facts: facts.map(fact => ({ ...fact, value: "text" })) }, /Only the values/);
  assert.deepEqual((await ask("guide", { op: "guide", session: other.session })).guide.facts, guide.facts);
  assert.deepEqual((await ask("open", { op: "open", ...at(saved) })).saved.document.facts, guide.facts);
});
test("a Campaign that doesn’t allow something says so, and nothing is added", async () => {
  const saved = await write(example("Elsewhere")), { review } = await ask("review", { op: "review", ...at(saved) }, second), before = await count("campaign_session");
  assert.deepEqual(review.blockers, ["Thanks needs an Item this Campaign allows.", "Second wave needs a Creature this Campaign allows."]);
  await refused({ op: "apply", ...at(saved), request: randomUUID(), stamp: review.stamp, again: false, confirm: true }, /Something in this Campaign changed/, second);
  const scene = { ...newScene("Cave"), map: { map: randomUUID(), world: randomUUID(), revision: 1, label: "Deep cave" } }, cave = await write({ ...newDraft("Cave"), scenes: [scene], start: scene.id });
  assert.deepEqual((await ask("review", { op: "review", ...at(cave) }, second)).review.blockers, ["Cave needs the map Deep cave, version 1. Publish it to this Campaign or choose another."]);
  assert.equal(await count("campaign_session"), before);
  const plain = newScene("Meadow"), meadow = await write({ ...newDraft("Meadow"), scenes: [plain], start: plain.id });
  const { session } = await ask("applied", await confirm(meadow, {}, second), second);
  assert.deepEqual(await rows("select campaign_id from campaign_session where id=$1", [session]), [{ campaign_id: second }]);
});
test("an adventure is archived first, and only deleted when no Session came from it", async () => {
  const [used] = (await ask("library", { op: "library" })).adventures.filter(entry => entry.title === "Found in the fog"), unused = await write(newDraft("Scribbles"));
  await refused({ op: "delete", ...at(unused), confirm: true }, /changed in another tab/);
  for (const saved of [used, unused]) await ask("done", { op: "archive", ...at(saved), archived: true });
  await refused({ op: "open", ...at(unused) }, /changed in another tab/);
  await refused({ op: "delete", ...at(used), confirm: true }, /stays in the archive/);
  await ask("done", { op: "delete", ...at(unused), confirm: true });
  assert.equal(await count("tabletop_adventure_revision", `adventure='${unused.id}'`), 0);
  await ask("done", { op: "archive", ...at(used), archived: false });
  const [back] = (await ask("library", { op: "library" })).adventures.filter(entry => entry.id === used.id);
  assert.deepEqual([back.archived, back.revision, back.used], [false, used.revision, true]);
});
test("deleting a Campaign names its prepared adventures, and the adventure itself stays", async () => {
  const { dependencies } = await previewLifecycleEntityForActor({ entityKind: "campaign", entityId: second }, { userId: "god", roles: ["god"] });
  assert.equal(dependencies.find(entry => /adventure/.test(entry.label))?.count, 1);
});

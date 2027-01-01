import assert from "node:assert/strict";
import test from "node:test";
import { documentSchema, duplicate, newCard, newDraft, newKey, newScene, playerPreview, review } from "./model";

/** Two Scenes that lead to each other, with someone who appears in both. */
function example() {
  const draft = newDraft("Found in the fog"), harbor = newScene("Harbor"), road = newScene("Road"), merchant = { id: newKey(), name: "Merchant", role: "Secretly a spy" };
  draft.cast.push(merchant); draft.facts.push({ id: newKey(), name: "Rescued", value: false });
  harbor.people.push(merchant.id); road.people.push(merchant.id); harbor.routes.push(road.id); road.routes.push(harbor.id);
  road.encounters.push({ id: newKey(), title: "Bandits", type: "combat", description: "", notes: "Five of them" });
  road.cards.push({ ...newCard("group", "Scouts"), creature: 4, encounter: road.encounters[0].id });
  draft.scenes = [harbor, road]; draft.start = road.id;
  return draft;
}
const refused = (value: unknown, message?: RegExp) => { const { success, error } = documentSchema.safeParse(value); assert.equal(success, false); if (message) assert.match(error!.issues.map(issue => issue.message).join("\n"), message); };

test("a title is enough to save, and a starting Scene is only needed to use it", () => {
  const draft = documentSchema.parse(newDraft("Sea"));
  assert.deepEqual(review(draft).blockers, ["Choose a starting Scene."]);
  draft.scenes = [newScene("Opening")]; draft.start = draft.scenes[0].id;
  assert.deepEqual(review(draft).blockers, []);
});
test("a copy keeps every link, and shares no identity with the original", () => {
  const draft = example(), copy = documentSchema.parse(duplicate(draft, "Another")), [harbor, road] = copy.scenes, text = JSON.stringify(draft);
  assert.equal(copy.title, "Another"); assert.equal(copy.start, road.id);
  assert.deepEqual([harbor.routes, road.routes, harbor.people, road.people], [[road.id], [harbor.id], [copy.cast[0].id], [copy.cast[0].id]]);
  assert.equal(road.cards[0].encounter, road.encounters[0].id); assert.equal(road.cards[0].creature, 4);
  for (const entry of [...copy.cast, ...copy.facts, ...copy.scenes, ...road.cards, ...road.encounters]) assert.ok(!text.includes(entry.id));
});
test("nothing from play fits in an adventure", () => {
  for (const field of ["owner", "roll", "inventory", "playerId", "health", "stock", "receipts", "dialogue"]) {
    const draft = example();
    refused({ ...draft, [field]: 1 }); refused({ ...draft, scenes: [{ ...draft.scenes[0], [field]: 1 }, draft.scenes[1]] });
    Object.assign(draft.scenes[1].cards[0], { [field]: 1 }); refused(draft);
  }
});
test("links stay inside the adventure, and an identity is used once", () => {
  let draft = example(); draft.scenes[0].routes = [newKey()]; refused(draft, /routes and cast of Harbor/);
  draft = example(); draft.scenes[0].people.push(draft.scenes[0].people[0]); refused(draft, /routes and cast of Harbor/);
  draft = example(); draft.start = newKey(); refused(draft, /starting Scene/);
  draft = example(); draft.scenes[0].cards.push({ ...newCard("note", "Ambush"), encounter: draft.scenes[1].encounters[0].id }); refused(draft, /same Scene for Ambush/);
  draft = example(); draft.scenes[0].cards.push({ ...newCard("note", "Sword"), item: 3 }); refused(draft, /Sword holds something/);
  draft = example(); draft.facts[0].id = draft.cast[0].id; refused(draft, /same identity/);
});
test("facts have a name of their own and a usable value", () => {
  const draft = example();
  refused({ ...draft, facts: [...draft.facts, { id: newKey(), name: " RESCUED ", value: 1 }] }, /different name/);
  refused({ ...draft, facts: [{ id: newKey(), name: "Count", value: Infinity }] });
});
test("a player reads the introduction and the recommendations, nothing else", () => {
  assert.deepEqual(playerPreview({ ...example(), description: "Can you help?", players: "Two players" }), { description: "Can you help?", players: "Two players" });
});
test("anything incomplete can be saved but not used", () => {
  const draft = example();
  draft.scenes[0].cards.push(newCard("handout", "Letter"), newCard("reinforcement", "Allies"), newCard("reward", "Prize"));
  assert.deepEqual(review(documentSchema.parse(draft)).blockers, ["Letter needs a message or a picture.", "Allies needs a Creature.", "Allies needs an Encounter.", "Prize needs a reward."]);
});

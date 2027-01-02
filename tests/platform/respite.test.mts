// Resting, handing out loot and money, and giving something to whoever stands beside someone. See docs/rules/live-fight-gaps-2027-01-01.md.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
import { openTable } from "../fixtures/table.mjs";

const table = await openTable("respite"), { campaign, character, db, insert, map, open, order, pool, rows, start } = table;
const { executeCommand } = await import("@/features/tabletop-session/service"), { respite } = await import("@/features/tabletop-session/respite"), { mapRequest } = await import("@/features/tabletop-map/read");
const { applyAreaDamage } = await import("@/features/active-state/health-rules"), { burnHitPointsInTransaction, changeHealthInTransaction } = await import("@/features/active-state/active-health-service");
const { spendActiveManaInTransaction } = await import("@/features/active-state/active-mana-service");
type Target = import("@/features/tabletop-interaction/model").Target;
after(() => pool.end());
for (const user of ["ann", "bob"]) await rows(`insert into "session" (id, user_id, token, expires_at, updated_at) values ($1,$1,$1,now()+interval '1 day',now())`, [user]);

const act = (action: Record<string, unknown>, player?: { id: number; user: string }) => executeCommand(player?.user ?? "god", { ...table.at(), player: player?.id, request: randomUUID(), action });
const rest = (characters: number[], more: Record<string, unknown>) => act({ kind: "rest", characters, ...more });
const handOut = (characters: number[], more: Record<string, unknown>) => act({ kind: "handOut", characters, reason: "Loot", ...more });
const look = () => db.transaction(tx => respite(tx, { ...table.at(), user: "god" }), { isolationLevel: "repeatable read", accessMode: "read only" });
/** What a player finds around their Character. */
const around = async (user: string, id: number) => {
  const view = await mapRequest(user, user, new URLSearchParams(Object.entries({ ...table.at(), player: id }).map(([k, v]) => [k, String(v)])));
  assert.ok(view.kind === "map" || view.kind === "mapless");
  return { giving: view.activity.giving, bag: view.activity.bag!, step: view.kind === "map" ? view.step! : 0, pin: view.kind === "map" ? view.selection.pin : 0 };
};
const targets = async () => (await rows<{ targets: Target[] }>("select details->'targets' targets from tabletop_map_state where session_id=$1 and subject=$2", [table.session, "scene:" + table.scene + ":interactions"]))[0]?.targets ?? [];
async function place(type: string, name: string, at?: { x: number; y: number }, more: Record<string, unknown> = {}) {
  await act({ kind: "interact", operation: { op: "configure", type, name, description: "", contents: "", notes: "", visibility: "public", readers: [], control: "default", width: 1, height: 1, automatic: false, locked: false, open: false,
    deposit: false, take: false, ...at && { where: { ...table.field!, ...at } }, ...more } });
  return (await targets()).at(-1)!;
}
const item = async (name: string) => {
  const [{ id }] = await rows<{ id: number }>("select id from items where name=$1 and created_by_user_id is null", [name]);
  await rows("update items set is_system_canon=true, canon_marked_by_user_id='god', canon_marked_at=now() where id=$1", [id]);
  await rows("insert into campaign_inventory_item (campaign_id, item_id, sort_order) values ($1,$2,$2) on conflict do nothing", [campaign, id]);
  return id;
};
const has = async (id: number, what: number) => (await rows<{ n: number }>(`select (coalesce((select quantity from campaign_character_item where character_id=$1 and item_id=$2),0)
  + (select count(*) from campaign_character_item_instance where character_id=$1 and item_id=$2 and retired_at is null))::int n`, [id, what]))[0].n;
const purse = async (id: number) => (await rows<{ n: number }>("select credits_remaining::float n from campaign_character_profile where character_id=$1", [id]))[0].n;
const pay = (id: number, credits: number) => rows("update campaign_character_profile set credits_remaining=$2 where character_id=$1", [id, credits]);
const story = async (id: number) => (await rows<{ line: string }>("select caption||' · '||body line from tabletop_moment where session_id=$1 and character_id=$2 order by id", [table.session, id])).map(r => r.line);
const hurt = (id: number, ...parts: [string, number][]) => db.transaction(tx => changeHealthInTransaction(tx, id, "race", (state, anatomy) =>
  parts.reduce((s, [name, amount]) => applyAreaDamage(s, anatomy, anatomy.pools.find(p => p.name === name)!.key, amount), state)));
const wounds = async (id: number) => Object.fromEntries((await table.health(id)).view.tracks.filter(t => t.damage).map(t => [t.name, t.damage]));

test("A rest gives back what the G.O.D. enters, and never more than was missing", async () => {
  const ann = await table.caster("Ann"), bob = await character("Bob", "bob"); await open(ann, bob);
  const names = (await table.health(ann)).anatomy.pools.map(p => p.name), [one, two] = names;
  await hurt(ann, [one, 7], [two, 2]); await insert("campaign_character_injury", { character_id: ann, pool_key: (await table.health(ann)).anatomy.pools[0].key, pool_name_snapshot: one, name: "Broken", notes: "" });
  await db.transaction(async tx => { await burnHitPointsInTransaction(tx, ann, 4); await spendActiveManaInTransaction(tx, { characterId: ann, system: "Spellcraft", amount: 12 }); });
  await insert("campaign_character_skill_allocation", { character_id: ann, skill_id: await table.skill("Meditation"), points: 5 });
  const [before, other] = (await look()).people; assert.deepEqual([before.skills, other.skills], [["Meditation"], []], "what helps the G.O.D. decide how much Mana comes back");
  assert.deepEqual([before.health.parts, before.given, before.mana.map(m => m.of - m.now)], [[one + " 7", two + " 2"], 4, [12]]);

  const { message } = await rest([ann, bob], { health: 5, mana: 10, given: 3, note: "A night at the inn" });
  assert.equal(message, "Ann · 3 of the hit points given for Mana, 7 Health, 10 Mana (Spellcraft) back. Bob · Nothing was missing.");
  assert.deepEqual(await wounds(ann), { [one]: 2 }, "5 for each injured part"); assert.equal((await table.health(ann)).state.totalDamage, 2);
  const [now] = (await look()).people; assert.deepEqual([now.given, now.mana.map(m => m.of - m.now)], [1, [2]]);
  assert.deepEqual(await story(ann), ["Rest · 3 of the hit points given for Mana, 7 Health, 10 Mana (Spellcraft) back · A night at the inn"]);

  await rest([ann], { health: "all", mana: "all", given: 50 });
  const [whole] = (await look()).people; assert.deepEqual([whole.health.lost, whole.given, whole.mana.map(m => m.of - m.now)], [0, 0, [0]]);
  assert.deepEqual((await rows<{ resolved: boolean }>("select resolved from campaign_character_injury where character_id=$1", [ann])), [{ resolved: true }]);

  await assert.rejects(rest([ann], {}), /what comes back/); await assert.rejects(rest([], { health: 1 }), /who rests/);
  await assert.rejects(rest([await character("Else", "ann")], { health: 1 }), /no longer in this Scene/);
  await assert.rejects(act({ kind: "rest", characters: [ann], health: "all" }, { id: ann, user: "ann" }), /./, "only the G.O.D. says what a rest gives back");
});

test("Nobody rests or is handed something in the middle of a fight", async () => {
  const ann = await character("Ann", "ann"), guard = await character("Guard", "god", {}, true); await open(ann, guard);
  await start({ character: ann, side: "ally" }, { character: guard, side: "enemy" });
  await assert.rejects(rest([ann], { health: "all" }), /fight here/); await assert.rejects(handOut([ann], { money: { credits: 5, split: true } }), /fight here/); assert.equal((await look()).fighting, true);
  await order({ op: "finish", reason: "Over" }); await order({ op: "reconcile", reason: "Over" });
  assert.equal((await look()).fighting, false); await handOut([ann], { money: { credits: 5, split: true } }); assert.equal(await purse(ann), 5);
});

test("Money is shared or given to each, and comes out of an NPC's purse when it is theirs", async () => {
  const ann = await character("Ann", "ann"), bob = await character("Bob", "bob"), cap = await character("Cap", "ann"), thief = await character("Thief", "god", {}, true); await open(ann, bob, cap, thief);
  await handOut([ann, bob, cap], { money: { credits: 100, split: true } }); assert.deepEqual([await purse(ann), await purse(bob), await purse(cap)], [34, 33, 33], "nothing is lost");
  await handOut([ann, bob], { money: { credits: 2, split: false } }); assert.deepEqual([await purse(ann), await purse(bob), await purse(cap)], [36, 35, 33]);
  await assert.rejects(handOut([ann, thief], { money: { credits: 2, split: false } }), /Untick the NPCs/);

  await pay(thief, 9); assert.deepEqual((await look()).bodies.map(b => [b.name, b.purse]), [["Thief", "9 Credits"]]);
  await handOut([ann, bob], { money: { credits: 9, split: true, from: thief } }); assert.deepEqual([await purse(ann), await purse(bob), await purse(thief)], [41, 39, 0]);
  assert.ok((await story(ann)).includes("Received · 5 Credits · from Thief · Loot"));
  await assert.rejects(handOut([ann], { money: { credits: 1, split: true, from: thief } }), /does not have enough money/); await assert.rejects(handOut([ann], { money: { credits: 1, split: true, from: bob } }), /A player decides/);
  await assert.rejects(act({ kind: "handOut", characters: [ann], reason: "Mine", money: { credits: 50, split: true } }, { id: ann, user: "ann" }), /./); assert.equal(await purse(ann), 41);
});

test("New Items, what lies here and what an NPC wears are handed out at once, or not at all", async () => {
  const torch = await item("Torch"), sword = await item("Gladius"), ann = await character("Ann", "ann"), bob = await character("Bob", "bob"), thief = await character("Thief", "god", {}, true);
  const worn = await insert("campaign_character_item_instance", { character_id: thief, item_id: sword, current_charges: 0, unit_cost_credits: 1, equipment_state: "wielded" });
  await insert("campaign_character_item", { character_id: bob, item_id: torch, quantity: 4, unit_cost_credits: 1 });
  await open(ann, bob, thief); await map({ [ann]: { x: 20, y: 20 }, [bob]: { x: 21, y: 20 } }); await place("chest", "Sea chest", { x: 21, y: 21 }, { deposit: true, take: true, open: true });
  await act({ kind: "interact", operation: { op: "mode", expected: 0, mode: "automatic", passive: false, campaign: false, policy: 0 } });
  const chest = (await targets())[0], { bag, step, pin } = await around("bob", bob);
  await act({ kind: "interact", operation: { op: "act", id: chest.id, version: chest.version, action: "Place", step, pin, cargo: { item: torch, instance: null, amount: 3, inventory: bag.version } } }, { id: bob, user: "bob" });

  const found = await look(), [lot] = found.here[0].lots, [thing] = found.bodies[0].things;
  assert.deepEqual([found.here[0].name, lot.label, lot.quantity, thing.label, thing.instance], ["Sea chest", "Torch", 3, "Gladius · in hand", worn]);
  const scene = { from: "scene", target: chest.id, lot: lot.id, amount: 2, to: ann }, body = { from: "person", npc: thief, item: sword, instance: worn, amount: 1, to: ann };
  await assert.rejects(handOut([ann, bob], { things: [scene, body], money: { credits: 1, split: true, from: thief } }), /enough money/);
  assert.deepEqual([await has(ann, torch), await has(ann, sword), (await targets())[0].lots[0].quantity], [0, 0, 3], "one that can't be handed out stops all of it");
  const { message } = await handOut([ann, bob], { things: [scene, body, { from: "library", item: torch, amount: 5 }, { from: "library", item: sword, amount: 1, to: bob }], money: { credits: 6, split: true }, reason: "The thief's den" });
  assert.equal(message, "Ann · Torch × 2 · Sea chest, Gladius × 1 · from Thief, Torch × 5, 3 Credits. Bob · Torch × 5, Gladius × 1, 3 Credits.");
  assert.deepEqual([await has(ann, torch), await has(ann, sword), await has(bob, sword), await has(thief, sword), (await targets())[0].lots[0].quantity], [7, 1, 1, 0, 1]);
  assert.deepEqual(await rows("select character_id, equipment_state from campaign_character_item_instance where id=$1", [worn]), [{ character_id: ann, equipment_state: "inactive" }]);
  assert.ok((await story(ann)).includes("Received · Torch × 2 · Sea chest, Gladius × 1 · from Thief, Torch × 5, 3 Credits · The thief's den"));
  await assert.rejects(handOut([ann], { things: [{ from: "person", npc: bob, item: torch, instance: null, amount: 1, to: ann }] }), /A player decides/); await assert.rejects(handOut([ann], {}), /what to hand out/);
  await assert.rejects(handOut([], { things: [{ from: "library", item: torch, amount: 1 }] }), /who gets it/); await assert.rejects(handOut([ann], { things: [{ ...scene, amount: 9 }] }), /no longer lies here/);
});

test("Someone gives a thing or money to whoever stands beside them, without asking", async () => {
  const torch = await item("Torch"), ann = await character("Ann", "ann"), bob = await character("Bob", "bob"), keeper = await character("Roan", "god", {}, true), hidden = await character("Spy", "god", {}, true);
  await insert("campaign_character_item", { character_id: ann, item_id: torch, quantity: 3, unit_cost_credits: 1 }); await pay(ann, 20);
  await open(ann, bob, keeper, hidden); await map({ [ann]: { x: 20, y: 20 }, [bob]: { x: 23, y: 20 } }); const me = { id: ann, user: "ann" };
  const person = (npc: number) => ({ person: { npc, role: "", relationships: "", choices: [] } });
  await place("person", "The keeper", { x: 19, y: 20 }, person(keeper)); await place("person", "A spy", { x: 20, y: 19 }, { ...person(hidden), visibility: "hidden" });
  const give = async (to: number, more: Record<string, unknown>) => { const { step, pin } = await around("ann", ann); return act({ kind: "interact", operation: { op: "give", step, pin, to, ...more } }, me); };
  const cargo = async (amount: number) => ({ cargo: { item: torch, instance: null, amount, inventory: (await around("ann", ann)).bag.version } });

  const near = await around("ann", ann); assert.deepEqual([near.giving!.to, near.giving!.purse.text], [[{ id: keeper, name: "The keeper" }], "20 Credits"], "only who they see and reach");
  await assert.rejects(give(bob, await cargo(1)), /Move next to them/); await assert.rejects(give(hidden, { credits: 1 }), /Move next to them/); await assert.rejects(give(ann, { credits: 1 }), /no longer here/);
  await table.atlas({ op: "place", ...table.field!, expected: 3, character: bob, at: { x: 21, y: 21 } });
  assert.deepEqual((await around("ann", ann)).giving!.to.map(o => o.name), ["Bob", "The keeper"]);

  assert.equal((await give(bob, await cargo(2))).message, "Bob has it now: Torch × 2."); assert.deepEqual([await has(ann, torch), await has(bob, torch)], [1, 2]);
  await give(bob, { credits: 12.5 }); await give(keeper, { credits: 7 }); await give(keeper, await cargo(1));
  assert.deepEqual([await purse(ann), await purse(bob), await purse(keeper), await has(keeper, torch)], [0.5, 12.5, 7, 1]);
  assert.deepEqual(await story(bob), ["Received · Torch × 2 · from Ann", "Received · 12.5 Credits · from Ann"]); assert.ok((await story(ann)).includes("Gave · 7 Credits · to The keeper"));
  await assert.rejects(give(bob, { credits: 1 }), /does not have enough money/); await assert.rejects(give(bob, { credits: 1, ...await cargo(1).catch(() => ({})) }), /./);
  await assert.rejects(give(bob, {}), /one thing or an amount/); await assert.rejects(act({ kind: "interact", operation: { op: "give", ...await around("ann", ann).then(({ step, pin }) => ({ step, pin })), to: bob, credits: 1 } }, { id: ann, user: "bob" }), /./);
  const kinds = (await rows<{ kind: string }>("select kind from shop_money_event where character_id=any($1) order by id", [[ann, bob, keeper]])).map(r => r.kind);
  assert.deepEqual(kinds, ["gift-character-debit", "gift-character-credit", "gift-character-debit", "gift-character-credit"]);
});

test("Without a map everyone in the Scene is beside them, and someone on hold is left alone", async () => {
  const ann = await character("Ann", "ann"), bob = await character("Bob", "bob"); await pay(ann, 5); await open(ann, bob);
  const { giving, step, pin } = await around("ann", ann); assert.deepEqual(giving!.to, [{ id: bob, name: "Bob" }]);
  const give = () => act({ kind: "interact", operation: { op: "give", step, pin, to: bob, credits: 2 } }, { id: ann, user: "ann" });
  await give(); assert.deepEqual([await purse(ann), await purse(bob)], [3, 2]);
  await act({ kind: "pause", target: "character", character: ann, paused: true, revision: 0 }); await assert.rejects(give(), /./);
  // The G.O.D. can still rule for them.
  await executeCommand("god", { ...table.at(), playRevision: 1, request: randomUUID(), action: { kind: "handOut", characters: [ann], reason: "Found it", money: { credits: 1, split: true } } }); assert.equal(await purse(ann), 4);
});

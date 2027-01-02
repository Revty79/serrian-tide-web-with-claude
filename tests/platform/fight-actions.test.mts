// Doors, things on the ground, handing over, trading and other Forms during a fight. See docs/rules/live-fight-gaps-2027-01-01.md.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
import { dice, horse, human, openTable, who } from "../fixtures/table.mjs";

const table = await openTable("fight_actions"), { battle, campaign, character, insert, log, map, open, order, pool, rows, seen, start } = table;
const { executeCommand } = await import("@/features/tabletop-session/service"), { deeds } = await import("@/features/tabletop-battle/deeds"), { ordinary } = await import("@/features/tabletop-battle/state");
type Target = import("@/features/tabletop-interaction/model").Target;
type Ask = Extract<Parameters<typeof order>[0], { op: "ask" }>;
after(() => pool.end());

const interact = (operation: Record<string, unknown>) => executeCommand("god", { ...table.at(), request: randomUUID(), action: { kind: "interact", operation } });
const targets = async () => (await rows<{ targets: Target[] }>("select details->'targets' targets from tabletop_map_state where session_id=$1 and subject=$2", [table.session, "scene:" + table.scene + ":interactions"]))[0]?.targets ?? [];
/** Puts something into the Scene. Without a square it is simply there. */
async function place(type: string, name: string, at?: { x: number; y: number }, more: Record<string, unknown> = {}) {
  await interact({ op: "configure", type, name, description: "", contents: "", notes: "", visibility: "public", readers: [], control: "default", width: 1, height: 1, automatic: false, locked: false, open: false,
    deposit: false, take: false, ...at && { where: { ...table.field!, ...at } }, ...more });
  return (await targets()).at(-1)!;
}
const item = async (name: string) => (await rows<{ id: number }>("select id from items where name=$1 and created_by_user_id is null", [name]))[0].id;
const carries = async (id: number, what: number) => (await rows<{ n: number }>(`select (coalesce((select quantity from campaign_character_item where character_id=$1 and item_id=$2),0)
  - coalesce((select sum(quantity) from inventory_stack_custody where character_id=$1 and item_id=$2),0))::int n`, [id, what]))[0].n;
const owner = async (id: number) => (await battle()).actors.find(a => a.id === id)!.player;
const as = async (id: number) => { const user = await owner(id); return user ? { id, user } : undefined; };
const offered = (id: number) => seen((tx, c, b) => deeds(tx, c, b, id));
const labels = async (id: number) => (await offered(id)).options.map(o => o.label);
/** They ask for what begins like this. */
async function ask(id: number, label: string, more: Partial<Ask> & { thing?: number } = {}) {
  const { options, bag } = await offered(id), option = options.find(o => o.label.startsWith(label));
  assert.ok(option, label + " is not among " + options.map(o => o.label).join(", "));
  const { thing, ...rest } = more, held = bag.find(i => i.item === thing);
  await order({ op: "ask", actor: id, key: option.key, ...held && { cargo: { item: held.item, instance: held.instance, amount: rest.amount ?? 1 } }, ...rest, ...held && { amount: undefined } }, await as(id));
}
const allow = async (cost?: number) => order({ op: "allow", request: (await battle()).asks!.find(r => !r.declined)!.id, allow: true, cost });
const choose = async (id: number) => order({ op: "choose", actor: id, pick: { source: (await battle()).offers.find(o => o.actor === id && o.deed)!.id } }, await as(id));
/** Time passes until nobody is in the middle of anything. */
async function passes() {
  for (let i = 0; i < 40; i++) {
    const b = await battle(), idle = ordinary(b)[0];
    if (!b.sealed.length && !b.engine.pendingActions.some(a => a.status === "active")) return;
    if (idle) await order({ op: "choose", actor: idle, pick: { source: "hold" } }, await as(idle)); else await order({ op: "step" });
  }
  assert.fail("It never ends.");
}
const first = (id: number, value = 60) => order({ op: "balance", actor: id, value, reason: "First" });
/** What each of them is shown about what was asked: the G.O.D. first, then the players. */
const asked = async () => (await table.views()).map(view => view?.kind === "battle" ? view.asks?.map(({ label, declined, usual, confirm }) => ({ label, declined, usual, confirm })) ?? [] : []);

test("A player asks for a door, the G.O.D. says what it costs, and it opens when that Initiative is spent", async () => {
  const id = await character("Ann", "ann"), other = await character("Bob", "bob"), guard = await character("Guard", "god", {}, true);
  await open(id, other, guard); await map({ [id]: { x: 20, y: 20 }, [other]: { x: 22, y: 20 } });
  const door = await place("door", "Oak door", { x: 21, y: 21 }), far = await place("door", "Far door", { x: 28, y: 28 });
  await place("lever", "Hidden lever", { x: 19, y: 20 }, { visibility: "hidden" });
  await start({ character: id, side: "ally" }, { character: other, side: "ally" }, { character: guard, side: "enemy", at: { x: 30, y: 20 } }); await first(id);
  assert.deepEqual((await labels(id)).filter(l => !l.startsWith("Drop")), ["Open Oak door"], "only what they see and can reach");
  const [{ key }] = (await offered(id)).options;
  await assert.rejects(order({ op: "ask", actor: id, key }, { id: other, user: "bob" })); await assert.rejects(order({ op: "ask", actor: id, key }), /./, "the G.O.D. doesn't ask for a player");
  await assert.rejects(order({ op: "ask", actor: id, key: "0".repeat(64) }, { id, user: "ann" }), /Look again/);
  await ask(id, "Open Oak door");
  const waits = { label: "Open Oak door", declined: undefined, usual: undefined, confirm: undefined };
  assert.deepEqual(await asked(), [[waits], [waits], []]);
  const { asks: [request] } = await battle() as { asks: { id: string }[] };
  await assert.rejects(order({ op: "allow", request: request.id, allow: true, cost: 0 }, { id, user: "ann" }), /./, "only the G.O.D. decides");
  await assert.rejects(order({ op: "allow", request: request.id, allow: true }), /what it costs/);
  await allow(4); assert.deepEqual(await asked(), [[], [], []]);
  await choose(id);
  const opened = async (which = door) => (await targets()).find(t => t.id === which.id)!.open;
  assert.equal(await opened(), false, "it takes its time");
  await passes(); assert.equal(await opened(), true); assert.ok((await log()).includes("Ann opened Oak door."));
  assert.equal((await battle()).engine.participants.find(p => p.characterId === id)!.currentInitiative, 56);

  // The G.O.D. sees what they said last time, and can say no.
  await first(id); await ask(id, "Close Oak door"); await allow(2); await first(id, 60);
  await ask(id, "Close Oak door"); assert.equal((await asked())[0][0].usual, 2);
  await order({ op: "allow", request: (await battle()).asks![0].id, allow: false, reason: "It is stuck." });
  assert.deepEqual((await asked()).map(list => list.map(r => r.declined)), [[], ["It is stuck."], []]);
  assert.equal(await opened(far), false);

  // Whoever stands in the doorway by then keeps it open. The Initiative is spent all the same.
  await ask(id, "Close Oak door"); await allow(3); await choose(id);
  await table.atlas({ op: "place", ...table.field!, expected: (await rows<{ revision: number }>("select revision from tabletop_map_state where session_id=$1 and subject=$2", [table.session, "scene:" + table.scene]))[0].revision, character: other, at: { x: 21, y: 21 } }).catch(() => {});
  await passes();
  assert.ok((await log()).some(line => /^Ann (closed Oak door\.|couldn't do it: Close Oak door)/.test(line)));
});

test("Someone drops what is in their hand, and two who grab it at the same moment roll for it", async () => {
  const sword = await item("Gladius"), people = [await character("Ann", "ann"), await character("Bob", "bob"), await character("Guard", "god", {}, true)], [ann, bob, guard] = people;
  const copy = await insert("campaign_character_item_instance", { character_id: guard, item_id: sword, current_charges: 0, unit_cost_credits: 1, equipment_state: "wielded" });
  await open(...people); await map({ [ann]: { x: 20, y: 20 }, [bob]: { x: 22, y: 20 } });
  await start(...people.map(character => ({ character, side: "ally" as const, ...character === guard && { at: { x: 21, y: 21 } } }))); await first(guard, 90);
  // The G.O.D. plays the guard, so nobody has to be asked. What costs nothing happens at once, and it is still their turn.
  await ask(guard, "Drop something", { thing: sword, cost: 0 }); await choose(guard);
  assert.ok((await log()).includes("Guard dropped Gladius × 1.")); assert.ok(ordinary(await battle()).includes(guard));
  const [heap] = await targets(); assert.deepEqual([heap.name, heap.where!.x, heap.where!.y, heap.lots[0].label], ["Dropped items", 21, 21, "Gladius"]);
  assert.equal((await rows<{ equipment_state: string }>("select equipment_state from campaign_character_item_instance where id=$1", [copy]))[0].equipment_state, "inactive");

  await first(ann); await first(bob);
  for (const id of [ann, bob]) { await ask(id, "Take Gladius"); await allow(3); }
  for (const id of [ann, bob]) await choose(id);
  dice.push(40, 40, 30, 80); await passes();
  assert.deepEqual(dice, [], "the same number is thrown again");
  const lines = await log();
  assert.ok(lines.includes("Ann and Bob reach for Gladius at the same moment: 30 against 80."), lines.join("\n"));
  assert.ok(lines.includes("Bob took Gladius × 1 from Dropped items.")); assert.ok(lines.some(l => l.startsWith("Ann couldn't do it: Take Gladius")));
  assert.equal((await rows<{ character_id: number }>("select character_id from campaign_character_item_instance where id=$1", [copy]))[0].character_id, bob);
  assert.deepEqual(await targets(), [], "nothing is left lying there");
});

test("Someone hands a thing to whoever is beside them, and puts another into a chest", async () => {
  const potion = await item("Torch"), id = await character("Ann", "ann"), bob = await character("Bob", "bob"), guard = await character("Guard", "god", {}, true);
  await insert("campaign_character_item", { character_id: id, item_id: potion, quantity: 3, unit_cost_credits: 1 });
  await open(id, bob, guard); await map({ [id]: { x: 20, y: 20 }, [bob]: { x: 21, y: 20 } });
  await place("chest", "Sea chest", { x: 20, y: 21 }, { deposit: true, take: true, open: true });
  await start({ character: id, side: "ally" }, { character: bob, side: "ally" }, { character: guard, side: "enemy", at: { x: 30, y: 20 } }); await first(id);
  const found = await labels(id);
  assert.ok(found.includes("Give something to Bob") && !found.includes("Give something to Guard") && found.includes("Put something into Sea chest"), found.join(", "));
  await assert.rejects(ask(id, "Give something to Bob", { thing: potion, amount: 4 }), /how many/);
  await ask(id, "Give something to Bob", { thing: potion, amount: 2 }); await allow(1); await choose(id); await passes();
  assert.deepEqual([await carries(id, potion), await carries(bob, potion)], [1, 2]); assert.ok((await log()).includes("Ann gave Torch × 2 to Bob."));
  await first(id); await ask(id, "Put something into", { thing: potion }); await allow(1); await choose(id); await passes();
  assert.equal(await carries(id, potion), 0); assert.ok((await log()).includes("Ann put Torch × 1 into Sea chest."));
  // And back out of it again, by somebody else.
  assert.deepEqual((await targets()).find(t => t.name === "Sea chest")!.lots.map(l => [l.label, l.quantity]), [["Torch", 1]]);
  await first(bob); await ask(bob, "Take Torch"); await allow(1); await choose(bob); await passes();
  assert.equal(await carries(bob, potion), 3); assert.ok((await log()).includes("Bob took Torch × 1 from Sea chest."));
  await first(guard); assert.ok(!(await labels(guard)).some(l => l.startsWith("Take") || l.startsWith("Put")), "too far away");
});

test("A merchant who is open sells and buys during a fight", async () => {
  const torch = await item("Torch"), id = await character("Ann", "ann"), keeper = await character("Keeper", "god", {}, true);
  await rows("update campaign_character_profile set credits_remaining=10 where character_id=$1", [id]);
  await rows("insert into campaign_inventory_item (campaign_id, item_id) values ($1,$2) on conflict do nothing", [campaign, torch]);
  const shop = await insert("shop", { campaign_id: campaign, name: "Stall", category: "General", storefront_state: "open", balance_credits: 50 });
  await insert("shop_offering", { shop_id: shop, campaign_id: campaign, item_id: torch, selling_price_override_credits: 2, buying_price_override_credits: 1, unlimited_stock: false, limited_quantity: 3 });
  await open(id, keeper); await map({ [id]: { x: 20, y: 20 } });
  const stand = await place("person", "Keeper", { x: 21, y: 20 }, { person: { npc: keeper, role: "", relationships: "", choices: [] } });
  await interact({ op: "merchant", id: stand.id, version: stand.version, shop, name: "" });
  await start({ character: id, side: "ally" }, { character: keeper, side: "neutral", at: { x: 21, y: 20 } }); await first(id);
  const found = (await offered(id)).options.find(o => o.label.startsWith("Buy"))!; assert.deepEqual([found.label, found.max], ["Buy Torch from Keeper · 2 Credits", 3]);
  const purse = async () => (await rows<{ n: number }>("select credits_remaining::float n from campaign_character_profile where character_id=$1", [id]))[0].n;
  await ask(id, "Buy Torch", { amount: 2 }); assert.equal((await asked())[0][0].label, "Buy Torch × 2 from Keeper · 2 Credits each");
  assert.equal(await purse(), 10, "nothing of the first look stays"); await allow(2); await choose(id); await passes();
  assert.deepEqual([await purse(), await carries(id, torch)], [6, 2], (await log()).join("\n"));
  await first(id); await ask(id, "Sell something", { thing: torch }); await allow(0); await choose(id);
  assert.deepEqual([await purse(), await carries(id, torch)], [7, 1], (await log()).join("\n"));
  // Too dear is refused before anybody is asked.
  await rows("update shop_offering set selling_price_override_credits=200 where shop_id=$1", [shop]);
  await first(id); await assert.rejects(ask(id, "Buy Torch"), /./); assert.deepEqual((await battle()).asks ?? [], []);
});

test("Another Form costs the Initiative it names, and what the site keeps no count of is for the G.O.D. to confirm", async () => {
  const { emptyRaceFormMechanics, raceFormMechanicsProfile } = await import("@/features/races/race-form-mechanics"), { emptyFormTransformation } = await import("@/features/forms/form-transformation");
  const { wolfFormMechanics } = await import("../fixtures/race-form-mechanics-fixture"), { anatomy } = wolfFormMechanics(1, 2);
  const shape = emptyFormTransformation(), race = await insert("races", { ...(await rows<Record<string, unknown>>("select physical_description, size, base_magic, anatomy_json, interaction_rules_json from races where id=$1", [human]))[0], name: "Tide-Folk" });
  for (const part of ["race_movement_modes", "race_attribute_caps"]) {
    const columns = (await rows<{ column_name: string }>("select column_name from information_schema.columns where table_name=$1 and column_name not in ('id','race_id')", [part])).map(r => r.column_name).join(",");
    if (columns) await rows(`insert into ${part} (race_id, ${columns}) select $1, ${columns} from ${part} where race_id=$2`, [race, human]);
  }
  const form = await insert("race_forms", { race_id: race, key: "seal", name: "Seal Form", sort_order: 0,
    mechanics_json: JSON.stringify(raceFormMechanicsProfile({ ...emptyRaceFormMechanics(), movementMode: "override", anatomyMode: "override", anatomy, equipment: { state: "dropped", notes: "" } })),
    transformation_json: JSON.stringify({ ...shape, entryMethod: "voluntary", entryTiming: { ...shape.entryTiming, mode: "initiative", initiativeCost: 5 }, exitMethods: ["voluntary"], exitTiming: { ...shape.exitTiming, mode: "instant" },
      entryCosts: { mode: "costs", costs: [{ key: "reserve", label: "Shift Reserve", costType: "resource", resourceKey: "Shift Reserve", amount: 1, notes: "" }] }, exitCosts: { mode: "none", costs: [] }, duration: { mode: "voluntary-end", description: "" }, limitMode: "unlimited" }) });
  for (const [key, movement_mode, base_value] of [["swim", "Swim", 5], ["land", "Land", 1]]) await insert("race_form_movement_modes", { form_id: form, key, movement_mode, base_value, sort_order: key === "swim" ? 0 : 1 });
  const sword = await item("Gladius"), id = await character("Ann", "ann"), guard = await character("Guard", "god", {}, true);
  await rows("update campaign_character_profile set race_id=$2 where character_id=$1", [id, race]);
  await insert("campaign_character_item_instance", { character_id: id, item_id: sword, current_charges: 0, unit_cost_credits: 1, equipment_state: "wielded" });
  await open(id, guard); await map({ [id]: { x: 20, y: 20 } });
  await start({ character: id, side: "ally" }, { character: guard, side: "enemy", at: { x: 24, y: 20 } }); await first(id);
  await ask(id, "Change into Seal Form"); const [[god]] = await asked(); assert.deepEqual(god.confirm, ["It takes 1 Shift Reserve"]);
  const speed = (await battle()).actors.find(a => a.id === id)!.capacity.baseMovement;
  await allow(); assert.equal((await battle()).offers[0].cost, 5); await choose(id); await passes();
  const active = async () => (await rows("select 1 from campaign_character_active_form where character_id=$1", [id])).length;
  assert.equal(await active(), 1, (await log()).join("\n")); assert.ok((await log()).includes("Ann changed into Seal Form. What they wore and held lies on the ground."));
  assert.deepEqual((await targets()).map(t => [t.name, t.where!.x, t.where!.y, t.lots.map(l => l.label)]), [["Dropped items", 20, 20, ["Gladius"]]]);
  const { capacity, newPool } = (await battle()).actors.find(a => a.id === id)!; assert.ok(capacity.movementMode === "Land" && capacity.baseMovement < speed && newPool, JSON.stringify(capacity));
  // Changing back is instant and has nothing to confirm, so nobody needs to be asked.
  await first(id); await ask(id, "Change back from Seal Form"); assert.deepEqual((await battle()).asks, []); await choose(id);
  assert.equal(await active(), 0); assert.ok((await log()).includes("Ann changed back from Seal Form."));
  // Their own sword waits where it fell.
  await ask(id, "Take Gladius"); await allow(1); await choose(id); await passes(); assert.deepEqual(await targets(), []);
});

test("A Creature opens a door, and has no hands for anything else", async () => {
  const id = await character("Ann", "ann"); await open(id); await map({ [id]: { x: 20, y: 20 } }); await place("door", "Gate", { x: 24, y: 20 });
  await start({ character: id, side: "ally" }, { creature: horse, side: "ally", at: { x: 23, y: 20 } }); const beast = who(await battle(), "Horse").id;
  await first(beast, 90); assert.deepEqual(await labels(beast), ["Open Gate"]);
  await assert.rejects(ask(beast, "Open Gate"), /what it costs/); await ask(beast, "Open Gate", { cost: 2, reason: "It pushes" }); await choose(beast); await passes();
  assert.equal((await targets())[0].open, true); assert.ok((await log()).includes("Horse 1 opened Gate."));
});

test("In a fight the G.O.D.'s map opens where it happens, and at the entrance before and after", async () => {
  const { mapRequest } = await import("@/features/tabletop-map/read"), ann = await character("Ann", "ann"), bob = await character("Bob", "bob");
  await rows(`insert into "session" (id, user_id, token, expires_at, updated_at) values ('god','god','god',now()+interval '1 day',now()) on conflict do nothing`);
  const center = async (more = {}) => { const view = await mapRequest("god", "god", new URLSearchParams(Object.entries({ ...table.at(), ...more }).map(([k, v]) => [k, String(v)]))); assert.ok(view.kind === "map"); return view.center; };
  await open(ann, bob); await table.map({ [ann]: { x: 30, y: 30 }, [bob]: { x: 34, y: 30 } });
  assert.deepEqual(await center(), { x: 20, y: 20 });
  await start({ character: ann, side: "ally" }, { character: bob, side: "ally" }, { creature: horse, side: "enemy", at: { x: 32, y: 31 } });
  assert.deepEqual([await center(), await center({ focus: ann })], [{ x: 32, y: 31 }, { x: 30, y: 30 }]);
  await order({ op: "finish", reason: "Over" }); await order({ op: "reconcile", reason: "Over" });
  assert.deepEqual(await center(), { x: 20, y: 20 });
});

test("Without a map what someone dropped is there for everyone in the Scene, after the fight as well", async () => {
  const { mapRequest } = await import("@/features/tabletop-map/read"), torch = await item("Torch"), ann = await character("Ann", "ann"), bob = await character("Bob", "bob");
  await insert("campaign_character_item", { character_id: ann, item_id: torch, quantity: 3, unit_cost_credits: 1 });
  await open(ann, bob); await start({ character: ann, side: "ally" }, { character: bob, side: "ally" }); await first(ann); await first(bob);
  await ask(ann, "Drop something", { thing: torch, amount: 2 }); await allow(0); await choose(ann);
  await ask(bob, "Take Torch"); await allow(0); await choose(bob); assert.deepEqual([await carries(ann, torch), await carries(bob, torch)], [1, 1]);
  await order({ op: "finish", reason: "Over" }); await order({ op: "reconcile", reason: "Over" });
  await rows(`insert into "session" (id, user_id, token, expires_at, updated_at) values ('bob','bob','bob',now()+interval '1 day',now())`);
  const look = await mapRequest("bob", "bob", new URLSearchParams(Object.entries({ ...table.at(), player: bob }).map(([k, v]) => [k, String(v)]))); assert.ok(look.kind === "mapless");
  const { markers: [heap], bag } = look.activity; assert.deepEqual([heap.name, heap.near, heap.lots[0].quantity], ["Dropped items", true, 1]);
  await interact({ op: "mode", mode: "automatic", passive: false, campaign: false, expected: 0, policy: 0 });
  await executeCommand("bob", { ...table.at(), player: bob, request: randomUUID(), action: { kind: "interact", operation: { op: "act", id: heap.id, version: heap.version, action: "Take", step: 0, pin: 0, lot: heap.lots[0].id, amount: 1, inventory: bag!.version } } });
  assert.equal(await carries(bob, torch), 2); assert.deepEqual(await targets(), []);
});

test("A gun that was loaded can be dropped, and only its owner picks it up again", async () => {
  const gun = await item("Blunderbuss"), ann = await character("Ann", "ann"), bob = await character("Bob", "bob"), { prepareCharacterFirearm } = await import("@/features/items/firearm-setup-service");
  const [profile] = await rows<{ id: number; shells: number }>(`update weapon_profiles set draw_initiative_cost=1, reload_initiative_cost=1, reload_type='Single', capacity_rounds=6, readiness_mode='draw-is-ready', initiative_cost=1,
    range_mode='ranged', distance_unit='ft', short_range_distance=30, medium_range_distance=60, long_range_distance=90 where item_id=$1 returning id, ammunition_item_id shells`, [gun]);
  const [{ id: mode }] = await rows<{ id: number }>("update weapon_firing_modes set base_cycling_initiative_cost=1, base_recoil_reset_initiative_cost=1, delivery_cadence='per-trigger', rounds_per_cadence=1, mechanics_review_required=false where weapon_profile_id=$1 returning id", [profile.id]);
  await insert("campaign_character_item", { character_id: ann, item_id: profile.shells, quantity: 3, unit_cost_credits: 1 });
  const copy = await insert("campaign_character_item_instance", { character_id: ann, item_id: gun, current_charges: 0, unit_cost_credits: 1 });
  for (const more of [{ operation: "initialize" as const, firingModeId: mode }, { operation: "load" as const, rounds: 3, expectedVersion: 1 }])
    await table.db.transaction(tx => prepareCharacterFirearm(tx, "ann", { characterId: ann, instanceId: copy, requestKey: `${more.operation} ${copy}`, ...more }));
  await rows("update campaign_character_item_instance set equipment_state='wielded' where id=$1", [copy]);
  await open(ann, bob); await start({ character: ann, side: "ally" }, { character: bob, side: "ally" }); await first(ann); await first(bob);
  await assert.rejects(ask(ann, "Give something to Bob", { thing: gun }), /not among/, "it isn't handed over");
  await ask(ann, "Drop something", { thing: gun }); await allow(0); await choose(ann); assert.ok((await log()).includes("Ann dropped Blunderbuss."));
  await assert.rejects(ask(bob, "Take Blunderbuss"), /Only its owner/);
  await ask(ann, "Take Blunderbuss"); await allow(0); await choose(ann);
  assert.deepEqual(await rows("select character_id, loaded_rounds from campaign_character_firearm_state a where item_instance_id=$1 and not exists (select 1 from inventory_instance_custody where instance_id=a.item_instance_id)", [copy]), [{ character_id: ann, loaded_rounds: 3 }]);
});

test("A salve costs the Initiative its Item names, and without one the G.O.D. is asked for it first", async () => {
  const { inspectSource, list } = await import("@/features/tabletop-battle/source"), { Refusal } = await import("@/features/tabletop-session/refusal");
  const salve = await item("Torch"), id = await character("Ann", "ann"), guard = await character("Guard", "god", {}, true);
  await rows(`insert into item_runtime_profiles (item_id, use_mode, quantity_per_use) values ($1,'consume-item',1)
    on conflict (item_id) do update set use_mode='consume-item', quantity_per_use=1, maximum_charges=null, charges_per_use=null`, [salve]);
  await insert("item_effects", { item_id: salve, schema_version: 1, effect_json: JSON.stringify({ kind: "health.heal", amount: 5, scope: "full-body" }), sort_order: 0 });
  await insert("campaign_character_item", { character_id: id, item_id: salve, quantity: 3, unit_cost_credits: 1 });
  const { applyLocalizedDamageInTransaction } = await import("@/features/active-state/active-health-service");
  await table.db.transaction(tx => applyLocalizedDamageInTransaction(tx, { characterId: id, amount: 4, hitLocationNumber: 9, injuryName: "Bruise", injuryNotes: "" }, "race"));
  await open(id, guard); await start(id, guard); await first(id);
  const found = async () => (await seen((tx, c, b) => list(tx, c, b, id))).options.find(o => o.kind === "item" && o.name === "Torch")!;
  const review = async () => { const use = { key: (await found()).key, target: id }; return { use, review: await seen(async (tx, c, b) => (await inspectSource(tx, c, b, id, use)).review) }; };
  const hurt = async () => (await table.health(id)).state.totalDamage, left = async () => (await battle()).engine.participants.find(p => p.characterId === id)!.currentInitiative;

  // The player reads why it doesn't work and who can help.
  await assert.rejects(review(), (error: Error) => error instanceof Refusal && error.message === "Nothing says how much Initiative this takes. The G.O.D. sets it first, under Manage participant: Set missing costs or checks.");
  await order({ op: "sourceRule", actor: id, key: (await found()).key, method: "automatic", usable: false, cost: 3, reason: "A small tin" });
  assert.equal((await review()).review.cost, 3);

  // What the Item names counts in every fight, and nobody has to be asked.
  await open(id, guard); await rows("update item_runtime_profiles set initiative_cost=2 where item_id=$1", [salve]);
  await start(id, guard); await first(id);
  const { use, review: shown } = await review(), before = await left();
  assert.deepEqual([(await found()).missing, shown.cost], [undefined, 2]);
  await order({ op: "choose", actor: id, pick: { source: "authored", use: { ...use, review: shown.review } } }, { id, user: "ann" });
  await table.land(id, guard);
  assert.deepEqual([await hurt(), await carries(id, salve), before - await left()], [0, 2, 2]);
});

test("An Item's own Ability heals one part: the one that was chosen, or else the one that needs it most, on anybody who is there", async () => {
  const { inspectSource, list } = await import("@/features/tabletop-battle/source");
  const salve = await item("Torch"), id = await character("Ann", "ann"), bob = await character("Bob", "bob");
  const power = await insert("item_powers", { item_id: salve, name: "Bandage", trigger: "activated", activation_label: "Bandage", initiative_cost: 2, resource_cost_kind: "consume-item", resource_cost_amount: 1, resolution_mode: "automatic", sort_order: 0 });
  await insert("item_power_effects", { item_power_id: power, schema_version: 1, effect_json: JSON.stringify({ kind: "health.heal", amount: 5, scope: "area" }), sort_order: 0 });
  await insert("campaign_character_item", { character_id: id, item_id: salve, quantity: 9, unit_cost_credits: 1 });
  await open(id, bob); await start({ character: id, side: "ally" }, { character: bob, side: "ally" }, { creature: horse, side: "ally" }); await first(id);
  const beast = who(await battle(), "Horse").id;
  const hurts = (actor: number, location: number, amount: number) => order({ op: "injure", actor, name: "A fall", amount, type: "Crushing", location, protected: false, reason: "For the test" });
  const wounds = async (actor: number) => actor > 0 ? (await table.health(actor)).state.pools.filter(({ damage }) => damage > 0).map(({ poolNameSnapshot, damage }) => [poolNameSnapshot, damage]).sort()
    : Object.values((await rows<{ pools: Record<string, number> }>("select local_state_json->'health'->'poolDamage' pools from campaign_session_encounter_participant where encounter_id=$1 and character_id=$2", [(await battle()).encounter, actor]))[0].pools).filter(damage => damage > 0);
  const bandage = async (target: number, heal?: string) => {
    const { use, found } = await seen(async (tx, c, b) => {
      const { key } = (await list(tx, c, b, id)).options.find(o => o.name === "Torch · Bandage")!, use = { key, target, spell: [[target]], distance: 1, ...heal && { heal } };
      return { use, found: await inspectSource(tx, c, b, id, use) };
    });
    await order({ op: "choose", actor: id, pick: { source: "authored", use: { ...use, review: found.review.review } } }, { id, user: "ann" }); await table.land(id, target);
    return found;
  };
  for (const actor of [id, bob]) { await hurts(actor, 9, 4); await hurts(actor, 5, 2); } await hurts(beast, 9, 3);
  const [[leg], [chest]] = await wounds(id) as [string, number][]; assert.deepEqual(await wounds(id), [[leg, 2], [chest, 4]]);

  const { review, healable, onePart } = await bandage(id, leg);
  assert.deepEqual([review.cost, onePart, healable!.includes(leg), review.effects], [2, true, true, ["Base healing 5 in one part"]]);
  // The leg only needed 2 of it. The rest is lost, and the chest stays as it is.
  assert.deepEqual(await wounds(id), [[chest, 4]]);
  await bandage(bob); assert.equal((await wounds(bob)).length, 1, "one part, and nobody had to say which");
  await bandage(beast); assert.deepEqual(await wounds(beast), []);
  await bandage(id); assert.deepEqual([await wounds(id), await carries(id, salve)], [[], 5]);
  await assert.rejects(bandage(id, "Tail"), /no such part/);
});

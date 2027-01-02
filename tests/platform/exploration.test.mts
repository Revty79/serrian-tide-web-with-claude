// Exploring together: what traps do in Assisted, Automatic and Manual, what waits for the G.O.D., and what a pause holds.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { dice, horse, openTable, who } from "../fixtures/table.mjs";

const table = await openTable("exploration"), { battle, character, db, map, open, order, pool, rows, start } = table;
const { executeCommand } = await import("@/features/tabletop-session/service");
const { access } = await import("@/features/tabletop-interaction/records");
const { checkCloseout, held, pauses } = await import("@/features/tabletop-multiplayer/holds");
const { ordinary } = await import("@/features/tabletop-battle/state");
const { mapRequest } = await import("@/features/tabletop-map/read");
const { readLive } = await import("@/features/tabletop-multiplayer/read");
const { executeUnruledSourceUseInTransaction } = await import("@/features/tabletop-operations/source-use-service");
const { healAreaInTransaction } = await import("@/features/active-state/active-health-service");
const { authorize } = await import("@/features/tabletop-session/authority");
type Point = { x: number; y: number };
type Order = Parameters<typeof table.hazard>[0];
type Scene = import("@/features/tabletop-interaction/model").Scene;

const owners: Record<number, string> = {};
const people: Record<string, number> = {};
before(async () => {
  for (const id of ["god", "ann", "bob"]) await rows(`insert into "session" (id, user_id, token, expires_at, updated_at) values ($1,$1,$1,now()+interval '1 day',now())`, [id]);
  for (const [name, owner, npc] of [["Ann", "ann", false], ["Bob", "bob", false], ["Guard", "god", true]] as const)
    owners[people[name] = await character(name, owner, {}, npc)] = npc ? "" : owner;
});
after(() => pool.end());

const revision = () => db.transaction(async tx => (await pauses(tx, table.session)).revision);
/** One change at the table, by the G.O.D. or by the player of this Character. */
const act = async (action: Record<string, unknown>, id?: number, request: string = randomUUID()) => executeCommand(id ? owners[id] : "god",
  { ...table.at(), playRevision: await revision(), player: id, request, action });
const hazard = (order: Order, id?: number) => act({ kind: "hazard", order }, id);
const interact = (operation: Record<string, unknown>, id?: number) => act({ kind: "interact", operation }, id);
const scene = async (): Promise<Scene> => (await rows<{ details: Scene }>("select details from tabletop_map_state where session_id=$1 and subject=$2",
  [table.session, "scene:" + table.scene + ":interactions"]))[0]?.details ?? { targets: [], requests: [] };
const waiting = async () => (await scene()).events ?? [];
const spot = async (id: number) => (await rows<{ here: Point & { step: number } }>("select details->'locations'->$3 as here from tabletop_map_state where session_id=$1 and subject=$2",
  [table.session, "scene:" + table.scene, String(id)]))[0].here;
const at = async (id: number) => { const { x, y } = await spot(id); return { x, y }; };
/** Walks one square at a time, the way the page does, until something stops it. */
async function walk(id: number, ...path: [number, number][]) {
  const [x, y] = path.at(-1)!;
  for (const [to, next] of path) {
    const from = await spot(id);
    const { interrupted } = await act({ kind: "atlas", operation: { op: "move", ...table.field!, step: from.step, from: { x: from.x, y: from.y }, to: { x: to, y: next }, destination: { x, y } } }, id);
    if (interrupted) return "stopped";
  }
  return "arrived";
}
const mode = async (mode: "review" | "automatic" | "manual", more: { passive?: boolean; campaign?: boolean } = {}) => {
  const now = await db.transaction(tx => access(tx, table.at()));
  return interact({ op: "mode", mode, passive: false, campaign: false, ...more, expected: now.version, policy: now.policy });
};
/** Darts from the wall, 3 damage to one part of everyone standing between the two squares. */
const trap = async (more: Partial<Extract<Order, { op: "add" }>> = {}, area: [number, number, number, number] = [10, 4, 12, 6]) => {
  await hazard({ op: "add", kind: "Pressure plate", name: "Dart trap", publicName: "Loose tile", detail: "Holes in the wall", reason: "Protects the chest", trigger: "entry",
    once: false, hidden: true, stop: false, blocked: false, reveal: true, damage: 3, location: 3, automatic: [],
    field: { ...table.field!, from: { x: area[0], y: area[1] }, to: { x: area[2], y: area[3] } }, ...more });
  return (await scene()).hazards!.at(-1)!;
};
const now = async (id: string) => (await scene()).hazards!.find(h => h.id === id)!;
const trigger = async (id: string) => hazard({ op: "manage", id, version: (await now(id)).version, decision: "Trigger", reason: "The lever" });
const decide = async (choice: Extract<Order, { op: "adjudicate" }>["choice"], more: { damage?: number; check?: { kind: "attribute"; attributeKey: "DEX" } } = {}, event?: string) =>
  hazard({ op: "adjudicate", event: event ?? (await waiting())[0].id, choice, reason: "The G.O.D. decides", ...more });
const guard = async (to: Point) => {
  const old = (await scene()).targets.find(t => t.person?.npc === people.Guard);
  return interact({ op: "configure", prior: old && { id: old.id, version: old.version }, type: "person", name: "Guard", description: "", contents: "", notes: "", visibility: "public", readers: [], control: "default",
    width: 1, height: 1, automatic: false, locked: false, open: false, deposit: false, take: false, where: { ...table.field!, ...to }, person: { npc: people.Guard, role: "", relationships: "", choices: [] } });
};
const damage = async (id: number) => (await table.health(id)).state.totalDamage;
/** How much more damage each one has than when this was last asked. */
let before_: number[] = [];
const hurt = async () => { const all = await Promise.all([people.Ann, people.Bob, people.Guard].map(damage)), more = all.map((n, i) => n - (before_[i] ?? 0)); before_ = all; return more; };
const look = async (id?: number) => {
  const found = await mapRequest(id ? owners[id] : "god", id ? owners[id] : "god", new URLSearchParams(Object.entries({ ...table.at(), ...id && { player: id } }).map(([k, v]) => [k, String(v)])));
  assert.ok(found.kind === "map"); return found;
};
/** Ann two squares left of the trap, Bob and the Guard where they are put. */
async function explore(places: { ann?: Point; bob?: Point; guard?: Point } = {}) {
  // Everyone starts unhurt.
  for (const kind of ["_pool", ""]) await rows(`delete from campaign_character_active_health${kind} where character_id=any($1)`, [Object.values(people)]);
  before_ = [];
  await open(people.Ann, people.Bob, people.Guard);
  await map({ [people.Ann]: places.ann ?? { x: 8, y: 5 }, [people.Bob]: places.bob ?? { x: 8, y: 8 } });
  await guard(places.guard ?? { x: 30, y: 30 });
  await hurt();
}

test("Automatic: whoever walks into a trap sets it off once, for everyone in its area", async () => {
  await explore({ bob: { x: 11, y: 5 }, guard: { x: 12, y: 6 } }); await mode("automatic");
  const { id } = await trap();
  assert.equal(await walk(people.Ann, [9, 5], [10, 5]), "arrived");
  assert.deepEqual([await hurt(), await waiting(), (await now(id)).hits], [[3, 3, 3], [], 1]);
  // Walking about inside does nothing more. Leaving and coming back does.
  await walk(people.Ann, [10, 6], [10, 5]);
  assert.deepEqual(await hurt(), [0, 0, 0]);
  await walk(people.Ann, [9, 5], [10, 5]);
  assert.deepEqual([await hurt(), (await now(id)).hits], [[3, 3, 3], 2]);
  // An NPC sets it off the same way.
  await guard({ x: 20, y: 6 });
  assert.deepEqual(await hurt(), [0, 0, 0]);
  await guard({ x: 12, y: 6 });
  assert.deepEqual([await hurt(), await waiting(), (await now(id)).hits], [[3, 3, 3], [], 3]);
  // And once only means once.
  await hazard({ op: "manage", id, version: (await now(id)).version, decision: "Retire", reason: "Done" });
  const single = await trap({ once: true });
  await walk(people.Ann, [9, 5], [10, 5]);
  assert.deepEqual([await hurt(), (await now(single.id)).state], [[3, 3, 3], "Triggered"]);
  await walk(people.Ann, [9, 5], [10, 5]);
  assert.deepEqual(await hurt(), [0, 0, 0]);
});

test("Automatic: a trap that stops movement holds the walker, and letting them go doesn't hurt twice", async () => {
  await explore({ bob: { x: 12, y: 4 }, guard: { x: 12, y: 6 } }); await mode("automatic"); await trap({ stop: true });
  assert.equal(await walk(people.Ann, [9, 5], [10, 5], [11, 6]), "stopped");
  assert.deepEqual([await hurt(), await at(people.Ann)], [[3, 3, 3], { x: 10, y: 5 }]);
  assert.deepEqual((await waiting()).map(e => [e.actor.id, e.trigger]), [[people.Ann, "applied"]]);
  await assert.rejects(walk(people.Ann, [11, 6]), /on hold/);
  await assert.rejects(decide("resolve"), /effect is done/);
  await decide("resume");
  assert.deepEqual([await hurt(), await waiting(), (await look(people.Ann)).activity.resume], [[0, 0, 0], [], { x: 11, y: 6 }]);
  assert.equal(await walk(people.Ann, [11, 6]), "arrived");
  assert.deepEqual(await hurt(), [0, 0, 0]);
});

test("whoever a trap drops outside a fight can only talk until someone helps them, and the G.O.D. reads about everyone", async () => {
  /** Who is down, as the G.O.D. or this player reads it. Loading the page only reads. */
  const fallen = async (id?: number) => (await db.transaction(async tx => readLive(tx, await authorize(tx, { ...table.at(), user: id ? owners[id] : "god", player: id }, id ? "player" : "owner")),
    { isolationLevel: "repeatable read", accessMode: "read only" }))!.fallen.map(p => p.name + " · " + p.reason);
  const drop = async (damage: number, location: number, ann: Point = { x: 10, y: 5 }) => {
    await explore({ ann, bob: { x: 30, y: 5 }, guard: { x: 11, y: 5 } }); await mode("automatic");
    await trigger((await trap({ trigger: "manual", damage, location })).id);
  };
  const moments = async () => (await rows<{ body: string }>("select body from tabletop_moment where session_id=$1", [table.session])).map(m => m.body).join("\n");
  await explore();
  const { anatomy } = await table.health(people.Ann), part = (name: RegExp) => {
    const place = anatomy.hitLocations.find(l => name.test(l.name))!;
    return { number: place.result, pool: place.poolKey!, name: anatomy.pools.find(p => p.key === place.poolKey)!.name, health: anatomy.pools.find(p => p.key === place.poolKey)!.maximumHp! };
  };
  const head = part(/head/i), leg = part(/leg/i);

  // One less than it takes: nothing to say, and she walks on.
  await drop(head.health - 1, head.number);
  assert.deepEqual([await fallen(), await fallen(people.Ann), await walk(people.Ann, [10, 6])], [[], [], "arrived"]);

  // Unconscious. Bob reads nothing about it, and can go to her.
  await drop(head.health, head.number);
  const out = `${head.name} at 0 Health. Unconscious.`;
  assert.deepEqual([await fallen(), await fallen(people.Ann), await fallen(people.Bob)], [["Ann · " + out, "Guard · " + out], ["Ann · " + out], []]);
  assert.ok((await moments()).includes("Ann: " + out), await moments());
  await assert.rejects(walk(people.Ann, [10, 6]), /Ann is unconscious and can’t do that\. The G\.O\.D\. says what happens next\./);
  assert.deepEqual(await at(people.Ann), { x: 10, y: 5 });
  await act({ kind: "say", speaker: "player", body: "Was that a trap?" }, people.Ann);
  assert.equal(await walk(people.Bob, [29, 5]), "arrived");
  // She can't cast or use anything from her sheet either.
  const source = { kind: "spell" as const, request: { casterCharacterId: people.Ann, source: { kind: "catalog" as const, allocationId: 1 }, selections: { targetGroups: {}, applications: {} } } };
  const use = () => db.transaction(tx => executeUnruledSourceUseInTransaction(tx, { userId: "ann", role: "player" }, source));
  await assert.rejects(use(), /Ann is unconscious/);
  // One Health is enough to stand up again.
  await db.transaction(tx => healAreaInTransaction(tx, people.Ann, "race", head.pool, 1));
  assert.deepEqual([await fallen(people.Ann), await walk(people.Ann, [10, 6])], [[], "arrived"]);
  await assert.rejects(use(), error => error instanceof Error && !/unconscious/.test(error.message));

  // Dead, and a limb that is only lost.
  await drop(head.health + 1, head.number);
  assert.deepEqual(await fallen(people.Ann), [`Ann · ${head.name} at -1 Health or lower. Dead.`]);
  await assert.rejects(walk(people.Ann, [10, 6]), /Ann is dead/);
  await drop(leg.health, leg.number);
  assert.deepEqual([await fallen(people.Ann), await walk(people.Ann, [10, 6])], [[`Ann · ${leg.name} disabled`], "arrived"]);

  // In a fight its own window says it, with the G.O.D.'s rulings. When it ends, this does again.
  await drop(head.health, head.number);
  await start(people.Ann, people.Bob);
  assert.deepEqual(await fallen(people.Ann), []);
});

test("the G.O.D. sets off a trap: everyone in the area, players and NPC, once each", async () => {
  for (const setting of ["review", "automatic", "manual"] as const) {
    await explore({ ann: { x: 10, y: 5 }, bob: { x: 11, y: 5 }, guard: { x: 12, y: 6 } }); await mode(setting);
    const { id } = await trap({ trigger: "manual" });
    await trigger(id);
    assert.deepEqual([await hurt(), await waiting(), (await now(id)).hits], [[3, 3, 3], [], 1], setting);
    await guard({ x: 14, y: 6 }); await trigger(id);
    assert.deepEqual(await hurt(), [3, 3, 0], setting);
  }
});

test("Assisted: nothing happens until the G.O.D. decides, and only the walker waits", async () => {
  await explore({ bob: { x: 11, y: 5 }, guard: { x: 12, y: 6 } });
  assert.equal((await db.transaction(tx => access(tx, table.at()))).mode, "review", "Assisted is what a table starts with.");
  const { id } = await trap();
  assert.equal(await walk(people.Ann, [9, 5], [10, 5], [11, 6]), "stopped");
  assert.deepEqual([await hurt(), await at(people.Ann), (await now(id)).hits], [[0, 0, 0], { x: 10, y: 5 }, 0]);
  const [event] = await waiting();
  assert.deepEqual([event.actor.id, event.trigger, event.destination], [people.Ann, "entry", { x: 11, y: 6 }]);

  // Ann learns that she waits, not for what. Bob learns nothing at all. The G.O.D. sees it all.
  const [mine, bobs, gods] = [await look(people.Ann), await look(people.Bob), await look()];
  assert.deepEqual([mine.activity.waiting, bobs.activity.waiting, gods.activity.manager?.events.map(e => [e.name, e.damage])], [true, false, [["Dart trap", 3]]]);
  for (const seen of [mine, bobs]) assert.doesNotMatch(JSON.stringify(seen), /Dart|Loose tile|Holes|Protects the chest/);

  // She can still talk, but not move, search or handle anything. Bob goes on.
  await assert.rejects(walk(people.Ann, [11, 6]), /on hold/);
  const { step } = await spot(people.Ann);
  await assert.rejects(interact({ op: "discovery", order: { act: "search", step, pin: table.field!.pin } }, people.Ann), /on hold/);
  await act({ kind: "say", speaker: "player", body: "Wait, did you hear that?" }, people.Ann);
  assert.equal(await walk(people.Bob, [12, 5], [13, 5]), "arrived");
  // Looking again, or asking twice, changes nothing.
  await look(people.Ann); assert.equal((await waiting()).length, 1);
  await assert.rejects(trigger(id), /already set off/);

  // The G.O.D. applies it: those in the area now, once. The same click twice is one decision.
  const request = randomUUID(), ruling = { kind: "hazard", order: { op: "adjudicate", event: event.id, choice: "resolve", reason: "Click" } };
  await act(ruling, undefined, request); await act(ruling, undefined, request);
  assert.deepEqual([await hurt(), await waiting(), (await now(id)).hits], [[3, 0, 3], [], 1]);
  await assert.rejects(decide("resolve", {}, event.id), /already made/);
  // A click from before the decision no longer counts. She sees where she was going and walks on by herself.
  await assert.rejects(act({ kind: "atlas", operation: { op: "move", ...table.field!, step, from: { x: 10, y: 5 }, to: { x: 11, y: 6 } } }, people.Ann), /position changed/);
  assert.deepEqual([await at(people.Ann), (await look(people.Ann)).activity.resume], [{ x: 10, y: 5 }, { x: 11, y: 6 }]);
  assert.equal(await walk(people.Ann, [11, 6]), "arrived");
  assert.deepEqual(await hurt(), [0, 0, 0]);
});

test("Assisted: the G.O.D. can change, skip, cancel or dismiss it, tell the player something, or ask for a roll first", async () => {
  await explore(); const { id } = await trap();
  await walk(people.Ann, [9, 5]);
  const enter = async () => { assert.equal(await walk(people.Ann, [10, 5], [11, 5]), "stopped"); };
  const back = () => walk(people.Ann, [9, 5]);
  await enter(); await decide("modify", { damage: 1 });
  assert.deepEqual([await hurt(), (await now(id)).damage], [[1, 0, 0], 3], "The trap itself stays as it was made.");
  await back(); await enter(); await decide("resume");
  assert.deepEqual([await hurt(), (await look(people.Ann)).activity.resume], [[0, 0, 0], { x: 11, y: 5 }]);
  for (const choice of ["cancel", "dismiss"] as const) {
    await back(); await enter(); await decide(choice);
    assert.deepEqual([await hurt(), (await look(people.Ann)).activity.resume, (await now(id)).state], [[0, 0, 0], undefined, "Armed"]);
  }
  // Telling her what it is doesn't let her go.
  await back(); await enter(); await decide("reveal");
  assert.deepEqual([(await waiting()).length, (await look(people.Ann)).activity.risks.map(r => r.name), (await look(people.Bob)).activity.risks], [1, ["Loose tile"], []]);
  await decide("reaction"); assert.equal((await waiting())[0].reaction, true);
  // One private check at a time, and its result comes before the effect.
  await decide("roll", { check: { kind: "attribute", attributeKey: "DEX" } });
  await assert.rejects(decide("roll", { check: { kind: "attribute", attributeKey: "DEX" } }), /Only one check/);
  await assert.rejects(decide("resolve"), /Wait for the check/);
  assert.deepEqual(await hurt(), [0, 0, 0]);
  await decide("resume");
  assert.deepEqual(await rows("select status from campaign_session_called_check_request where session_id=$1", [table.session]), [{ status: "cancelled" }]);
  // Only the G.O.D. decides.
  await back(); await enter();
  await assert.rejects(executeCommand("ann", { ...table.at(), player: people.Ann, request: randomUUID(), action: { kind: "hazard", order: { op: "adjudicate", event: (await waiting())[0].id, choice: "resume", reason: "Please" } } }));
  assert.equal((await waiting()).length, 1);
});

test("Assisted: an NPC who walks in waits for the G.O.D. too, and two in one trap set it off once", async () => {
  await explore({ guard: { x: 20, y: 6 } }); const { id } = await trap();
  await guard({ x: 12, y: 6 }); await walk(people.Ann, [9, 5], [10, 5]);
  assert.deepEqual([await hurt(), (await waiting()).map(e => [e.actor.id, e.trigger])], [[0, 0, 0], [[people.Guard, "entry"], [people.Ann, "entry"]]]);
  await decide("resolve");
  assert.deepEqual([await hurt(), (await waiting()).map(e => [e.actor.id, e.trigger]), (await now(id)).hits], [[3, 0, 3], [[people.Ann, "applied"]], 1]);
  await decide("resume");
  assert.deepEqual([await hurt(), await waiting()], [[0, 0, 0], []]);
});

test("Manual: a trap does nothing until the G.O.D. says so, and an object can have its own setting", async () => {
  await explore(); await mode("manual"); const { id } = await trap();
  assert.equal(await walk(people.Ann, [9, 5], [10, 5]), "arrived");
  assert.deepEqual([await hurt(), await waiting()], [[0, 0, 0], []]);
  await trigger(id);
  assert.deepEqual(await hurt(), [3, 0, 0]);
  // This one is Automatic, whatever the table does.
  await trap({ control: "automatic", damage: 1 }, [10, 8, 12, 9]);
  await walk(people.Bob, [9, 8], [10, 8]);
  assert.deepEqual(await hurt(), [0, 1, 0]);
  // And this one waits, although the table is Automatic.
  await mode("automatic"); await trap({ control: "review", damage: 5 }, [14, 4, 15, 9]);
  await walk(people.Bob, [11, 8], [12, 8], [13, 8], [14, 8]);
  assert.deepEqual([await hurt(), (await waiting()).length], [[0, 0, 0], 1]);
});

test("sensing danger before entry: once, only if the G.O.D. wants it, and it stops on the safe square", async () => {
  await explore(); await mode("automatic", { passive: true }); const { id } = await trap();
  const rolls = async () => (await rows("select visibility from campaign_session_roll where session_id=$1", [table.session])).map(r => r.visibility);
  await look(people.Ann); await look(people.Bob); await walk(people.Ann, [9, 5]);
  assert.deepEqual(await rolls(), [], "Looking at the map never rolls.");
  assert.equal(await walk(people.Ann, [10, 5]), "stopped");
  assert.deepEqual([await at(people.Ann), await hurt(), await rolls(), (await waiting()).map(e => e.trigger)], [{ x: 9, y: 5 }, [0, 0, 0], ["god-only"], ["warning"]]);
  assert.doesNotMatch(JSON.stringify(await look(people.Ann)), /Dart|Loose tile/);
  await decide("resume");
  // Told to go on, she walks in and it goes off. She isn't tested on it again.
  assert.equal(await walk(people.Ann, [10, 5]), "arrived");
  assert.deepEqual([await hurt(), (await rolls()).length, (await now(id)).hits], [[3, 0, 0], 1, 1]);
  // Someone who notices nothing learns nothing: the roll stays with the G.O.D.
  dice.push(10); await walk(people.Bob, [9, 7], [10, 6]);
  assert.deepEqual([await hurt(), await at(people.Bob), await rolls()], [[3, 3, 0], { x: 10, y: 6 }, ["god-only", "god-only"]]);
});

test("a search gives the same answer whether there is nothing or it was missed, and only the finder learns", async () => {
  await explore({ ann: { x: 9, y: 5 }, bob: { x: 9, y: 6 } }); const { id } = await trap();
  const search = async (who: number, more: Record<string, unknown> = {}) => (await interact({ op: "discovery", order: { act: "search", step: (await spot(who)).step, pin: table.field!.pin, ...more } }, who)).message;
  const nothing = await search(people.Ann, { area: { from: { x: 5, y: 5 }, to: { x: 6, y: 6 } } });
  dice.push(10); const missed = await search(people.Bob);
  const found = await search(people.Ann, { ahead: { x: 13, y: 5 } });
  assert.deepEqual([missed, found], [nothing, nothing]);
  assert.deepEqual([(await now(id)).readers.map(r => r.id), (await look(people.Ann)).activity.risks.map(r => r.name), (await look(people.Bob)).activity.risks], [[people.Ann], ["Loose tile"], []]);
  await assert.rejects(search(people.Bob, { area: { from: { x: 0, y: 0 }, to: { x: 39, y: 200 } } }), /you can see/);
  await assert.rejects(search(people.Bob, { target: randomUUID() }));
  // What she knows, she can mark for herself, share with one other, or ask to set off.
  const share = async (choice: "mark" | "warn" | "activate", character?: number, by = people.Ann) => hazard({ op: "share", id, version: (await now(id)).version, choice, character }, by);
  await assert.rejects(share("mark", undefined, people.Bob));
  await share("mark");
  assert.deepEqual([(await look(people.Ann)).activity.marks.map(m => m.name), (await look(people.Bob)).activity.marks], [["Loose tile"], []]);
  await share("warn", people.Bob);
  assert.deepEqual((await look(people.Bob)).activity.risks.map(r => r.name), ["Loose tile"]);
  await share("activate");
  assert.deepEqual([(await waiting()).map(e => e.trigger), await hurt()], [["activate"], [0, 0, 0]]);
  await decide("cancel");
  assert.deepEqual([await waiting(), await hurt()], [[], [0, 0, 0]]);
});

test("in a fight, a Creature who walks into a trap sets it off for everyone in it, and Assisted waits", async () => {
  for (const setting of ["automatic", "review"] as const) {
    await explore({ ann: { x: 11, y: 5 }, bob: { x: 3, y: 3 }, guard: { x: 12, y: 6 } }); await mode(setting);
    await start({ character: people.Ann, at: { x: 11, y: 5 } }, { character: people.Guard, at: { x: 12, y: 6 } }, { creature: horse, at: { x: 9, y: 5 } });
    const { id } = await trap(), beast = who(await battle(), "Horse").id;
    const losses = async () => Number((await rows<{ n: string }>(`select (regexp_match(local_state_json::text, '"totalDamage":\\s*(\\d+)'))[1] n from campaign_session_encounter_participant where character_id=$1 and encounter_id=$2`, [beast, (await battle()).encounter]))[0].n ?? 0);
    for (const p of (await battle()).actors) await order({ op: "balance", actor: p.id, value: p.id === beast ? 100 : 10, reason: "The Horse goes first" });
    let going = false;
    for (let i = 0; i < 12 && who(await battle(), "Horse").at!.x === 9; i++) {
      const b = await battle(), [actor] = ordinary(b);
      if (!actor) await order({ op: "step" });
      else if (actor === beast && !going) { going = true; await order({ op: "choose", actor, pick: { source: "move", path: [{ x: 10, y: 5 }] } }); }
      else await order({ op: "choose", actor, pick: { source: "hold" } }, owners[actor] ? { id: actor, user: owners[actor] } : undefined);
    }
    assert.deepEqual(who(await battle(), "Horse").at, { x: 10, y: 5 });
    if (setting === "review") {
      assert.deepEqual([await hurt(), await losses(), (await waiting()).map(e => [e.actor.id, e.trigger])], [[0, 0, 0], 0, [[beast, "entry"]]]);
      await assert.rejects(order({ op: "step" }), /set off on the map/);
      await decide("resolve");
    }
    assert.deepEqual([await hurt(), await losses(), await waiting(), (await now(id)).hits], [[3, 0, 3], 3, [], 1], setting);
  }
});

test("a pause for one Character, a Scene or the table holds just that, and each ends by itself", async () => {
  const { assertNoActiveCombatCharacters: sheet } = await import("@/features/convergence/noncombat-service");
  await explore();
  const pause = async (paused: boolean, target?: "scene" | "character", id?: number) => act({ kind: "pause", paused, revision: await revision(), target, character: id });
  const stuck = async () => Promise.all([people.Ann, people.Bob].map(id => db.transaction(tx => held(tx, table.session, id))));
  await pause(true, "character", people.Ann);
  assert.deepEqual(await stuck(), [true, false]);
  await assert.rejects(walk(people.Ann, [9, 5]), /on hold/); await walk(people.Bob, [9, 8]);
  // Her sheet and pack wait as well, wherever they are opened. What the G.O.D. does to her doesn't.
  await assert.rejects(db.transaction(tx => sheet(tx, [people.Ann])), /on hold/); await db.transaction(tx => sheet(tx, [people.Bob]));
  const lever = await trap({ trigger: "manual" }, [7, 4, 8, 6]); await trigger(lever.id);
  assert.deepEqual(await hurt(), [3, 0, 0]);
  await pause(true, "scene"); await pause(true);
  assert.deepEqual(await stuck(), [true, true]);
  await assert.rejects(walk(people.Bob, [10, 8]), /paused play|on hold/);
  await assert.rejects(db.transaction(tx => checkCloseout(tx, table.session)), /Resume play/);
  await pause(false); assert.deepEqual(await stuck(), [true, true]);
  await pause(false, "scene"); assert.deepEqual(await stuck(), [true, false]);
  await walk(people.Bob, [10, 8]);
  await pause(false, "character", people.Ann); assert.deepEqual(await stuck(), [false, false]);
  await walk(people.Ann, [9, 5]);
  await db.transaction(tx => checkCloseout(tx, table.session));
  // An open decision keeps a Scene from being closed.
  await trap(); await walk(people.Ann, [10, 5]);
  await assert.rejects(db.transaction(tx => checkCloseout(tx, table.session, table.scene)), /still waiting on the map/);
  await decide("resolve"); await db.transaction(tx => checkCloseout(tx, table.session, table.scene));
});

test("a Session keeps its own setting, and the G.O.D. can make one the Campaign's default", async () => {
  await explore(); await mode("manual");
  const setting = () => db.transaction(async tx => { const { mode, passive } = await access(tx, table.at()); return [mode, passive]; });
  await explore(); assert.deepEqual(await setting(), ["review", false], "The next Session starts with Assisted again.");
  await mode("automatic", { passive: true, campaign: true });
  await explore(); assert.deepEqual(await setting(), ["automatic", true]);
  await mode("manual"); assert.deepEqual(await setting(), ["manual", false]);
  await assert.rejects(interact({ op: "mode", mode: "review", passive: false, campaign: false, expected: 0, policy: 0 }), /settings changed/);
  await assert.rejects(interact({ op: "mode", mode: "review", passive: false, campaign: true, expected: 1, policy: 0 }), /settings changed/);
  await explore(); assert.deepEqual(await setting(), ["automatic", true]);
});

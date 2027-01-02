// A live table on a disposable database: what the server decides, not what a screen shows.
import assert from "node:assert/strict";
import crypto, { randomUUID } from "node:crypto";
import { syncBuiltinESMExports } from "node:module";
import { loadEnvironment } from "../../tools/lib/database.mjs";
import { createTestDatabase } from "../../tools/test-database.mjs";
type Order = import("@/features/tabletop-battle/model").Order;
type Battle = import("@/features/tabletop-battle/state").Battle;
type Tx = import("@/features/tabletop-session/authority").Tx;
type Context = import("@/features/tabletop-session/authority").Context;
type Yard = { map: string; pin: number };
type Entrant = import("@/features/tabletop-battle/model").Entrant;
type Entry = number | Partial<Entrant> & ({ creature: number } | { character: number });

/** The rolls to come, in order. Without any, every roll is 95, so a fight goes the same way every time. */
export const dice: number[] = [];
crypto.randomInt = ((from: number, to: number) => { const roll = dice.shift() ?? 95; assert.ok(from <= roll && roll < to); return roll; }) as typeof crypto.randomInt;
syncBuiltinESMExports();

export const human = 1, horse = 1, slime = 7;
/** A Campaign with a G.O.D. and two Players, ann and bob, and a Session for each fight. */
export async function openTable(database: string) {
  process.env.DATABASE_URL = await createTestDatabase(database, loadEnvironment());
  const { db, pool } = await import("@/db");
  // A test that imports the site before this line would write into the ordinary database.
  const [{ name }] = (await pool.query("select current_database() as name")).rows;
  assert.ok(new URL(process.env.DATABASE_URL).pathname === "/" + name, "Import the site only after openTable.");
  const { executeCommand } = await import("@/features/tabletop-session/service");
  const { readActiveHealthInTransaction } = await import("@/features/active-state/active-health-service");
  const { current } = await import("@/features/tabletop-battle/records");
  const { authorize } = await import("@/features/tabletop-session/authority");
  const { withBattleRules } = await import("@/features/tabletop-battle/authority");
  const { list, inspectSource } = await import("@/features/tabletop-battle/source");
  const { viewBattle } = await import("@/features/tabletop-battle/read");

  const rows = async <T = Record<string, unknown>,>(text: string, values: unknown[] = []) => (await pool.query(text, values)).rows as T[];
  const insert = async (table: string, values: Record<string, unknown>) => (await rows<{ id: number }>(
    `insert into ${table} (${Object.keys(values)}) values (${Object.keys(values).map((_, i) => "$" + (i + 1))}) returning *`, Object.values(values)))[0].id;
  for (const [id, role] of [["god", "god"], ["ann", "player"], ["bob", "player"]] as const) {
    await rows(`insert into "user" (id, name, email, username, display_username) values ($1,$1,$2,$1,$1)`, [id, id + "@example.test"]);
    await insert("user_role", { user_id: id, role });
  }
  const campaign = await insert("campaign", { name: "Harbor", created_by_user_id: "god", attribute_points: 150, skill_points: 50, max_starting_skill: 25,
    points_to_unlock_next_tier: 25, max_points_in_skill: 100, starting_credit_amount: 100, currency_system: "Credits", fate_point_method: "Assigned", assigned_fate_points: 1 });
  for (const id of ["god", "ann", "bob"]) await insert("campaign_player", { campaign_id: campaign, user_id: id, is_npc_controller: id === "god" });
  await rows("update skill set is_system_canon=true, canon_marked_by_user_id='god', canon_marked_at=now() where created_by_user_id is null");
  await rows("update creatures set is_system_canon=true, canon_marked_by_user_id='god', canon_marked_at=now() where id=any($1)", [[horse, slime]]);
  await insert("campaign_creature_selection", { campaign_id: campaign });
  for (const id of [horse, slime]) await insert("campaign_creature", { campaign_id: campaign, creature_id: id });

  const table = {
    db, pool, rows, insert, campaign, session: 0, scene: 0, turn: 0, yard: undefined as Yard | undefined, field: undefined as Yard | undefined,
    async character(name: string, owner: string, attributes: Partial<Record<"STR" | "DEX" | "CON" | "INT" | "WIS" | "CHR", number>> = {}, npc = false) {
      const id = await insert("campaign_character", { campaign_id: campaign, player_user_id: owner, name, is_npc: npc, npc_build_mode: npc ? "simple" : null });
      await insert("campaign_character_profile", { character_id: id, race_id: human });
      for (const [key, value] of Object.entries({ STR: 25, DEX: 25, CON: 25, INT: 25, WIS: 25, CHR: 25, ...attributes }))
        await insert("campaign_character_attribute", { character_id: id, attribute_key: key, value });
      return id;
    },
    skill: async (name: string) => (await rows<{ id: number }>("select id from skill where name=$1 and created_by_user_id is null", [name]))[0].id,
    /** Someone of ann's who knows one Spell, and has its Sphere as their only one. Channeling decides how far they are: 10 is a Novice here, 20 a Master. */
    async caster(name: string, { channeling = 20, combatCasting = 0, sphere = "Fire", spell = "Scorching Ray" } = {}) {
      const id = await table.character(name, "ann"), learn = async (skill: string, points: number, parent: number | null = null) =>
        insert("campaign_character_skill_allocation", { character_id: id, skill_id: await table.skill(skill), points, parent_allocation_id: parent });
      await rows("update campaign_character_profile set base_magic_steps=4 where character_id=$1", [id]);
      await learn(spell, 25, await learn(sphere, 25, await learn("Spellcraft", 25)));
      await learn("Channeling", channeling);
      if (combatCasting) await learn("Combat Casting", combatCasting);
      return id;
    },
    /** A Session with one Scene that everyone named is in, ready for a fight without a map. */
    async open(...characters: number[]) {
      const turn = ++table.turn;
      table.field = undefined;
      for (const name of ["campaign_session_encounter", "campaign_session_scene", "campaign_session"]) await rows(`update ${name} set status='completed', completed_at=now() where status='active'`);
      const session = table.session = await insert("campaign_session", { campaign_id: campaign, title: "Session " + turn, sequence_number: turn, status: "active", started_at: new Date() });
      const scene = table.scene = await insert("campaign_session_scene", { campaign_id: campaign, session_id: session, title: "The yard", sequence_number: 1, status: "active", started_at: new Date() });
      for (const id of characters) {
        await insert("campaign_session_roster", { campaign_id: campaign, session_id: session, character_id: id });
        await insert("campaign_session_scene_member", { campaign_id: campaign, session_id: session, scene_id: scene, character_id: id });
      }
    },
    at: () => ({ campaign, session: table.session, scene: table.scene }),
    battle: async () => (await db.transaction(tx => current(tx, { ...table.at(), user: "god" })))!.data,
    order: async (order: Order, player?: { id: number; user: string }) => {
      const result = await executeCommand(player?.user ?? "god",
        { ...table.at(), player: player?.id, request: randomUUID(), action: { kind: "battle", token: (await db.transaction(tx => current(tx, { ...table.at(), user: "god" })))?.data.token, order } });
      await table.views();
      return result;
    },
    /** What the G.O.D. and each player see now. Loading a table only reads, so anything on the way that writes or locks fails here. */
    views: () => db.transaction(async tx => {
      const b = (await current(tx, { ...table.at(), user: "god" }))!.data, sight = b.field && { map: b.field.map, width: 40, visible: new Set(Array.from({ length: 1600 }, (_, i) => i)) };
      const seen = [await viewBattle(tx, await authorize(tx, { ...table.at(), user: "god" }, "owner"), undefined, sight)];
      for (const a of b.actors) if (a.player) seen.push(await viewBattle(tx, await authorize(tx, { ...table.at(), user: a.player, player: a.id }, "player"), a.id, sight));
      return seen;
    }, { isolationLevel: "repeatable read", accessMode: "read only" }),
    start: (...people: Entry[]) => table.order({ op: "start", title: "Fight " + table.turn, ...table.field && { map: table.field.map, pin: table.field.pin },
      people: people.map(who => ({ side: "neutral" as const, hidden: false, width: 1, height: 1, ...typeof who === "number" ? { character: who } : who })) }),
    /** Puts the open Scene on an empty map of 40 by 40 squares of 3 feet, with everyone where they are named. */
    async map(places: Record<number, { x: number; y: number }>) {
      const { createWorld } = await import("@/features/worlds/world-service"), { changePixelMap } = await import("@/features/worlds/pixel-map-service"), { emptyMap } = await import("@/features/map-rendering/map-document");
      if (!table.yard) {
        const world = await createWorld("god", { name: "The Yard", description: "", introduction: "", historicalOverview: "", tone: "primary", tagIds: [] }), map = randomUUID();
        await changePixelMap("god", world, { requestId: randomUUID(), mapId: map, name: "The Yard", description: "", geographyId: null, protected: false,
          action: "create", bodies: {}, document: emptyMap(randomUUID(), "tactical", 40, 40) });
        table.yard = { map, pin: 1 };
        await table.atlas({ op: "approve", expected: 0, confirm: true, settings: { world, map, revision: 1, entry: { x: 20, y: 20 }, sight: 32, floor: "open", camera: "follow", label: "The Yard" } });
      }
      table.field = table.yard;
      await table.atlas({ op: "bind", ...table.yard, expected: 0 });
      let expected = 1;
      for (const [id, at] of Object.entries(places)) await table.atlas({ op: "place", ...table.yard, expected: expected++, character: Number(id), at });
    },
    atlas: (operation: import("@/features/tabletop-map/model").MapOperation) => executeCommand("god", { ...table.at(), request: randomUUID(), action: { kind: "atlas", operation } }),
    hazard: async (order: import("@/features/tabletop-environment/hazard-model").Order) => executeCommand("god", { ...table.at(), request: randomUUID(), action: { kind: "hazard", order } }),
    seen: <T,>(look: (tx: Tx, c: Context, b: Battle) => Promise<T>) => db.transaction(async tx => {
      const c = await authorize(tx, { ...table.at(), user: "god" }, "owner");
      const b = (await current(tx, c))!.data;
      return withBattleRules(tx, c, b, () => look(tx, c, b));
    }),
    /** The Creature's first close attack, ready to choose. */
    strike: (actor: number, target: number) => table.seen(async (tx, c, b) => {
      const source = (await list(tx, c, b, actor)).options.find(o => o.kind === "creature-attack" && !o.unavailable && o.rangeMode !== "ranged")!;
      const use = { key: source.key, target, mode: source.rangeMode === "hybrid" ? "melee" as const : undefined, distance: 1, ...source.position ? { position: "Close enough to kick" } : {} };
      const { review } = await inspectSource(tx, c, b, actor, use);
      return { op: "choose" as const, actor, pick: { source: "authored" as const, use: { ...use, review: review.review } } };
    }),
    /** Ann chooses a Spell of her Character, by the end of its name, with one target for each part that isn't an area. It gives back what she was shown first. */
    async cast(actor: number, name: string, target: number, more: Partial<Parameters<typeof inspectSource>[4]> = {}) {
      const { use, review } = await table.seen(async (tx, c, b) => {
        const { groups } = await import("@/features/tabletop-battle/magic"), { key, ref } = (await list(tx, c, b, actor)).options.find(option => option.kind === "spell" && option.name.endsWith(name))!;
        const spell = (await groups(tx, actor, "ann", ref)).groups.filter(group => !group.area).map(({ self }) => [self ? actor : target]), use = { key, target: spell[0]?.[0] ?? actor, spell, distance: 1, ...more } as Parameters<typeof inspectSource>[4];
        return { use, review: (await inspectSource(tx, c, b, actor, use)).review };
      });
      await table.order({ op: "choose", actor, pick: { source: "authored", use: { ...use, review: review.review } } }, { id: actor, user: "ann" });
      return review;
    },
    /** Lets time pass until what someone began has landed. The one it's aimed at does nothing about it, and without a map is the only one in its area. */
    async land(actor: number, target: number) {
      const { landingAreas, ordinary } = await import("@/features/tabletop-battle/state"), { windows } = await import("@/features/tabletop-battle/response");
      for (let i = 0; i < 40; i++) {
        const b = await table.battle(), span = b.engine.pendingActions.find(a => a.actorCharacterId === actor && b.work.some(w => w.id === a.id && !w.settled)), idle = ordinary(b)[0];
        const window = (await table.seen((tx, c, b) => windows(tx, b, c)))[0];
        if (span?.status === "completed") {
          const areas = b.field ? [] : b.work.flatMap(w => !w.plan && !w.settled && landingAreas(b, w).length ? [{ work: w.id, groups: landingAreas(b, w).map(() => [target]) }] : []);
          await table.order({ op: "resolve", ...areas.length && { areas } });
          const work = (await table.battle()).work.find(w => w.id === span.id)!;
          if (work.plan && !work.settled) await table.order({ op: "ruleEffect", work: work.id, decision: "approve", reason: "It lands" });
          return;
        }
        if (window) await table.order({ op: "respond", actor: target, opportunity: window.id, choice: "decline" });
        else if (idle) {
          const { player } = b.actors.find(a => a.id === idle)!;
          await table.order({ op: "choose", actor: idle, pick: { source: "hold" } }, player ? { id: idle, user: player } : undefined);
        } else await table.order({ op: "step" });
      }
      assert.fail("It never lands.");
    },
    /** Time passes until what someone began has landed. Those who are named answer with what begins like this, and everyone else does nothing. It gives back who could answer, and with what. */
    async lands(actor: number, answers: Record<number, string> = {}) {
      const { ordinary } = await import("@/features/tabletop-battle/state"), { prepareResponses, windows } = await import("@/features/tabletop-battle/response"), could: Record<number, string[]> = {};
      const by = async (id: number) => { const user = (await table.battle()).actors.find(a => a.id === id)!.player; return user ? { id, user } : undefined; };
      for (let i = 0; i < 60; i++) {
        const b = await table.battle(), work = b.work.findLast(w => w.actor === actor)!, idle = ordinary(b)[0];
        const window = (await table.seen((tx, c, b) => windows(tx, b, c)))[0];
        // Whoever only stands by could step in, and here nobody does.
        if (window?.requiresReview) await table.order({ op: "awareness", opportunity: window.id, allow: false, reason: "Too far away" });
        else if (window) {
          const id = window.responder, { choices } = await table.seen((tx, c, b) => prepareResponses(tx, c, b, window)), choice = choices.find(c => c.label.startsWith(answers[id] ?? "No defense"));
          could[id] = choices.map(c => c.label); assert.ok(choice, answers[id] + " is not among " + could[id].join(", "));
          await table.order({ op: "respond", actor: id, opportunity: window.id, choice: choice.key }, await by(id));
        } else if (b.engine.pendingActions.find(a => a.id === work.id)?.status === "completed") {
          await table.order({ op: "resolve" });
          const now = (await table.battle()).work.find(w => w.id === work.id);
          // After a critical failure the G.O.D. says how it goes on.
          for (const reaction of now?.defense ?? []) await table.order({ op: "ruleDefense", work: work.id, reaction, success: false, reason: "It goes on" });
          // A good Block costs the attacker more Initiative first.
          if (now && !now.plan && !now.settled) continue;
          if (now?.plan && !now.settled) await table.order({ op: "ruleEffect", work: work.id, decision: "approve", reason: "It lands" });
          return could;
        } else if (idle) await table.order({ op: "choose", actor: idle, pick: { source: "hold" } }, await by(idle)); else await table.order({ op: "step" });
      }
      assert.fail("It never lands.");
    },
    health: (id: number) => db.transaction(tx => readActiveHealthInTransaction(tx, id, "race")),
    log: async () => (await rows<{ summary: string }>("select e->>'summary' summary from tabletop_map_state m, jsonb_array_elements(m.details->'events') e where m.session_id=$1 and m.subject like 'scene:combat-log:%' order by m.id", [table.session])).map(row => row.summary),
    headOf: async (id: number) => (await table.health(id)).anatomy.pools.find(p => p.name === "Head")!,
  };
  return table;
}
/** What someone without a weapon may answer an attack from beside them with. */
export const defenses = (suffix = "") => ["No defense", "Dodge", "Block · bare hand", "Parry · bare hand", "Block · leg", "Parry · leg"].map(label => label + suffix);
export const who = (b: Battle, name: string) => b.actors.find(a => a.name.startsWith(name))!;
export const initiative = (b: Battle, id: number) => b.engine.participants.find(p => p.characterId === id)!;

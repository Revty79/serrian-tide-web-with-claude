import "server-only";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { campaign, campaignAllowedSystem, campaignDerivedCurrency, campaignSkillExclusion } from "@/db/campaign-schema";
import { creature } from "@/db/creature-schema";
import { item } from "@/db/item-schema";
import { race } from "@/db/race-schema";
import { skill } from "@/db/skill-schema";
import { campaignAllowedRace, campaignInventoryItem, campaignInventoryTag, campaignRace } from "@/db/realm-schema";
import { worldContent, worldContentMoment, worldLibrary } from "@/db/world-library-schema";
import { worldContinuityRecord, worldSourceBlob } from "@/db/world-continuity-schema";
import { worldShopOffering } from "@/db/world-town-commerce-schema";
import { readCreatureSelection } from "@/features/campaigns/campaign-creature-service";
import { catalogReadWhere, assertNewCatalogReferences } from "@/features/catalog-visibility/catalog-access";
import { loadCampaignCatalogReferences } from "@/features/catalog-visibility/campaign-catalog-service";
import { loadRecursiveSkillLibrary } from "@/features/skills/recursive-skill-library-service";
import { effectiveHistory, selectedTimeline } from "@/features/worlds/history-version-service";
import { entryDraftSchema, type EntryRecord } from "@/features/worlds/history";
import { hasWorldScope } from "@/features/worlds/world-permissions";
import { WorldError } from "@/features/worlds/world-errors";
import type { WorldTransaction } from "@/features/worlds/world-access-service";
import { assertWorldUsage } from "@/features/worlds/world-usage-service";
import { changeHistoryInTransaction, getWorld, primaryHistoryRows, worldReadAccess, worldWriteTransaction } from "@/features/worlds/world-service";
import { z } from "zod";
import { passOnWorldRecords } from "../store/creations";
import { type ContentKind, type ContentRecord, existsIn, type Moment, MOMENTS, type MomentKind, SYSTEMS, type WorldFill, type WorldLists, worldListsSchema } from "./library";

type Reader = WorldTransaction | typeof db;
const roots = { race: { table: race, name: race.name, note: race.size }, creature: { table: creature, name: creature.canonicalName, note: creature.family }, item: { table: item, name: item.name, note: item.category } } as const;
type RootKind = keyof typeof roots;
const KINDS: RootKind[] = ["race", "creature", "item"];
const listOf = { race: "races", creature: "creatures", item: "items" } as const;
/** A World's lists follow the same rule as a Campaign's: the shared library and the creator's own records. */
const asCreator = (userId: string) => ({ userId, roles: ["god" as const] });

async function storedLists(tx: Reader, worldId: string) {
  const [head] = await tx.select().from(worldLibrary).where(eq(worldLibrary.worldId, worldId));
  if (!head) return null;
  const rows = await tx.select().from(worldContent).where(eq(worldContent.worldId, worldId));
  const of = (kind: ContentKind) => rows.filter(row => row.kind === kind).map(row => row.recordId);
  const lists: WorldLists = {
    races: of("race").map(Number), playableRaces: rows.filter(row => row.playable).map(row => Number(row.recordId)), creatures: of("creature").map(Number), items: of("item").map(Number),
    systems: SYSTEMS.filter(system => of("system").includes(system)), itemTags: head.itemTags, skillExclusions: head.skillExclusions, currency: head.currency,
  };
  return { lists, revision: head.revision };
}
async function momentsOf(tx: Reader, worldId: string, entries: readonly EntryRecord[]) {
  const byId = new Map(entries.map(entry => [entry.id, entry])), result = new Map<string, Moment[]>();
  for (const row of await tx.select().from(worldContentMoment).where(eq(worldContentMoment.worldId, worldId)).orderBy(worldContentMoment.id)) {
    const entry = byId.get(row.entryId);
    // An entry this reader or this timeline doesn't have simply isn't shown.
    if (!entry) continue;
    const key = `${row.kind}:${row.recordId}`;
    result.set(key, [...(result.get(key) ?? []), { id: row.id, what: row.what, entry: { id: entry.id, title: entry.title, time: entry.time, narrative: entry.narrative, archived: entry.archived } }]);
  }
  return result;
}
async function named(tx: Reader, userId: string, kind: RootKind, ids: readonly number[], onlyActive = false) {
  if (!ids.length) return [];
  const { table, name, note } = roots[kind];
  return tx.select({ id: table.id, name, note }).from(table).where(and(inArray(table.id, [...ids]), catalogReadWhere(table, asCreator(userId)), onlyActive ? isNull(table.archivedAt) : undefined));
}

export type LibraryView = { records: ContentRecord[]; lists: WorldLists | null; revision: number; hidden: number };
/** What exists here, with the dates this timeline gives it. Names outside the reader's own library stay private. */
export async function readWorldLibrary(userId: string, worldId: string, timelineId: string | null, review = false, ordinary = false): Promise<LibraryView> {
  const parent = await worldReadAccess(userId, worldId, review, "peoples"), mayReadHistory = hasWorldScope(parent.permission, "history");
  const stored = await storedLists(db, worldId);
  if (!stored) return { records: [], lists: null, revision: 0, hidden: 0 };
  const entries = mayReadHistory ? (await getWorld(userId, worldId, review, timelineId, ordinary)).entries : [], moments = await momentsOf(db, worldId, entries);
  const records: ContentRecord[] = [], playable = new Set(stored.lists.playableRaces);
  let hidden = 0;
  for (const kind of KINDS) {
    const ids = stored.lists[listOf[kind]], found = await named(db, review ? parent.ownerId : userId, kind, ids);
    hidden += ids.length - found.length;
    records.push(...found.map(row => ({ kind, recordId: String(row.id), name: row.name, note: row.note ?? "", playable: kind === "race" && playable.has(row.id), moments: moments.get(`${kind}:${row.id}`) ?? [] })));
  }
  records.push(...stored.lists.systems.map(system => ({ kind: "system" as const, recordId: system, name: system, note: "", playable: false, moments: moments.get(`system:${system}`) ?? [] })));
  records.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" }));
  return { records, lists: parent.permission.role === "owner" || parent.permission.role === "editor" ? stored.lists : null, revision: stored.revision, hidden };
}

/** What one History entry is about. */
export async function entryRecords(userId: string, worldId: string, entryId: string, review = false) {
  const parent = await worldReadAccess(userId, worldId, review, "peoples"), found = await db.select().from(worldContentMoment).where(and(eq(worldContentMoment.worldId, worldId), eq(worldContentMoment.entryId, entryId))).orderBy(worldContentMoment.id);
  const names = new Map(found.filter(row => row.kind === "system").map(row => [`system:${row.recordId}`, row.recordId]));
  for (const kind of KINDS) for (const row of await named(db, review ? parent.ownerId : userId, kind, found.filter(entry => entry.kind === kind).map(entry => Number(entry.recordId)))) names.set(`${kind}:${row.id}`, row.name);
  return { records: found.flatMap(row => { const name = names.get(`${row.kind}:${row.recordId}`); return name ? [{ id: row.id, kind: row.kind, name, what: row.what }] : []; }) };
}

/** Everything the editor can choose from, and the Campaigns whose lists can be copied in. */
export async function libraryChoices(userId: string, worldId: string) {
  const parent = await worldReadAccess(userId, worldId, false, "peoples");
  if (parent.permission.role === "viewer") throw new WorldError("This World access is read-only.", 403);
  const campaigns = await db.select({ id: campaign.id, name: campaign.name }).from(campaign).where(and(eq(campaign.createdByUserId, userId), isNull(campaign.archivedAt))).orderBy(campaign.name);
  return { references: await loadCampaignCatalogReferences(userId), campaigns, shopItems: await shopItems(db, userId, worldId) };
}
async function shopItems(tx: Reader, userId: string, worldId: string) {
  const sold = await tx.selectDistinct({ id: worldShopOffering.itemId }).from(worldShopOffering).where(eq(worldShopOffering.worldId, worldId));
  return (await named(tx, userId, "item", sold.map(row => row.id), true)).map(row => row.id);
}
/** The lists of a Campaign the member runs, to start a World's list from. */
export async function campaignLists(userId: string, campaignId: number): Promise<WorldLists> {
  return db.transaction(async tx => {
    const [owned] = await tx.select().from(campaign).where(and(eq(campaign.id, campaignId), eq(campaign.createdByUserId, userId)));
    if (!owned) throw new WorldError("Choose one of your own Campaigns.", 404);
    const pick = async (kind: RootKind, ids: number[]) => (await named(tx, userId, kind, ids, true)).map(row => row.id);
    const races = await pick("race", (await tx.select({ id: campaignRace.raceId }).from(campaignRace).where(eq(campaignRace.campaignId, campaignId))).map(row => row.id));
    const playable = (await tx.select({ id: campaignAllowedRace.raceId }).from(campaignAllowedRace).where(eq(campaignAllowedRace.campaignId, campaignId))).map(row => row.id);
    const currencies = await tx.select({ name: campaignDerivedCurrency.name, description: campaignDerivedCurrency.description, creditsPerUnit: campaignDerivedCurrency.creditsPerUnit }).from(campaignDerivedCurrency).where(eq(campaignDerivedCurrency.campaignId, campaignId)).orderBy(campaignDerivedCurrency.sortOrder);
    return {
      races, playableRaces: playable.filter(id => races.includes(id)),
      creatures: await pick("creature", (await readCreatureSelection(tx, campaignId))?.ids ?? []),
      items: await pick("item", (await tx.select({ id: campaignInventoryItem.itemId }).from(campaignInventoryItem).where(eq(campaignInventoryItem.campaignId, campaignId))).map(row => row.id)),
      itemTags: (await tx.select({ id: campaignInventoryTag.tagId }).from(campaignInventoryTag).where(eq(campaignInventoryTag.campaignId, campaignId))).map(row => row.id),
      systems: (await tx.select({ system: campaignAllowedSystem.system }).from(campaignAllowedSystem).where(eq(campaignAllowedSystem.campaignId, campaignId)).orderBy(campaignAllowedSystem.sortOrder)).map(row => row.system),
      skillExclusions: await tx.select({ skillId: campaignSkillExclusion.skillId, pathKey: campaignSkillExclusion.pathKey }).from(campaignSkillExclusion).where(eq(campaignSkillExclusion.campaignId, campaignId)),
      currency: { system: owned.currencySystem, currencies: owned.currencySystem === "Derived Currency" ? currencies.map(row => ({ ...row, creditsPerUnit: Number(row.creditsPerUnit) })) : [] },
    };
  });
}

const commandSchema = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("save"), revision: z.number().int().nonnegative(), lists: worldListsSchema }),
  z.strictObject({ action: z.literal("date"), kind: z.enum(["race", "creature", "item", "system"]), recordId: z.string().max(60), what: z.enum(Object.keys(MOMENTS) as [MomentKind, ...MomentKind[]]), timelineId: z.uuid(), entryId: z.uuid().optional(), draft: entryDraftSchema.optional() }),
  z.strictObject({ action: z.literal("undate"), id: z.number().int().positive() }),
]);
export async function changeWorldLibrary(userId: string, worldId: string, input: unknown) {
  const command = commandSchema.parse(input);
  if (command.action === "save") return worldWriteTransaction(userId, worldId, async tx => {
    const saved = await saveLists(tx, userId, worldId, command.revision, command.lists);
    await passOnWorldRecords(tx, worldId);
    return saved;
  }, "peoples");
  return worldWriteTransaction(userId, worldId, async tx => {
    if (command.action === "undate") {
      // The History entry stays. Only its connection to this record goes.
      const gone = await tx.delete(worldContentMoment).where(and(eq(worldContentMoment.id, command.id), eq(worldContentMoment.worldId, worldId))).returning();
      if (!gone.length) throw new WorldError("That date was already removed.", 409);
      return {};
    }
    const { kind, recordId, what, timelineId } = command, record = { worldId, kind, recordId };
    const [present] = await tx.select().from(worldContent).where(and(eq(worldContent.worldId, worldId), eq(worldContent.kind, kind), eq(worldContent.recordId, recordId)));
    if (!present) throw new WorldError("Add this to the World’s list before giving it a date.", 409);
    let entryId = command.entryId;
    if (command.draft) entryId = await changeHistoryInTransaction(tx, userId, worldId, { timelineId, entity: "entry", action: "save", draft: { ...command.draft, eventType: command.draft.eventType || (what === "other" ? "" : MOMENTS[what]) } });
    else if (!entryId || !(await timelineEntries(tx, worldId, timelineId, false)).some(entry => entry.id === entryId)) throw new WorldError("Choose a History entry on this timeline.", 400);
    await tx.insert(worldContentMoment).values({ ...record, entryId, what }).onConflictDoUpdate({ target: [worldContentMoment.worldId, worldContentMoment.kind, worldContentMoment.recordId, worldContentMoment.entryId], set: { what } });
    return { entryId };
  }, ["peoples", "history"]);
}
async function saveLists(tx: WorldTransaction, userId: string, worldId: string, revision: number, lists: WorldLists) {
  const before = await storedLists(tx, worldId);
  if ((before?.revision ?? 0) !== revision) throw new WorldError("This list was changed somewhere else. Reload it before saving. Your choices are still here.", 409);
  for (const kind of KINDS) {
    try { await assertNewCatalogReferences(tx, asCreator(userId), kind, lists[listOf[kind]], before?.lists[listOf[kind]] ?? []); }
    catch { throw new WorldError(`One of these ${{ race: "Races", creature: "Creatures", item: "items" }[kind]} is no longer in your library. Reload the list and choose again.`, 409); }
  }
  const head = { itemTags: lists.itemTags, skillExclusions: lists.skillExclusions, currency: lists.currency };
  await tx.insert(worldLibrary).values({ worldId, ...head }).onConflictDoUpdate({ target: worldLibrary.worldId, set: { ...head, revision: revision + 1, updatedAt: sql`now()` } });
  const playable = new Set(lists.playableRaces);
  const wanted = [...KINDS.flatMap(kind => lists[listOf[kind]].map(id => ({ worldId, kind: kind as ContentKind, recordId: String(id), playable: kind === "race" && playable.has(id) }))), ...lists.systems.map(system => ({ worldId, kind: "system" as const, recordId: system as string, playable: false }))];
  // Only what really changed is touched, so the dates of everything that stays are kept.
  const keep = new Set(wanted.map(row => `${row.kind}:${row.recordId}`)), rows = await tx.select().from(worldContent).where(eq(worldContent.worldId, worldId));
  for (const kind of [...KINDS, "system"] as const) {
    const gone = rows.filter(row => row.kind === kind && !keep.has(`${kind}:${row.recordId}`)).map(row => row.recordId);
    if (gone.length) await tx.delete(worldContent).where(and(eq(worldContent.worldId, worldId), eq(worldContent.kind, kind), inArray(worldContent.recordId, gone)));
  }
  for (let from = 0; from < wanted.length; from += 1000) await tx.insert(worldContent).values(wanted.slice(from, from + 1000)).onConflictDoUpdate({ target: [worldContent.worldId, worldContent.kind, worldContent.recordId], set: { playable: sql`excluded.playable` } });
  return { revision: before ? revision + 1 : 1 };
}

async function timelineEntries(tx: WorldTransaction, worldId: string, timelineId: string | null, ordinary: boolean) {
  const timeline = await selectedTimeline(tx, worldId, timelineId);
  return (timeline.primary && !ordinary ? await primaryHistoryRows(tx, worldId, timeline.id) : await effectiveHistory(tx, worldId, timeline, ordinary)).entries;
}
/** A blocked Skill path that has since changed, or that this member can't see, would stop the Campaign from saving. */
async function validExclusions(tx: Reader, userId: string, exclusions: WorldLists["skillExclusions"]) {
  if (!exclusions.length) return [];
  const paths = new Map((await loadRecursiveSkillLibrary(tx, catalogReadWhere(skill, asCreator(userId)))).paths.map(path => [path.key, path]));
  return exclusions.filter(row => paths.get(row.pathKey)?.endpointSkillId === row.skillId);
}
/** The lists a new Campaign starts with: what this member may use, and what is there in the starting year. */
export async function worldFill(userId: string, worldId: string, timelineId: string | null, year: number | null): Promise<WorldFill> {
  return db.transaction(async tx => {
    const { source } = await assertWorldUsage(tx, userId, worldId), stored = await storedLists(tx, worldId);
    const listed = { races: !!stored?.lists.races.length, creatures: !!stored?.lists.creatures.length, items: !!stored?.lists.items.length, systems: !!stored?.lists.systems.length };
    if (!stored) return { lists: null, listed, notYet: 0 };
    const moments = year === null ? new Map<string, Moment[]>() : await momentsOf(tx, worldId, await timelineEntries(tx, worldId, timelineId, source !== "owner"));
    let notYet = 0;
    const there = (kind: ContentKind, id: number | string) => { const present = year === null || existsIn(year, moments.get(`${kind}:${id}`) ?? []); if (!present) notYet += 1; return present; };
    const usable = async (kind: RootKind) => (await named(tx, userId, kind, stored.lists[listOf[kind]], true)).map(row => row.id).filter(id => there(kind, id));
    const races = await usable("race");
    return { lists: { ...stored.lists, races, playableRaces: stored.lists.playableRaces.filter(id => races.includes(id)), creatures: await usable("creature"), items: await usable("item"), systems: stored.lists.systems.filter(system => there("system", system)), skillExclusions: await validExclusions(tx, userId, stored.lists.skillExclusions) }, listed, notYet };
  });
}

/** A Campaign's independent World keeps the list and the dates, connected to its own copies of the History entries. */
export async function copyWorldLibrary(tx: WorldTransaction, userId: string, sourceWorldId: string, worldId: string, contextId: string) {
  const [head] = await tx.select().from(worldLibrary).where(eq(worldLibrary.worldId, sourceWorldId));
  if (!head) return;
  await tx.insert(worldLibrary).values({ ...head, worldId, revision: 1, updatedAt: new Date() });
  // Private records of another creator stay with them. Everything this member can use comes along.
  const rows = await tx.select().from(worldContent).where(eq(worldContent.worldId, sourceWorldId)), usable = new Set<string>();
  for (const kind of KINDS) for (const row of await named(tx, userId, kind, rows.filter(entry => entry.kind === kind).map(entry => Number(entry.recordId)))) usable.add(`${kind}:${row.id}`);
  const kept = rows.filter(row => row.kind === "system" || usable.has(`${row.kind}:${row.recordId}`)).map(row => ({ ...row, worldId })), keys = new Set(kept.map(row => `${row.kind}:${row.recordId}`));
  for (let from = 0; from < kept.length; from += 1000) await tx.insert(worldContent).values(kept.slice(from, from + 1000));
  const copies = await tx.select({ source: worldSourceBlob.payload, local: worldContinuityRecord.localKey }).from(worldContinuityRecord).innerJoin(worldSourceBlob, eq(worldSourceBlob.hash, worldContinuityRecord.sourceHash))
    .where(and(eq(worldContinuityRecord.contextId, contextId), inArray(worldContinuityRecord.tableName, ["world_historical_entry", "world_history_head"])));
  // An entry written only in an alternate timeline is known by its head instead.
  const local = new Map(copies.map(row => [String(row.source.id ?? row.source.entity_id), String(row.local.id ?? row.local.entity_id)]));
  const moments = (await tx.select().from(worldContentMoment).where(eq(worldContentMoment.worldId, sourceWorldId))).flatMap(({ kind, recordId, what, entryId }) => local.has(entryId) && keys.has(`${kind}:${recordId}`) ? [{ worldId, kind, recordId, what, entryId: local.get(entryId)! }] : []);
  if (moments.length) await tx.insert(worldContentMoment).values(moments);
}

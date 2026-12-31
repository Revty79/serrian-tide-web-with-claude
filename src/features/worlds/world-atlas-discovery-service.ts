import { worldScopeAllowed,worldOrdinaryContent } from "./world-access-service";
import {worldCampaignAssociations} from "./campaign-association-service";
import "server-only";
import { and, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { worldGeography } from "@/db/world-geography-schema";
import { worldSettlementProfile } from "@/db/world-town-schema";
import { worldShopLocation, worldTownPlace, worldShop } from "@/db/world-town-commerce-schema";
import { WorldError, worldReadAccess } from "./world-service";
import { selectedTimeline, type HistoryTx } from "./history-version-service";
import { getPeople } from "./peoples-service";
import { historyEntry } from "./history-index-service";
import { milestoneLinks } from "./milestone-service";
import { getWorldLinks } from "./linking-service";
import { loreWorkspaceTab } from "./peoples";
import type { EntryRecord } from "./history";
import { worldContextUrl, type WorldAtlasContext } from "./world-atlas-context";
import { stablePixelMap } from "./pixel-map-appearances";
import { associationAtYear, associationPeriodAtYear, worldAtlasDiscoverySchema, type AssociationCoverage, type WorldAtlasDiscovery, type WorldsRecordLink } from "./world-atlas-discovery";

const missing = () => new WorldError("This World record or saved map relationship is unavailable in the selected timeline.", 404);
const bounded = <T,>(rows: T[], limit: number, label: string) => {
  if (rows.length > limit) throw new WorldError(`This ${label} exceeds its bounded discovery window. Narrow the selection; saved records remain intact.`, 413);
  return rows;
};
type PlaceAccount = { id: string; relationship: string; coverage: AssociationCoverage; branchId?: string; shopId?: string };

async function pixelGeographyMaps(tx: HistoryTx, context: WorldAtlasContext, accounts: PlaceAccount[]) {
  const ids = [...new Set(accounts.filter(account => !account.branchId).map(account => account.id))];
  const branchIds = [...new Set(accounts.flatMap(account => account.branchId ? [account.branchId] : []))];
  if ((!ids.length && !branchIds.length) || context.year !== undefined || context.review ||
      worldOrdinaryContent(context.worldId, context.ordinary) || !worldScopeAllowed(context.worldId, "atlas")) return [];
  const capabilities = (await tx.execute<{ maps: boolean; appearances: boolean; structures: boolean }>(
    sql`select to_regclass('public.world_pixel_map') is not null maps,
       to_regclass('public.world_pixel_appearance') is not null appearances,
       to_regclass('public.world_pixel_structure_use') is not null structures`
  )).rows[0];
  if (!capabilities?.maps) return [];
  const requested = sql`any(${sql.param(ids)}::text[])`;
  const candidates = (await tx.execute<{ id: string; name: string; linkedMap: boolean }>(sql`
    select m.id,m.name,coalesce(m.geography_id=${requested},false) "linkedMap"
    from world_pixel_map m
    where m.world_id=${context.worldId} and m.archived_at is null
      ${capabilities.appearances ? sql`and ${stablePixelMap()}` : sql``}
      and (m.geography_id=${requested} or exists (
        select 1 from jsonb_array_elements(coalesce(m.document->'geography','[]'::jsonb)) feature
        where feature->>'geographyId'=${requested}
      ) ${capabilities.structures ? sql`or exists (
        select 1 from world_pixel_structure_use structure
        where structure.map_id=m.id and structure.revision=m.revision and structure.world_id=m.world_id
          and (structure.town_id=${requested} or structure.place_id=${requested} or structure.geography_id=${requested}
            ${branchIds.length ? sql`or exists (
              select 1 from world_shop_location branch
              where branch.id=any(${sql.param(branchIds)}::text[]) and branch.world_id=structure.world_id
                and branch.shop_id=structure.shop_id and branch.town_id=structure.town_id
                and branch.removed_at is null
                and (branch.place_id is null or structure.place_id is null or branch.place_id=structure.place_id)
            )` : sql``})
      )` : sql``})
    order by m.name,m.id limit 65`
  )).rows;
  return bounded(candidates,64,"Atlas map selection").map(map => ({
    id: map.id, name: map.name, relationship: map.linkedMap ? "Saved map for this place" : "Linked through a saved feature or structure",
    href: worldContextUrl(context, { tab: "atlas", pixelMap: map.id, pixelMapExact: "1" })
  }));
}

async function pixelHistoryMaps(tx:HistoryTx,context:WorldAtlasContext,entry:EntryRecord){
  const {worldId,timelineId,year}=context;
  const versionId=entry.historyContext?.versionId;
  const coveredUntil=entry.historyContext?.coveredUntil;
  if(!versionId||entry.archived||associationAtYear(entry.time,year)==="outside"||context.review||
    (year!==undefined&&coveredUntil!=null&&year>coveredUntil)||
    worldOrdinaryContent(worldId,context.ordinary)||!worldScopeAllowed(worldId,"atlas")||!worldScopeAllowed(worldId,"appearances"))return [];
  const [capabilities]=(await tx.execute<{available:boolean}>(
    sql`select to_regclass('public.world_pixel_appearance') is not null available`,
  )).rows;
  if(!capabilities?.available)return [];
  // An appearance links a timeline's event identity. A retained earlier
  // account does not imply that its author had already linked this map.
  const rows=(await tx.execute<{id:string;name:string}>(sql`
    select map.id,map.name from world_pixel_appearance appearance
    join world_pixel_map map on map.id=appearance.map_id and map.world_id=appearance.world_id
    join world_pixel_map location on location.id=appearance.location_id and location.world_id=appearance.world_id
    join world_history_head head on head.world_id=appearance.world_id and head.timeline_id=appearance.timeline_id and head.entity_id=appearance.entry_id
    where appearance.world_id=${worldId} and appearance.timeline_id=${timelineId} and appearance.entry_id=${entry.id}
      and head.version_id=${versionId} and head.mode in ('authored','inherited','partial','interpretation')
      and map.archived_at is null and location.archived_at is null
    order by map.name,map.id limit 65
  `)).rows;
  return bounded(rows,64,"historical map selection").map(map=>({
    id:map.id,name:map.name,relationship:"Saved appearance linked to this historical account",
    href:worldContextUrl(context,{tab:"atlas",pixelMap:map.id,pixelMapExact:"1"}),
  }));
}

export async function discoverWorldAtlas(userId: string, worldId: string, input: unknown, options: { review?: boolean; ordinary?: boolean } = {}): Promise<WorldAtlasDiscovery> {
  const parsed = worldAtlasDiscoverySchema.parse(input);
  await worldReadAccess(userId, worldId, !!options.review,"shell");
  const context: WorldAtlasContext = { worldId, timelineId: parsed.timelineId, year: parsed.year, review: !!options.review, ordinary: !!options.ordinary };
  const subject = parsed.subject;
  const subjectScope=subject.kind==="region"?"atlas":["town","place","shop"].includes(subject.kind)?"settlements":subject.kind==="calendar"||subject.kind==="chronology"?"timekeeping":subject.kind==="campaign"?"campaigns":subject.kind==="history"?"history":undefined;
  if(subjectScope)await worldReadAccess(userId,worldId,!!options.review,subjectScope);
  let sourceName = "World context", accounts: PlaceAccount[] = [];
  let historySource:EntryRecord|undefined;
  const records: WorldsRecordLink[] = [];
  if (subject.kind === "lore") {
    const record = await getPeople(userId, worldId, context.timelineId, subject.id, context.review, context.ordinary, subject.versionId);
    if (["pending", "excluded"].includes(record.mode)) throw missing();
    sourceName = record.draft.name;
    accounts = record.geographies.flatMap(geography => [geography.geographyId, ...geography.destinationId ? [geography.destinationId] : []].map(id => ({ id, relationship: geography.relationshipType + (geography.account ? `: ${geography.account}` : ""), coverage: associationAtYear(geography.time, context.year),source:{kind:"lore" as const,id:record.id,versionId:record.versionId} })));
  } else if (subject.kind === "history") {
    const entry = await historyEntry(userId, worldId, context.timelineId, subject.id, context.review, context.ordinary, subject.versionId);
    historySource=entry;
    sourceName = entry.title;
    const links = await milestoneLinks(userId, worldId, context.timelineId, subject.id, context.review, context.ordinary,subject.versionId);
    const coverage = entry.historyContext?.coveredUntil !== null && entry.historyContext?.coveredUntil !== undefined && context.year !== undefined && context.year > entry.historyContext.coveredUntil ? "unknown" : associationAtYear(entry.time, context.year);
    accounts = links.links.filter(link => link.kind === "geography").map(link => ({ id: link.id, relationship: link.eventType, coverage,...entry.historyContext?{source:{kind:"history" as const,id:entry.id,versionId:entry.historyContext.versionId}}:{} }));
    // Event participants do not imply that every current residence was their
    // location during the event. Only explicit event-place links locate it.
  }
  if(subject.kind==="campaign"){
    if(context.ordinary)throw missing();
    const association=(await worldCampaignAssociations(userId,worldId,context.review)).contexts.find(item=>item.id===subject.id&&item.timelineId===context.timelineId&&item.available&&item.ownershipAvailable);
    if(!association)throw missing();sourceName=association.campaignName;
  }
  return db.transaction(async tx => {
    const timeline = await selectedTimeline(tx, worldId, context.timelineId);
    if (subject.kind === "region") {
      const [place] = await tx.select().from(worldGeography).where(and(eq(worldGeography.id, subject.id), eq(worldGeography.worldId, worldId),
        isNull(worldGeography.archivedAt)));
      if (!place || !["place","region","local area"].includes(place.context)) throw missing();
      sourceName = place.name;
      accounts = [{ id: place.id, relationship: "Saved region", coverage: context.year === undefined ? "current-reference" : "unknown" }];
    } else if (["town", "place", "shop"].includes(subject.kind) && "id" in subject) {
      const [place] = await tx.select().from(worldGeography).where(and(eq(worldGeography.id, subject.id), eq(worldGeography.worldId, worldId)));
      if (!place) throw missing(); sourceName = place.name;
      if (subject.kind === "shop") {
        const [shop] = await tx.select().from(worldShop).where(and(eq(worldShop.geographyId, subject.id), eq(worldShop.worldId, worldId))); if (!shop) throw missing();
        const branches = bounded(await tx.select().from(worldShopLocation).where(and(eq(worldShopLocation.worldId, worldId), eq(worldShopLocation.shopId, subject.id), subject.branchId ? eq(worldShopLocation.id, subject.branchId) : undefined, isNull(worldShopLocation.removedAt))).limit(101), 100, "Shop branch selection");
        accounts = branches.map(branch => ({ id: branch.placeId ?? branch.townId, branchId: branch.id, shopId: subject.id, relationship: "Saved Shop branch; its dated map appearance is independent of current commerce settings", coverage: context.year === undefined ? "current-reference" : "established" }));
      } else {
        const table = subject.kind === "town" ? worldSettlementProfile : worldTownPlace;
        const [identity] = await tx.select().from(table).where(and(eq(table.geographyId, subject.id), eq(table.worldId, worldId)));
        // Regional World geography is already a saved identity. It does not
        // require creating a Town/settlement wrapper to discover its boundaries.
        if (!identity&&!(subject.kind==="place"&&["place","region","local area"].includes(place.context))) throw missing();
        accounts = [{ id: subject.id, relationship: `Saved ${subject.kind} identity`, coverage: context.year === undefined ? "current-reference" : "established" }];
      }
    } else if (subject.kind === "calendar" || subject.kind === "chronology") {
      // Reuse the existing society-time bridge, including protected source
      // filtering. This is contextual navigation, not a physical calendar pin.
      const links = await getWorldLinks(userId, worldId, context.timelineId, context.review, context.ordinary);
      const choice = subject.kind === "calendar" ? links.choices.calendars.find(choice => choice.id === subject.id) : links.choices.dating.find(choice => choice.id === subject.id);
      if (!choice) throw missing(); sourceName = choice.name;
      for (const link of links.links.filter(link => !link.archived && link.mode !== "excluded" && link.draft.kind === "society-time" && (link.draft.calendarId === subject.id || link.draft.datingSystemId === subject.id))) records.push({ id: link.source.lore.id, kind: "lore", name: link.source.lore.name, relationship: link.draft.label, coverage: associationPeriodAtYear(link.draft.beginning, link.draft.ending, context.year), versionId: link.source.lore.versionId, associationId: link.id, associationVersionId: link.versionId, href: worldContextUrl(context, { tab: loreWorkspaceTab(link.source.lore.family), entity: link.source.lore.id, loreVersion: link.source.lore.versionId }) });
    }
    const eventMaps = historySource&&!timeline.archivedAt ? await pixelHistoryMaps(tx,context,historySource) : [];
    const currentMaps = timeline.primary && !timeline.archivedAt ? await pixelGeographyMaps(tx, context, accounts) : [];
    const pixelMaps = [...eventMaps,...currentMaps];
    return { worldId, timelineId: context.timelineId, year: context.year, sourceName, records: [...new Map(records.map(record => [`${record.kind}:${record.id}:${record.associationId ?? ""}:${record.versionId ?? ""}`, record])).values()], pixelMaps,
      explanation: context.ordinary ? "Atlas positions are unavailable in ordinary-knowledge views. Only authorized World relationships are shown." : subject.kind === "calendar" || subject.kind === "chronology" ? "This timekeeping record has no physical position. Saved society relationships provide contextual navigation." : subject.kind === "campaign" ? "A Campaign association supplies World, timeline and year context, not a geographic position." : !pixelMaps.length && !records.length ? "No geographic relationship or map representation is established here. Saved records remain available; no location has been inferred." : context.year === undefined ? "Current reference. These saved relationships do not assert historical coverage." : `Year ${context.year}. Unknown relationship or map coverage remains unknown; every link opens a separate view to preserve unfinished work.`,
    };
  }, { isolationLevel: "repeatable read", accessMode: "read only" });
}


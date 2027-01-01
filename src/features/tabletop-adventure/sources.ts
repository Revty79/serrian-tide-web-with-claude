import "server-only";
import { createHash } from "node:crypto";
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { item } from "@/db/item-schema";
import { campaignInventoryItem } from "@/db/realm-schema";
import { catalogVisibilityPredicate } from "@/features/catalog-visibility/catalog-query";
import type { Publication } from "@/features/tabletop-map/model";
import { loadPin } from "@/features/tabletop-map/records";
import { readPublished } from "@/features/tabletop-map/source";
import { listCreatureCatalogInTransaction } from "@/features/tabletop-operations/creature-spawn-service";
import { authorize, ensure, rows, type Context, type Tx } from "@/features/tabletop-session/authority";
import { newCard, newDraft, newScene, type Card, type Draft, type Encounter, type MapLink, type Scene } from "./model";

export const fingerprint = (value: unknown) => createHash("sha256").update(typeof value === "string" ? value : JSON.stringify(value)).digest("hex");
/** Handout artwork by its fingerprint. */
export type Pictures = Record<string, string>;

/** The Items and Creatures this Campaign allows. */
export async function definitions(tx: Tx, c: Context) {
  const items = await tx.select({ id: item.id, name: item.name }).from(item).innerJoin(campaignInventoryItem, eq(campaignInventoryItem.itemId, item.id))
    .where(and(eq(campaignInventoryItem.campaignId, c.campaign), isNull(item.archivedAt), catalogVisibilityPredicate(item, c.user, "canon-and-mine"))).orderBy(asc(item.name));
  const creatures = (await listCreatureCatalogInTransaction(tx, c.user, c.campaign)).map(({ id, name }) => ({ id, name }));
  return { items, creatures };
}

const readable = (tx: Tx, c: Context, pin: Publication) => readPublished(tx, c.campaign, pin).then(() => true, () => false);

/** Everything a Scene can link to: this Campaign's Items, Creatures and published maps. */
export async function choices(tx: Tx, c: Context) {
  const maps: MapLink[] = [];
  for (const { pin } of await rows<{ pin: Publication }>(tx, sql`select details as pin from tabletop_map_state
    where campaign_id=${c.campaign} and session_id is null and subject like 'publication:%' and details->>'active'='true' order by id`)) {
    const { map, world, revision, label } = pin;
    if (await readable(tx, c, pin)) maps.push({ map, world, revision, label });
  }
  return { ...await definitions(tx, c), maps };
}

/** The publication behind a map link, when this Campaign still offers exactly that version. */
export async function publicationOf(tx: Tx, c: Context, link: MapLink) {
  const pin = await loadPin(tx, c.campaign, link.map);
  if (pin?.data.active && pin.data.world === link.world && pin.data.revision === link.revision && await readable(tx, c, pin.data)) return pin.revision;
}

/** One thing from Prep that can be copied into an adventure. */
export type PrepEntry = {
  key: string; kind: "Scene" | "Encounter" | "Cast" | "Shop" | "Check" | "Material" | "Map"; title: string; body: string;
  /** The Scene and Encounter it belongs to. */
  scene?: number; encounter?: number;
  notes?: string; location?: string; type?: Encounter["type"]; card?: Card; map?: MapLink; reference?: string;
};

/**
 * What a G.O.D. wrote before play. Every query names its fields on purpose: a Character's sheet, who may see something,
 * notes from a Scene that was played, rolls, purchases and fights are never read here.
 */
export async function readPrep(tx: Tx, c: Context) {
  const entries: PrepEntry[] = [], pictures: Pictures = {}, { campaign, session } = c;
  for (const p of await rows<{ id: number; name: string }>(tx, sql`select id,name from campaign_character where campaign_id=${campaign} and is_npc and archived_at is null order by id`))
    entries.push({ kind: "Cast", key: "person" + p.id, title: p.name, body: "Only the name. It becomes a new role in the adventure." });
  for (const p of await rows<{ id: number; name: string; category: string; description: string }>(tx, sql`select id,name,category,description from shop where campaign_id=${campaign} and archived_at is null order by id`))
    entries.push({ kind: "Shop", key: "shop" + p.id, title: p.name, body: [p.category, p.description].filter(Boolean).join(" · ") });

  if (session) {
    await authorize(tx, { user: c.user, campaign, session }, "owner");
    for (const { map, ...s } of await rows<{ scene: number; title: string; location: string; body: string; notes: string; map: string | null }>(tx, sql`
      select s.id scene,s.title,s.location_label location,s.description body,case when s.status='planned' then s.god_notes else '' end notes,m.details->>'entry' map
      from campaign_session_scene s left join tabletop_map_state m on m.session_id=s.session_id and m.subject='scene:'||s.id
      where s.session_id=${session} order by s.sequence_number,s.id`)) {
      entries.push({ ...s, key: "scene" + s.scene, kind: "Scene" });
      const pin = map ? (await loadPin(tx, campaign, map))?.data : undefined;
      if (!pin) continue;
      const link = { map: pin.map, world: pin.world, revision: pin.revision, label: pin.label };
      if (await publicationOf(tx, c, link)) entries.push({ kind: "Map", key: "map" + s.scene, title: link.label, body: `Published version ${link.revision}`, map: link, scene: s.scene });
    }
    for (const e of await rows<{ encounter: number; scene: number; title: string; body: string; notes: string; type: Encounter["type"] }>(tx, sql`
      select id encounter,scene_id scene,title,description body,god_notes notes,encounter_type "type" from campaign_session_encounter
      where session_id=${session} and status='planned' order by scene_id,sequence_number,id`))
      entries.push({ ...e, key: "encounter" + e.encounter, kind: "Encounter" });
    for (const r of await rows<{ id: number; title: string; body: string; scene: number | null }>(tx, sql`
      select b.id,b.scene_id scene,b.purpose title,concat_ws(' · ',b.source_kind::text,coalesce(b.attribute_key,s.name),nullif(b.instructions,'')) body
      from campaign_session_called_check_batch b left join skill s on s.id=b.endpoint_skill_id
      where b.session_id=${session} and b.issued_by_user_id=${c.user} order by b.id`))
      entries.push({ kind: "Check", key: "check" + r.id, title: r.title, body: r.body, scene: r.scene ?? undefined });
  }

  type Material = Pick<Card, "kind" | "title" | "body" | "instructions" | "quantity" | "credits" | "experience" | "fame" | "quintessence">
    & { id: number; scene: number | null; encounter: number | null; creature: number | null; item: number | null; artwork: string | null };
  const materials = await rows<Material>(tx, sql`select id,kind,title,body,instructions,scene_id scene,artwork,
    (details->>'creature')::int creature,(details->>'item')::int item,(details->>'encounter')::int encounter,coalesce((details->>'quantity')::int,1) quantity,
    coalesce((details->>'credits')::int,0) credits,coalesce((details->>'experience')::int,0) experience,
    coalesce((details->>'fame')::int,0) fame,coalesce((details->>'quintessence')::int,0) quintessence
    from tabletop_preparation where campaign_id=${campaign} and (session_id is null or session_id=${session ?? null}) and actor=${c.user}
    and kind in ('handout','reward','group','reinforcement','note') and (kind<>'note' or jsonb_array_length(coalesce(details->'characters','[]'::jsonb))=0) order by id`);
  const allowed = materials.some(p => p.creature || p.item) ? await definitions(tx, c) : undefined;
  for (const { id, scene, encounter, creature, item: reward, artwork, ...written } of materials) {
    const reference = creature ? allowed?.creatures.find(x => x.id === creature)?.name : allowed?.items.find(x => x.id === reward)?.name;
    // A group of named Characters stays in its Campaign, and so does anything the Campaign no longer allows.
    if ((creature || reward) && !reference || !creature && (written.kind === "group" || written.kind === "reinforcement")) continue;
    const image = artwork ? fingerprint(artwork) : undefined;
    if (image) pictures[image] = artwork!;
    entries.push({ kind: "Material", key: "material" + id, title: written.title, body: written.body, scene: scene ?? undefined, encounter: encounter ?? undefined, reference,
      card: { ...written, id: "", image, creature: creature ?? undefined, item: reward ?? undefined } });
  }
  return { entries, pictures };
}

/** An adventure made of the chosen entries, with identities of its own. */
export function fromPrep(title: string, chosen: PrepEntry[]): Draft {
  const draft = newDraft(title), scenes = new Map<number, Scene>(), encounters = new Map<number, string>();
  for (const p of chosen) if (p.kind === "Scene") {
    const s = { ...newScene(p.title), description: p.body, location: p.location ?? "", notes: p.notes ?? "" };
    draft.scenes.push(s); scenes.set(p.scene!, s);
  }
  const sceneOf = (p: PrepEntry) => {
    const s = p.scene ? scenes.get(p.scene) : draft.scenes[0];
    ensure(s, `Choose the Scene of ${p.title} too. Anything without a Scene goes in the first one you choose.`);
    return s;
  };
  for (const p of chosen) if (p.kind === "Encounter") {
    const id = crypto.randomUUID();
    encounters.set(p.encounter!, id);
    sceneOf(p).encounters.push({ id, title: p.title, type: p.type!, description: p.body, notes: p.notes ?? "" });
  }
  for (const p of chosen) {
    if (p.kind === "Cast") draft.cast.push({ id: crypto.randomUUID(), name: p.title, role: "" });
    else if (p.map) sceneOf(p).map = p.map;
    else if (p.card) {
      const encounter = p.encounter ? encounters.get(p.encounter) : undefined;
      ensure(!p.encounter || encounter, `Choose the Encounter of ${p.title} too.`);
      sceneOf(p).cards.push({ ...p.card, id: crypto.randomUUID(), encounter });
    } else if (p.kind === "Shop" || p.kind === "Check") sceneOf(p).cards.push({ ...newCard(p.kind === "Shop" ? "shop" : "check", p.title), body: p.body });
  }
  draft.start = draft.scenes[0]?.id;
  return draft;
}

import "server-only";
import { sql } from "drizzle-orm";
import { campaignSession, campaignSessionEncounter, campaignSessionScene } from "@/db/tabletop-operations-schema";
import { normalizeEncounterMetadata } from "@/features/tabletop-operations/encounter-foundation";
import { prepareShopInTransaction } from "@/features/tabletop-operations/location-placement-service";
import { normalizeSceneMetadata } from "@/features/tabletop-operations/scene-foundation";
import { normalizeSessionMetadata } from "@/features/tabletop-operations/session-foundation";
import { ensure, one, rows, type Context, type Tx } from "@/features/tabletop-session/authority";
import { command } from "@/features/tabletop-session/commands";
import { opening } from "@/features/tabletop-session/launch";
import { saveMaterial } from "@/features/tabletop-session/materials";
import { review, type Draft } from "./model";
import { definitions, fingerprint, publicationOf, type Pictures } from "./sources";

export type Source = { id: string; revision: number; document: Draft };
type Named = { id: number; name: string };
/** What the plan's Scenes became in this Campaign, and who the G.O.D. chose for its roles and shops. */
export type Manifest = { scenes: Record<string, number>; matches: Record<string, string>; stamp: string };

/** Everything preparing this adventure would do here. The stamp changes with any of it, so what is confirmed is what was read. */
export async function plan(tx: Tx, c: Context, { id, revision, document }: Source) {
  const { blockers, notes } = review(document), uses: string[] = [], pins: Record<string, number> = {};
  const cards = document.scenes.flatMap(s => s.cards);
  const { name } = await one<{ name: string }>(tx, sql`select name from campaign where id=${c.campaign}`);
  const previous = await rows<{ session: number; title: string; revision: number }>(tx, sql`select i.session_id session,s.title,i.revision
    from tabletop_adventure_instance i join campaign_session s on s.id=i.session_id where i.campaign_id=${c.campaign} and i.adventure=${id} order by i.playthrough`);
  if (previous.length) notes.push("This Campaign already has a Session from this adventure. Another one is prepared separately.");
  else if ((await rows(tx, sql`select 1 from campaign_session where campaign_id=${c.campaign} and lower(title)=lower(${document.title}) limit 1`)).length)
    notes.push("A Session with this title already exists. It stays as it is.");

  const allowed = cards.some(entry => entry.creature || entry.item) ? await definitions(tx, c) : undefined;
  for (const s of document.scenes) {
    if (s.map) {
      const label = `${s.map.label}, version ${s.map.revision}`, pin = await publicationOf(tx, c, s.map);
      if (pin) { pins[s.id] = pin; uses.push(`${s.title}: ${label}`); }
      else blockers.push(`${s.title} needs the map ${label}. Publish it to this Campaign or choose another.`);
    }
    for (const entry of s.cards) {
      const found = entry.creature ? allowed?.creatures.find(x => x.id === entry.creature) : allowed?.items.find(x => x.id === entry.item);
      if (found) uses.push(`${entry.title}: ${entry.quantity} × ${found.name}`);
      else if (entry.creature || entry.item) blockers.push(`${entry.title} needs ${entry.item ? "an Item" : "a Creature"} this Campaign allows.`);
    }
  }
  const { next } = await one<{ next: number }>(tx, sql`select coalesce(max(playthrough),0)+1 "next" from tabletop_adventure_instance where campaign_id=${c.campaign} and adventure=${id}`);
  const shops = cards.filter(entry => entry.kind === "shop").map(entry => ({ id: entry.id, title: entry.title })), roles = document.cast.map(p => ({ id: p.id, title: p.name }));
  const preview = {
    name, previous, blockers, notes, uses, pins, playthrough: next, shops, roles,
    scenes: document.scenes.map(s => ({ title: s.title, opening: s.id === document.start, holds: [...s.encounters.map(e => e.title), ...s.cards.map(entry => entry.title)] })),
    localShops: shops.length ? await rows<Named>(tx, sql`select id,name from shop where campaign_id=${c.campaign} and archived_at is null order by name,id`) : [],
    localPeople: roles.length ? await rows<Named>(tx, sql`select id,name from campaign_character where campaign_id=${c.campaign} and is_npc and archived_at is null order by name,id`) : [],
  };
  return { ...preview, stamp: fingerprint([c.user, c.campaign, id, revision, preview]) };
}

/** Prepares one planned Session from the adventure. Nothing starts, and no one is added to it. */
export async function prepare(tx: Tx, c: Context, source: Source, pictures: Pictures, order: { request: string; stamp: string; again: boolean; links: Record<string, number> }) {
  const { id, revision, document } = source, { request, again, links } = order;
  const stamp = fingerprint([order.stamp, Object.entries(links).sort()]);
  const [done] = await rows<{ session: number; stamp: string; same: boolean }>(tx, sql`select session_id session,manifest->>'stamp' stamp,
    campaign_id=${c.campaign} and adventure=${id} and revision=${revision} same from tabletop_adventure_instance where request=${request}`);
  if (done) { ensure(done.same && done.stamp === stamp, "This was already confirmed with other choices. Review it again."); return done.session; }
  const result = await plan(tx, c, source);
  ensure(result.stamp === order.stamp && !result.blockers.length && (!result.previous.length || again), "Something in this Campaign changed. Review it again.");

  const { next } = await one<{ next: number }>(tx, sql`select coalesce(max(sequence_number),0)+1 "next" from campaign_session where campaign_id=${c.campaign}`);
  const [{ id: session }] = await tx.insert(campaignSession).values({ campaignId: c.campaign, ...normalizeSessionMetadata({
    title: document.title, sequenceNumber: next, plannedFor: null, godNotes: [document.introduction, document.notes, document.objectives, document.endings].filter(Boolean).join("\n\n") }) }).returning();
  const at = { ...c, session, status: "planned" as const };

  const matches: Record<string, string> = {}, opened = new Set<number>();
  for (const [key, chosen] of Object.entries(links)) {
    const shop = result.shops.some(entry => entry.id === key);
    const local = (shop ? result.localShops : result.roles.some(role => role.id === key) ? result.localPeople : []).find(x => x.id === chosen);
    ensure(local, "Choose a shop or an NPC of this Campaign.");
    matches[key] = local.name;
    if (shop && !opened.has(chosen)) { await prepareShopInTransaction(tx, session, chosen, c.user); opened.add(chosen); }
  }
  const scenes: Record<string, number> = {}, encounters: Record<string, number> = {};
  for (const [index, s] of document.scenes.entries()) {
    const [{ id: scene }] = await tx.insert(campaignSessionScene).values({ campaignId: c.campaign, sessionId: session, ...normalizeSceneMetadata({
      title: s.title, description: s.description, locationLabel: s.location, godNotes: s.notes, sequenceNumber: index + 1 }) }).returning();
    scenes[s.id] = scene;
    for (const [i, e] of s.encounters.entries()) {
      const [created] = await tx.insert(campaignSessionEncounter).values({ campaignId: c.campaign, sessionId: session, sceneId: scene, ...normalizeEncounterMetadata({
        title: e.title, encounterType: e.type, description: e.description, godNotes: e.notes, sequenceNumber: i + 1 }) }).returning();
      encounters[e.id] = created.id;
    }
    for (const { kind, image, encounter, ...entry } of s.cards) {
      // A check and a shop are reminders for the G.O.D., so they arrive as private notes.
      const material = command.parse({ ...entry, kind: "material", type: kind === "check" || kind === "shop" ? "note" : kind, encounter: encounter && encounters[encounter] });
      ensure(material.kind === "material");
      await saveMaterial(tx, { ...at, scene, sceneStatus: "planned" }, material, image && pictures[image]);
    }
  }
  await opening(tx, at, { kind: "opening", revision: 0, opening: scenes[document.start!] });
  const manifest: Manifest = { scenes, matches, stamp };
  await tx.execute(sql`insert into tabletop_adventure_instance(request,campaign_id,session_id,adventure,revision,playthrough,manifest,facts)
    values(${request},${c.campaign},${session},${id},${revision},${result.playthrough},${JSON.stringify(manifest)}::jsonb,${JSON.stringify(document.facts)}::jsonb)`);
  return session;
}

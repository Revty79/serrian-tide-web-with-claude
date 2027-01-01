import { z } from "zod";
import { ENCOUNTER_TYPES } from "@/features/tabletop-operations/encounter-foundation";

export const id = z.number().int().positive().max(2147483647);
const key = z.uuid(), line = z.string().trim().min(1).max(150), text = z.string().max(12000), amount = id.or(z.literal(0));

const map = z.strictObject({ map: key, world: key, revision: id, label: z.string().max(500) });
export const factSchema = z.strictObject({
  id: key, name: z.string().trim().min(1).max(80), value: z.union([z.boolean(), z.number().finite().safe(), z.string().max(500)]),
});
export const factsSchema = z.array(factSchema).max(150);
const role = z.strictObject({ id: key, name: line, role: text });
const encounter = z.strictObject({ id: key, title: line, type: z.enum(ENCOUNTER_TYPES), description: text, notes: text });
export const CARD_KINDS = ["handout", "check", "shop", "group", "reward", "reinforcement", "note"] as const;
const card = z.strictObject({
  id: key, kind: z.enum(CARD_KINDS), title: line, body: text, instructions: z.string().max(4000),
  creature: id.optional(), item: id.optional(), quantity: id.max(100), encounter: key.optional(),
  credits: amount, experience: amount, fame: amount, quintessence: amount,
  image: z.string().regex(/^[a-f0-9]{64}$/).optional(),
});
const scene = z.strictObject({
  id: key, title: line, chapter: z.string().max(120), optional: z.boolean(), location: z.string().max(500),
  description: text, notes: text, routes: z.array(key).max(150), people: z.array(key).max(150),
  map: map.optional(), encounters: z.array(encounter).max(80), cards: z.array(card).max(150),
});

/** What an adventure may hold: only what its author wrote. Nothing from play fits in it. */
export const documentSchema = z.strictObject({
  format: z.literal(1), title: line, introduction: text, description: text, notes: text, players: text, objectives: text, endings: text,
  start: key.optional(), cast: z.array(role).max(150), scenes: z.array(scene).max(150), facts: factsSchema,
}).superRefine((draft, context) => {
  const refuse = (message: string) => context.addIssue({ code: "custom", message });
  const twice = (list: string[]) => new Set(list).size !== list.length;
  const entries = [...draft.scenes, ...draft.cast, ...draft.facts, ...draft.scenes.flatMap(s => [...s.encounters, ...s.cards])];
  if (twice(entries.map(entry => entry.id))) refuse("Two entries have the same identity. Reopen the adventure.");
  if (twice(draft.facts.map(fact => fact.name.toLowerCase()))) refuse("Give each fact a different name.");
  const scenes = new Set(draft.scenes.map(s => s.id)), cast = new Set(draft.cast.map(p => p.id));
  if (draft.start && !scenes.has(draft.start)) refuse("Choose the starting Scene again.");
  for (const s of draft.scenes) {
    if (twice(s.routes) || twice(s.people) || s.routes.some(to => !scenes.has(to)) || s.people.some(who => !cast.has(who))) refuse(`Choose the routes and cast of ${s.title} again.`);
    for (const c of s.cards) {
      if (c.encounter && !s.encounters.some(e => e.id === c.encounter)) refuse(`Choose an Encounter of the same Scene for ${c.title}.`);
      if (c.image && c.kind !== "handout" || c.item && c.kind !== "reward" || c.creature && !bringsCreatures(c)) refuse(`${c.title} holds something that doesn't belong there.`);
    }
  }
  if (JSON.stringify(draft).length > 600000) refuse("This adventure is too long for one draft. Split it in two.");
});
export type Draft = z.infer<typeof documentSchema>;
export type Scene = Draft["scenes"][number];
export type Card = Scene["cards"][number];
export type Encounter = Scene["encounters"][number];
export type Fact = Draft["facts"][number];
export type MapLink = NonNullable<Scene["map"]>;
export const bringsCreatures = (entry: Pick<Card, "kind">) => entry.kind === "group" || entry.kind === "reinforcement";

/** randomUUID only exists on https, and this also runs on a home network. */
export function newKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = bytes[6] & 15 | 64; bytes[8] = bytes[8] & 63 | 128;
  return Array.from(bytes, (byte, i) => ([4, 6, 8, 10].includes(i) ? "-" : "") + byte.toString(16).padStart(2, "0")).join("");
}
export const newDraft = (title: string): Draft => ({ format: 1, title, introduction: "", description: "", notes: "", players: "", objectives: "", endings: "", cast: [], scenes: [], facts: [] });
export const newScene = (title: string): Scene => ({ id: newKey(), title, chapter: "", optional: false, location: "", description: "", notes: "", routes: [], people: [], encounters: [], cards: [] });
export const newCard = (kind: Card["kind"], title: string): Card => ({ id: newKey(), kind, title, body: "", instructions: "", quantity: 1, credits: 0, experience: 0, fame: 0, quintessence: 0 });

/** A separate adventure with the same content. Every identity in it is new, and every link points inside the copy. */
export function duplicate(source: Draft, title: string): Draft {
  const copy = structuredClone(source), renamed = new Map<string, string>();
  const rename = (old: string) => renamed.get(old) ?? renamed.set(old, newKey()).get(old)!;
  copy.title = title;
  copy.start &&= rename(copy.start);
  for (const entry of [...copy.cast, ...copy.facts]) entry.id = rename(entry.id);
  for (const s of copy.scenes) {
    s.id = rename(s.id); s.routes = s.routes.map(rename); s.people = s.people.map(rename);
    for (const e of s.encounters) e.id = rename(e.id);
    for (const c of s.cards) { c.id = rename(c.id); c.encounter &&= rename(c.encounter); }
  }
  return copy;
}

/** Everything a player may read of an adventure before it is played. */
export const playerPreview = (draft: Draft) => ({ description: draft.description, players: draft.players });

/** What has to be filled in before a Session can be prepared, and what is only worth knowing. */
export function review(draft: Draft) {
  const blockers: string[] = [], notes: string[] = [];
  if (!draft.start) blockers.push("Choose a starting Scene.");
  if (!draft.description) notes.push("There is no player introduction yet.");
  if (draft.scenes.length && !draft.scenes.some(s => s.map)) notes.push("No Scene has a map. You can still play.");
  for (const c of draft.scenes.flatMap(s => s.cards)) {
    if (bringsCreatures(c) && !c.creature) blockers.push(`${c.title} needs a Creature.`);
    if (c.kind === "reinforcement" && !c.encounter) blockers.push(`${c.title} needs an Encounter.`);
    if (c.kind === "handout" && !c.body.trim() && !c.image) blockers.push(`${c.title} needs a message or a picture.`);
    if (c.kind === "reward" && !(c.item || c.body.trim() || c.credits || c.experience || c.fame || c.quintessence)) blockers.push(`${c.title} needs a reward.`);
  }
  return { blockers, notes };
}

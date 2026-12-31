import { z } from "zod";
import type { EntryRecord, HistoricalTime } from "@/features/worlds/history";
import { continuityConfigSchema } from "@/features/worlds/world-continuity";

// What exists in a World, and how a new Campaign starts from it. Shared by the server and the pages.

export const CONTENT_KINDS = { race: "Race", creature: "Creature", item: "Item", system: "System" } as const;
export type ContentKind = keyof typeof CONTENT_KINDS;
export const MOMENTS = { appeared: "First appeared", discovered: "Discovered", vanished: "Died out or was lost", returned: "Returned", other: "Another event" } as const;
export type MomentKind = keyof typeof MOMENTS;
export const SYSTEMS = ["Tier 1", "Tier 2", "Tier 3", "Spellcraft", "Talismanism", "Faith", "Psyonics", "Special Abilities", "Bardic Resonance", "Derived Abilities"] as const;

const ids = z.array(z.number().int().positive().max(2_147_483_647)).max(20_000).transform(list => [...new Set(list)]);
const name = (label: string) => z.string().trim().min(1, `${label} is required.`).max(200);
const currencySchema = z.strictObject({
  system: z.enum(["Credits", "Derived Currency"]),
  currencies: z.array(z.strictObject({ name: name("Currency name"), description: name("Currency description").max(4000), creditsPerUnit: z.number("Enter how many Credits one unit is worth.").positive("A currency must be worth more than zero Credits.").finite() })).max(100),
}).refine(value => value.system === "Credits" || value.currencies.length > 0, "Derived Currency needs at least one currency.")
  .refine(value => new Set(value.currencies.map(row => row.name.toLowerCase())).size === value.currencies.length, "Each currency needs its own name.");
export type WorldCurrency = z.infer<typeof currencySchema>;
export const worldListsSchema = z.strictObject({
  races: ids, playableRaces: ids, creatures: ids, itemTags: ids, items: ids,
  systems: z.array(z.enum(SYSTEMS)).transform(list => SYSTEMS.filter(system => list.includes(system))),
  skillExclusions: z.array(z.strictObject({ skillId: z.number().int().positive(), pathKey: z.string().regex(/^\d+(>\d+)*$/).max(2000) })).max(20_000),
  currency: currencySchema,
}).refine(lists => lists.playableRaces.every(id => lists.races.includes(id)), "A playable Race must be one of this World’s Races.");
export type WorldLists = z.infer<typeof worldListsSchema>;
export const emptyLists = (): WorldLists => ({ races: [], playableRaces: [], creatures: [], itemTags: [], items: [], systems: [], skillExclusions: [], currency: { system: "Credits", currencies: [] } });

export type Moment = { id: number; what: MomentKind; entry: Pick<EntryRecord, "id" | "title" | "time" | "narrative" | "archived"> };
export const DEFAULT_WORDS: Record<MomentKind, (name: string, world: string) => { title: string; account: string }> = {
  appeared: (name, world) => ({ title: `${name} first appeared`, account: `${name} first appeared in ${world}.` }),
  discovered: (name, world) => ({ title: `${name} was discovered`, account: `${name} was discovered in ${world}.` }),
  vanished: (name, world) => ({ title: `${name} was lost`, account: `${name} disappeared from ${world}.` }),
  returned: (name, world) => ({ title: `${name} returned`, account: `${name} returned to ${world}.` }),
  other: name => ({ title: name, account: "" }),
};
export type ContentRecord = { kind: ContentKind; recordId: string; name: string; note: string; playable: boolean; moments: Moment[] };

/** The years a date could mean. An uncertain date is read generously, so nothing is left out on a guess. */
const earliest = (time: HistoricalTime) => time.kind === "undated" ? null : "year" in time ? time.year : time.startYear;
const latest = (time: HistoricalTime) => time.kind === "undated" ? null : "year" in time ? time.year : time.endYear;

/**
 * Whether something is there in a given year. Without dates it always is. Something discovered later was still
 * there before, so a discovery never counts. Planned entries haven't happened yet.
 */
export function existsIn(year: number, moments: readonly Moment[]): boolean {
  const events = moments.flatMap(({ what, entry }) => {
    if (entry.archived || entry.narrative === "planned" || !["appeared", "vanished", "returned"].includes(what)) return [];
    const at = what === "vanished" ? latest(entry.time) : earliest(entry.time);
    return at === null ? [] : [{ at, there: what !== "vanished" }];
  }).sort((a, b) => a.at - b.at || Number(a.there) - Number(b.there));
  if (!events.length) return true;
  const past = events.filter(event => event.at <= year);
  // Before the first event, a thing that later appears isn't there yet, and one that later vanishes still is.
  return past.length ? past.at(-1)!.there : !events[0].there;
}

/** The World chosen while creating a Campaign. The server prepares its independent copy from this. */
export const worldStartSchema = continuityConfigSchema.omit({ releaseId: true, adoptContextId: true }).extend({ requestId: z.uuid(), releaseId: z.uuid().nullable(), protectedContent: z.boolean() });
export type WorldStart = z.infer<typeof worldStartSchema>;
/** A part the World says nothing about keeps its library open, so `listed` tells the two apart. */
export type WorldFill = { lists: WorldLists | null; listed: { races: boolean; creatures: boolean; items: boolean; systems: boolean }; notYet: number };
export type StartCheck = { records: number; problems: string[] };

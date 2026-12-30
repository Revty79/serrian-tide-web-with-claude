import { sql } from "drizzle-orm";
import { boolean, check, foreignKey, index, integer, jsonb, primaryKey, text, timestamp, unique } from "drizzle-orm/pg-core";
import type { WorldCurrency } from "@/platform/worlds/library";
import type { CampaignSkillExclusion } from "@/features/campaigns/campaign-skill-access";
import { world } from "../world-schema";
import { platform } from "./schema";

/** What exists in a World. New Campaigns set there start from this. A World without a row leaves every library open. */
export const worldLibrary = platform.table("world_library", {
  worldId: text("world_id").primaryKey().references(() => world.id, { onDelete: "cascade" }),
  itemTags: jsonb("item_tags").$type<number[]>().notNull().default([]),
  skillExclusions: jsonb("skill_exclusions").$type<CampaignSkillExclusion[]>().notNull().default([]),
  currency: jsonb("currency").$type<WorldCurrency>().notNull(),
  revision: integer("revision").notNull().default(1),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** One Race, Creature, item or system in a World. The library records themselves are never copied. */
export const worldContent = platform.table("world_content", {
  worldId: text("world_id").notNull().references(() => worldLibrary.worldId, { onDelete: "cascade" }),
  kind: text("kind").$type<"race" | "creature" | "item" | "system">().notNull(),
  recordId: text("record_id").notNull(),
  playable: boolean("playable").notNull().default(false),
}, t => [
  primaryKey({ columns: [t.worldId, t.kind, t.recordId] }),
  index("world_content_record").on(t.kind, t.recordId),
  check("world_content_kind", sql`${t.kind} in ('race','creature','item','system')`),
  check("world_content_playable", sql`not ${t.playable} or ${t.kind} = 'race'`),
]);

/**
 * When something came to be, was discovered or died out. The date and account live in the World's own History
 * entry, so the timeline, its calendars and its alternate versions all keep working. A timeline can hold its own
 * version of an entry, so this keeps the entry's identity and reads it through History.
 */
export const worldContentMoment = platform.table("world_content_moment", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  worldId: text("world_id").notNull(),
  kind: text("kind").notNull(),
  recordId: text("record_id").notNull(),
  entryId: text("entry_id").notNull(),
  what: text("what").$type<"appeared" | "discovered" | "vanished" | "returned" | "other">().notNull(),
}, t => [
  foreignKey({ name: "world_content_moment_record", columns: [t.worldId, t.kind, t.recordId], foreignColumns: [worldContent.worldId, worldContent.kind, worldContent.recordId] }).onDelete("cascade"),
  unique("world_content_moment_once").on(t.worldId, t.kind, t.recordId, t.entryId),
  index("world_content_moment_entry").on(t.worldId, t.entryId),
  check("world_content_moment_what", sql`${t.what} in ('appeared','discovered','vanished','returned','other')`),
]);

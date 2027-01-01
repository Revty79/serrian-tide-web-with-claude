import { sql } from "drizzle-orm";
import { boolean, check, foreignKey, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { user } from "./auth-schema";
import { campaignSession } from "./tabletop-operations-schema";

/** An adventure a G.O.D. wrote, to use in any of their Campaigns. Private to them. */
export const adventure = pgTable("tabletop_adventure", {
  id: uuid("id").primaryKey(),
  owner: text("owner").notNull().references(() => user.id, { onDelete: "restrict" }),
  /** The newest saved version. */
  revision: integer("revision").notNull(),
  archived: boolean("archived").notNull().default(false),
  title: text("title").notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, table => [
  index("adventure_library").on(table.owner, table.archived, table.updatedAt),
  check("adventure_valid", sql`${table.revision}>0 and length(${table.title}) between 1 and 150`),
]);

/** Every saved version. None ever changes again, because Campaigns point at the version they started from. */
export const adventureRevision = pgTable("tabletop_adventure_revision", {
  adventure: uuid("adventure").notNull().references(() => adventure.id, { onDelete: "cascade" }),
  revision: integer("revision").notNull(),
  document: jsonb("document").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, table => [
  primaryKey({ columns: [table.adventure, table.revision] }),
  check("adventure_revision_valid", sql`${table.revision}>0 and jsonb_typeof(${table.document})='object'`),
]);

/** The pictures of its handouts, each stored once however often the adventure is saved. */
export const adventurePicture = pgTable("tabletop_adventure_picture", {
  adventure: uuid("adventure").notNull().references(() => adventure.id, { onDelete: "cascade" }),
  /** The fingerprint the document names it by. */
  hash: text("hash").notNull(),
  artwork: text("artwork").notNull(),
}, table => [
  primaryKey({ columns: [table.adventure, table.hash] }),
  check("adventure_picture_valid", sql`${table.hash} ~ '^[a-f0-9]{64}$' and length(${table.artwork}) between 1 and 1200000`),
]);

/** A Session prepared from an adventure, with this Campaign's own facts. */
export const adventureInstance = pgTable("tabletop_adventure_instance", {
  /** The confirmation that made it, so the same click can't prepare a second Session. */
  request: uuid("request").primaryKey(),
  campaignId: integer("campaign_id").notNull(),
  sessionId: integer("session_id").notNull().unique(),
  adventure: uuid("adventure").notNull(),
  revision: integer("revision").notNull(),
  playthrough: integer("playthrough").notNull(),
  manifest: jsonb("manifest").notNull(),
  facts: jsonb("facts").notNull(),
  version: integer("version").notNull().default(1),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, table => [
  foreignKey({ name: "adventure_source_fk", columns: [table.adventure, table.revision], foreignColumns: [adventureRevision.adventure, adventureRevision.revision] }).onDelete("restrict"),
  foreignKey({ name: "adventure_session_fk", columns: [table.sessionId, table.campaignId], foreignColumns: [campaignSession.id, campaignSession.campaignId] }).onDelete("cascade"),
  uniqueIndex("adventure_playthrough").on(table.campaignId, table.adventure, table.playthrough),
  check("adventure_instance_valid", sql`${table.playthrough}>0 and ${table.version}>0 and jsonb_typeof(${table.manifest})='object' and jsonb_typeof(${table.facts})='array'`),
]);

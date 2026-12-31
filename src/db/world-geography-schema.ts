import { sql } from "drizzle-orm";
import { check, foreignKey, index, integer, pgTable, text, timestamp, unique } from "drizzle-orm/pg-core";
import { world } from "./world-schema";
const lifecycle = () => ({revision:integer("revision").notNull().default(1),createdAt:timestamp("created_at").notNull().defaultNow(),updatedAt:timestamp("updated_at").notNull().defaultNow(),archivedAt:timestamp("archived_at")});
export const worldGeography = pgTable("world_geography", {
  id:text("id").primaryKey(),worldId:text("world_id").notNull().references(()=>world.id,{onDelete:"restrict"}),parentId:text("parent_id"),name:text("name").notNull(),description:text("description").notNull().default(""),kind:text("kind").notNull(),context:text("context").notNull().default("place"),...lifecycle(),
},t=>[unique("world_geography_id_world_uq").on(t.id,t.worldId),foreignKey({name:"world_geography_parent_world_fk",columns:[t.parentId,t.worldId],foreignColumns:[t.id,t.worldId]}).onDelete("restrict"),index("world_geography_world_idx").on(t.worldId),check("world_geography_context_valid",sql`${t.context} IN ('place','region','local area','settlement','building site','interior','dungeon','dungeon level') AND (${t.kind}='location' OR ${t.context}='place')`),check("world_geography_valid",sql`length(trim(${t.name})) BETWEEN 1 AND 160 AND length(${t.description}) <= 12000 AND ${t.kind} IN ('continent','island','location') AND ${t.revision} > 0 AND (${t.parentId} IS NULL OR ${t.parentId} <> ${t.id})`)]);


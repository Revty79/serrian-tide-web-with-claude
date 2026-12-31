import {sql} from "drizzle-orm";
import { boolean, check, index, integer, jsonb, pgTable, primaryKey, text, timestamp } from "drizzle-orm/pg-core";
import {user} from "./auth-schema";
import type { AssetMetadata, AssetObject } from "@/features/worlds/atlas-assets";
export const atlasAsset=pgTable("atlas_asset",{
 id:text("id").primaryKey(),ownerId:text("owner_id").notNull().references(()=>user.id,{onDelete:"restrict"}),revision:integer("revision").notNull(),headVersion:integer("head_version").notNull(),archived:boolean("archived").notNull().default(false),createdAt:timestamp("created_at").notNull().defaultNow(),
},t=>[index("atlas_asset_owner_idx").on(t.ownerId),check("atlas_asset_valid",sql`${t.revision}>0 AND ${t.headVersion}>0`)]);
export const atlasAssetVersion=pgTable("atlas_asset_version",{
 assetId:text("asset_id").notNull().references(()=>atlasAsset.id,{onDelete:"restrict"}),version:integer("version").notNull(),metadata:jsonb("metadata").$type<AssetMetadata>().notNull(),filename:text("filename").notNull(),format:text("format").notNull(),width:integer("width").notNull(),height:integer("height").notNull(),bytes:integer("bytes").notNull(),objects:jsonb("objects").$type<AssetObject[]>().notNull(),createdAt:timestamp("created_at").notNull().defaultNow(),
},t=>[primaryKey({columns:[t.assetId,t.version]}),check("atlas_asset_version_valid",sql`${t.version}>0 AND ${t.width}>0 AND ${t.height}>0 AND ${t.width}<=8192 AND ${t.height}<=8192 AND ${t.width}::bigint*${t.height}<=16777216 AND ${t.bytes} BETWEEN 1 AND 8388608 AND ${t.format} IN ('png','jpeg','webp') AND jsonb_typeof(${t.objects})='array'`)]);

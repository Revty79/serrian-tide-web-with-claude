import { sql } from "drizzle-orm";
import { bigint, boolean, check, customType, index, jsonb, primaryKey, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { user } from "../auth-schema";
import { platform } from "./schema";

const moment = (name: string) => timestamp(name, { withTimezone: true });

export const memberProfile = platform.table("member_profile", {
  userId: text("user_id").primaryKey().references(() => user.id, { onDelete: "cascade" }),
  status: text("status").$type<"active" | "suspended" | "disabled">().notNull().default("active"),
  statusReason: text("status_reason").notNull().default(""),
  bio: text("bio").notNull().default(""),
  showBadge: boolean("show_badge").notNull().default(true),
  animations: boolean("animations").notNull().default(true),
  reducedMotion: boolean("reduced_motion").notNull().default(false),
  seenTours: text("seen_tours").array().notNull().default(sql`'{}'::text[]`),
  lastSignInAt: moment("last_sign_in_at"),
  updatedAt: moment("updated_at").notNull().defaultNow(),
}, t => [
  index("member_profile_status").on(t.status),
  check("member_profile_status_valid", sql`${t.status} in ('active','suspended','disabled')`),
  check("member_profile_bio_length", sql`length(${t.bio}) <= 500`),
]);

const bytes = customType<{ data: Buffer }>({ dataType: () => "bytea" });
/** Always redrawn here at one small size, so an uploaded file is never served as it came. */
export const memberPortrait = platform.table("member_portrait", {
  userId: text("user_id").primaryKey().references(() => user.id, { onDelete: "cascade" }),
  image: bytes("image").notNull(),
  updatedAt: moment("updated_at").notNull().defaultNow(),
}, t => [check("member_portrait_size", sql`octet_length(${t.image}) between 1 and 262144`)]);

/** At most one row. The Website Owner is never inferred from a role or name. */
export const websiteOwner = platform.table("website_owner", {
  singleton: boolean("singleton").primaryKey().default(true),
  userId: text("user_id").notNull().unique().references(() => user.id, { onDelete: "restrict" }),
  assignedAt: moment("assigned_at").notNull().defaultNow(),
}, t => [check("website_owner_single", sql`${t.singleton}`)]);

export const staffRole = platform.table("staff_role", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  permissions: text("permissions").array().notNull().default(sql`'{}'::text[]`),
  retired: boolean("retired").notNull().default(false),
  createdAt: moment("created_at").notNull().defaultNow(),
}, t => [
  uniqueIndex("staff_role_name").on(sql`lower(${t.name})`),
  check("staff_role_name_length", sql`length(btrim(${t.name})) between 1 and 48`),
]);

export const staffAssignment = platform.table("staff_assignment", {
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  roleId: uuid("role_id").notNull().references(() => staffRole.id, { onDelete: "restrict" }),
  assignedBy: text("assigned_by").references(() => user.id, { onDelete: "set null" }),
  assignedAt: moment("assigned_at").notNull().defaultNow(),
}, t => [primaryKey({ columns: [t.userId, t.roleId] }), index("staff_assignment_role").on(t.roleId)]);

/** Append-only. No screen or endpoint edits or deletes these rows. */
export const adminEvent = platform.table("admin_event", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  occurredAt: moment("occurred_at").notNull().default(sql`clock_timestamp()`),
  actorId: text("actor_id").references(() => user.id, { onDelete: "set null" }),
  targetId: text("target_id").references(() => user.id, { onDelete: "set null" }),
  action: text("action").notNull(),
  subject: text("subject").notNull().default(""),
  reason: text("reason").notNull().default(""),
  previous: jsonb("previous"),
  resulting: jsonb("resulting"),
}, t => [
  index("admin_event_time").on(t.occurredAt.desc()),
  index("admin_event_target").on(t.targetId, t.id.desc()),
  index("admin_event_actor").on(t.actorId, t.id.desc()),
  index("admin_event_action").on(t.action, t.id.desc()),
]);

export const setting = platform.table("setting", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedBy: text("updated_by").references(() => user.id, { onDelete: "set null" }),
  updatedAt: moment("updated_at").notNull().defaultNow(),
});

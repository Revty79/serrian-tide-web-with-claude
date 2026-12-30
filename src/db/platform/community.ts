import { sql } from "drizzle-orm";
import { bigint, boolean, check, index, integer, primaryKey, text, timestamp } from "drizzle-orm/pg-core";
import { user } from "../auth-schema";
import { chatMessage } from "../chat-schema";
import { platform } from "./schema";

const moment = (name: string) => timestamp(name, { withTimezone: true });

export const communityPreference = platform.table("community_preference", {
  userId: text("user_id").primaryKey().references(() => user.id, { onDelete: "cascade" }),
  directMessages: text("direct_messages").$type<"everyone" | "friends" | "nobody">().notNull().default("everyone"),
  friendRequests: boolean("friend_requests").notNull().default(true),
  publicProfile: boolean("public_profile").notNull().default(false),
}, t => [check("community_preference_messages", sql`${t.directMessages} in ('everyone','friends','nobody')`)]);

/** One row per pair, lowest account ID first. */
export const friendship = platform.table("friendship", {
  firstId: text("first_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  secondId: text("second_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  requestedBy: text("requested_by").notNull().references(() => user.id, { onDelete: "cascade" }),
  acceptedAt: moment("accepted_at"),
  createdAt: moment("created_at").notNull().defaultNow(),
}, t => [
  primaryKey({ columns: [t.firstId, t.secondId] }),
  index("friendship_second").on(t.secondId),
  check("friendship_pair", sql`${t.firstId} collate "C" < ${t.secondId} collate "C" and ${t.requestedBy} in (${t.firstId}, ${t.secondId})`),
]);

export const memberBlock = platform.table("member_block", {
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  blockedId: text("blocked_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  createdAt: moment("created_at").notNull().defaultNow(),
}, t => [primaryKey({ columns: [t.userId, t.blockedId] }), index("member_block_other").on(t.blockedId), check("member_block_distinct", sql`${t.userId} <> ${t.blockedId}`)]);

/** Keeps the reported text, so later edits or removals cannot hide it from staff. */
export const messageReport = platform.table("message_report", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  reporterId: text("reporter_id").notNull().references(() => user.id, { onDelete: "restrict" }),
  subjectId: text("subject_id").notNull().references(() => user.id, { onDelete: "restrict" }),
  messageId: integer("message_id").references(() => chatMessage.id, { onDelete: "set null" }),
  roomName: text("room_name").notNull(),
  evidence: text("evidence").notNull(),
  reason: text("reason").notNull(),
  createdAt: moment("created_at").notNull().defaultNow(),
  resolvedAt: moment("resolved_at"),
  resolvedBy: text("resolved_by").references(() => user.id, { onDelete: "set null" }),
  resolution: text("resolution"),
}, t => [index("message_report_open").on(t.id).where(sql`${t.resolvedAt} is null`), check("message_report_reason", sql`length(btrim(${t.reason})) between 3 and 500`)]);

export const memberRestriction = platform.table("member_restriction", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  reason: text("reason").notNull(),
  createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
  createdAt: moment("created_at").notNull().defaultNow(),
  expiresAt: moment("expires_at"),
  liftedAt: moment("lifted_at"),
  liftedBy: text("lifted_by").references(() => user.id, { onDelete: "set null" }),
}, t => [index("member_restriction_user").on(t.userId)]);

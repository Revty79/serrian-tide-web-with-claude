import { sql } from "drizzle-orm";
import { bigint, boolean, check, index, integer, primaryKey, text, timestamp } from "drizzle-orm/pg-core";
import { user } from "../auth-schema";
import { chatMessage, chatRoom } from "../chat-schema";
import { platform } from "./schema";

const moment = (name: string) => timestamp(name, { withTimezone: true });

export const communityPreference = platform.table("community_preference", {
  userId: text("user_id").primaryKey().references(() => user.id, { onDelete: "cascade" }),
  directMessages: text("direct_messages").$type<"everyone" | "friends" | "nobody">().notNull().default("everyone"),
  friendRequests: boolean("friend_requests").notNull().default(true),
  searchable: boolean("searchable").notNull().default(true),
  presence: text("presence").$type<"everyone" | "friends" | "nobody">().notNull().default("friends"),
  mentions: boolean("mentions").notNull().default(true),
}, t => [
  check("community_preference_messages", sql`${t.directMessages} in ('everyone','friends','nobody')`),
  check("community_preference_presence", sql`${t.presence} in ('everyone','friends','nobody')`),
]);

/** What someone has read in a conversation, and whether they muted it or put it out of sight. */
export const conversationReader = platform.table("conversation_reader", {
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  roomId: integer("room_id").notNull().references(() => chatRoom.id, { onDelete: "cascade" }),
  readThrough: integer("read_through").notNull().default(0),
  muted: boolean("muted").notNull().default(false),
  hiddenThrough: integer("hidden_through"),
}, t => [primaryKey({ columns: [t.userId, t.roomId] }), index("conversation_reader_room").on(t.roomId)]);

/** Shared rooms where only staff write. A room without a row here is open to everyone. */
export const announcementRoom = platform.table("announcement_room", {
  roomId: integer("room_id").primaryKey().references(() => chatRoom.id, { onDelete: "cascade" }),
  createdAt: moment("created_at").notNull().defaultNow(),
});

/** What a shared room is for, and where it stands in the list. On the board people write posts, elsewhere they chat. */
export const roomDetail = platform.table("room_detail", {
  roomId: integer("room_id").primaryKey().references(() => chatRoom.id, { onDelete: "cascade" }),
  about: text("about").notNull().default(""),
  position: integer("position").notNull(),
  board: boolean("board").notNull().default(false),
}, t => [check("room_detail_about", sql`length(${t.about}) <= 200`)]);

/** Which message a message answers. The answer stays when the first message goes. */
export const messageReply = platform.table("message_reply", {
  messageId: integer("message_id").primaryKey().references(() => chatMessage.id, { onDelete: "cascade" }),
  repliedTo: integer("replied_to").references(() => chatMessage.id, { onDelete: "set null" }),
}, t => [index("message_reply_to").on(t.repliedTo)]);

/**
 * Every message on the board belongs to a post. The post itself is a message too, with a title, so removing,
 * reporting, blocking and searching work the same as in chat.
 */
export const boardEntry = platform.table("board_entry", {
  messageId: integer("message_id").primaryKey().references(() => chatMessage.id, { onDelete: "cascade" }),
  postId: integer("post_id").notNull().references(() => chatMessage.id, { onDelete: "cascade" }),
  title: text("title"),
}, t => [
  index("board_entry_post").on(t.postId, t.messageId),
  check("board_entry_title", sql`(${t.messageId} = ${t.postId}) = (${t.title} is not null) and length(btrim(coalesce(${t.title}, 'reply'))) between 1 and 120`),
]);

/** How far someone has read a post and its replies. */
export const postReader = platform.table("post_reader", {
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  postId: integer("post_id").notNull().references(() => chatMessage.id, { onDelete: "cascade" }),
  readThrough: integer("read_through").notNull(),
}, t => [primaryKey({ columns: [t.userId, t.postId] }), index("post_reader_post").on(t.postId)]);

/** The words an edit replaced, and when. Moderators see them beside a report. */
export const messageVersion = platform.table("message_version", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  messageId: integer("message_id").notNull().references(() => chatMessage.id, { onDelete: "cascade" }),
  content: text("content").notNull(),
  replacedAt: moment("replaced_at").notNull().defaultNow(),
}, t => [index("message_version_message").on(t.messageId)]);

/** Last time an account had The Commons open, and what they want others to see. */
export const memberPresence = platform.table("member_presence", {
  userId: text("user_id").primaryKey().references(() => user.id, { onDelete: "cascade" }),
  seenAt: moment("seen_at"),
  status: text("status").$type<"online" | "away" | "busy" | "invisible">().notNull().default("online"),
}, t => [check("member_presence_status", sql`${t.status} in ('online','away','busy','invisible')`)]);

export const memberNotice = platform.table("member_notice", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  kind: text("kind").$type<"mention" | "reply" | "friend-request" | "friend-accepted" | "message-removed" | "posting-paused">().notNull(),
  actorId: text("actor_id").references(() => user.id, { onDelete: "cascade" }),
  messageId: integer("message_id").references(() => chatMessage.id, { onDelete: "cascade" }),
  detail: text("detail").notNull().default(""),
  createdAt: moment("created_at").notNull().defaultNow(),
  readAt: moment("read_at"),
}, t => [
  index("member_notice_user").on(t.userId, t.id),
  index("member_notice_message").on(t.messageId),
  check("member_notice_kind", sql`${t.kind} in ('mention','reply','friend-request','friend-accepted','message-removed','posting-paused')`),
]);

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

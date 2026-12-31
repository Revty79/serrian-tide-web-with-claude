import "server-only";
import { and, eq, gt, isNull, or, sql, type SQL } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { announcementRoom, communityPreference, friendship, memberBlock, memberRestriction } from "@/db/community-schema";
import { memberProfile } from "@/db/administration-schema";
import { ChatError } from "@/features/chat/chat";
import { authorityOf, type Connection } from "../authority/core";

// What the chat service asks before it lets something through. Campaign rooms are left alone on purpose:
// a block or a pause must never stop a table from playing. The G.O.D. of the Campaign moderates those.

export const DEFAULT_PREFERENCE = { directMessages: "everyone" as const, friendRequests: true, searchable: true, presence: "friends" as const, mentions: true };

export async function preferenceOf(tx: Connection, userId: string) {
  const [row] = await tx.select().from(communityPreference).where(eq(communityPreference.userId, userId));
  return row ?? { userId, ...DEFAULT_PREFERENCE };
}
const pairOf = (a: string, b: string) => or(and(eq(friendship.firstId, a), eq(friendship.secondId, b)), and(eq(friendship.firstId, b), eq(friendship.secondId, a)));
export async function friendshipOf(tx: Connection, a: string, b: string) {
  const [row] = await tx.select().from(friendship).where(pairOf(a, b));
  return row ?? null;
}
/** Whose block stands between two members: "mine", "theirs" or null. */
export async function blockBetween(tx: Connection, userId: string, otherId: string) {
  const rows = await tx.select({ by: memberBlock.userId }).from(memberBlock)
    .where(or(and(eq(memberBlock.userId, userId), eq(memberBlock.blockedId, otherId)), and(eq(memberBlock.userId, otherId), eq(memberBlock.blockedId, userId))));
  return rows.some(row => row.by === userId) ? "mine" : rows.length ? "theirs" : null;
}

export const restrictionIsActive = () => and(isNull(memberRestriction.liftedAt), or(isNull(memberRestriction.expiresAt), gt(memberRestriction.expiresAt, sql`now()`)));
export async function activeRestriction(tx: Connection, userId: string) {
  const [row] = await tx.select().from(memberRestriction).where(and(eq(memberRestriction.userId, userId), restrictionIsActive())).orderBy(sql`${memberRestriction.expiresAt} desc nulls first`).limit(1);
  return row ?? null;
}

type Room = { id: number; scope: string };

export async function assertMayPost(tx: Connection, userId: string, room: Room) {
  if (room.scope === "campaign") return;
  const pause = await activeRestriction(tx, userId);
  if (pause) {
    const until = pause.expiresAt ? ` until ${pause.expiresAt.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "UTC" })} UTC` : "";
    throw new ChatError("MODERATION_DENIED", `Your posting is paused${until}. Reason: ${pause.reason}`);
  }
  if (room.scope === "global") {
    const [staffOnly] = await tx.select().from(announcementRoom).where(eq(announcementRoom.roomId, room.id));
    if (staffOnly && !(await authorityOf(tx, userId)).permissions.has("community.announce")) throw new ChatError("MODERATION_DENIED", "Only staff write in this room.");
  }
  if (room.scope !== "direct") return;
  const { rows: [other] } = await tx.execute<{ user_id: string }>(sql`select user_id from chat_room_member where room_id = ${room.id} and user_id <> ${userId}`);
  if (other) assertNotBlocked(await blockBetween(tx, userId, other.user_id));
}
function assertNotBlocked(block: "mine" | "theirs" | null) {
  if (block === "mine") throw new ChatError("USER_UNAVAILABLE", "You blocked this person. Unblock them in Friends & Privacy to write to them.");
  if (block === "theirs") throw new ChatError("USER_UNAVAILABLE", "This person isn’t taking messages from you.");
}

/** For starting a conversation. One that already exists stays open unless someone blocks the other. */
export async function assertMayStart(tx: Connection, userId: string, otherId: string) {
  assertNotBlocked(await blockBetween(tx, userId, otherId));
  const { directMessages } = await preferenceOf(tx, otherId);
  if (directMessages === "everyone") return;
  if (directMessages === "friends" && (await friendshipOf(tx, userId, otherId))?.acceptedAt) return;
  throw new ChatError("USER_UNAVAILABLE", directMessages === "friends" ? "This person only takes new messages from friends." : "This person isn’t taking new messages.");
}

/** Hides people the reader blocked from shared rooms. Being blocked hides nothing, so nobody can use it to slip past a moderator. */
export function authorIsShown(readerId: string, scope: string, author: AnyPgColumn): SQL | undefined {
  if (scope !== "global") return undefined;
  return sql`not exists (select 1 from ${memberBlock} where ${memberBlock.userId} = ${readerId} and ${memberBlock.blockedId} = ${author})`;
}

/** Who can be found by name: active members who allow it, friends always, and nobody on either side of a block. */
export function canBeFound(readerId: string): SQL {
  // Written out in full: in a query on one table, Drizzle would leave the table name off.
  const person = sql.raw(`"user"."id"`);
  return sql`not exists (select 1 from ${memberBlock} where (${memberBlock.userId} = ${readerId} and ${memberBlock.blockedId} = ${person}) or (${memberBlock.userId} = ${person} and ${memberBlock.blockedId} = ${readerId}))
    and not exists (select 1 from ${memberProfile} where ${memberProfile.userId} = ${person} and ${memberProfile.status} <> 'active')
    and (not exists (select 1 from ${communityPreference} where ${communityPreference.userId} = ${person} and not ${communityPreference.searchable})
      or exists (select 1 from ${friendship} where ${friendship.acceptedAt} is not null and ((${friendship.firstId} = ${readerId} and ${friendship.secondId} = ${person}) or (${friendship.secondId} = ${readerId} and ${friendship.firstId} = ${person}))))`;
}

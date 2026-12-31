import "server-only";
import { and, count, eq, isNotNull, isNull, lt, ne, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { user } from "@/db/auth-schema";
import { chatMessage, chatRoom } from "@/db/chat-schema";
import { announcementRoom, communityPreference, conversationReader, friendship, memberBlock, memberNotice, memberPresence, postReader, roomDetail } from "@/db/platform/community";
import { ChatError } from "@/features/chat/chat";
import type { ChatHome } from "@/features/chat/chat-home";
import { globalChatRoomLabel } from "@/features/chat/chat-routes";
import { authorizeChatRoomSubscriptionInTransaction } from "@/features/chat/chat-service";
import { authorityOf, type Connection, type Transaction } from "../authority/core";
import { UNREAD_LIMIT, type FoundMessage, type Notice, type Presence, type Pulse } from "./pulse";

// Reading: what is unread, muted or hidden, who is around, and finding a message again.

const blockedBy = (readerId: string, person: SQL) => sql`exists (select 1 from ${memberBlock} b where b.user_id = ${readerId} and b.blocked_id = ${person})`;
/** Rooms this account may open right now. The same rules as the chat's own list. */
const mayOpen = (userId: string) => sql`(r.scope = 'global'
  or (r.scope = 'direct' and exists (select 1 from chat_room_member m where m.room_id = r.id and m.user_id = ${userId}))
  or (r.scope = 'campaign' and exists (select 1 from campaign c where c.id = r.campaign_id and c.archived_at is null
    and (c.created_by_user_id = ${userId} or exists (select 1 from campaign_player p where p.campaign_id = c.id and p.user_id = ${userId})))))`;

/**
 * What another member may see of someone. The page refreshes every few seconds while it is open, so an account
 * that hasn't been heard from for a while has left, whether it closed the page or lost its connection.
 */
export const shownPresence = (readerId: string, person: SQL) => sql`(select p.status from ${memberPresence} p left join ${communityPreference} c on c.user_id = p.user_id
  where p.user_id = ${person} and p.seen_at > now() - interval '90 seconds' and p.status <> 'invisible'
    and not ${blockedBy(readerId, person)} and not exists (select 1 from ${memberBlock} b where b.user_id = ${person} and b.blocked_id = ${readerId})
    and (coalesce(c.presence, 'friends') = 'everyone' or (coalesce(c.presence, 'friends') = 'friends' and exists (select 1 from ${friendship} f
      where f.accepted_at is not null and ((f.first_id = ${readerId} and f.second_id = ${person}) or (f.second_id = ${readerId} and f.first_id = ${person}))))))`;

/** A shared room counts from the first time someone opens it. A private message always counts. */
async function readPulse(tx: Connection, userId: string): Promise<Pulse> {
  const { rows } = await tx.execute<{ slug: string; muted: boolean; hidden: boolean; staff_only: boolean; unread: number; presence: Presence | null; about: string; position: number; board: boolean; partner: string | null }>(sql`
      with mine as (
        select r.id, r.slug, r.scope, coalesce(c.muted, false) as muted, c.hidden_through, coalesce(c.read_through, case when r.scope = 'direct' then 0 end) as read_through,
          coalesce(d.about, '') as about, coalesce(d.position, 1000) as position, coalesce(d.board, false) as board,
          case when r.scope = 'direct' then (select o.user_id from chat_room_member o where o.room_id = r.id and o.user_id <> ${userId} limit 1) end as partner
        from ${chatRoom} r left join ${roomDetail} d on d.room_id = r.id left join ${conversationReader} c on c.room_id = r.id and c.user_id = ${userId} where ${mayOpen(userId)})
      select mine.slug, mine.muted, mine.about, mine.position, mine.board, mine.partner, exists (select 1 from ${announcementRoom} a where a.room_id = mine.id) as staff_only,
        mine.scope = 'direct' and mine.hidden_through is not null and not exists (select 1 from ${chatMessage} m where m.room_id = mine.id and m.id > mine.hidden_through) as hidden,
        (select count(*)::int from (select 1 from ${chatMessage} m where m.room_id = mine.id and m.id > mine.read_through and m.author_user_id <> ${userId} and m.status = 'active'
          and (mine.scope <> 'global' or not ${blockedBy(userId, sql`m.author_user_id`)}) limit ${UNREAD_LIMIT + 1}) fresh) as unread,
        case when mine.partner is not null then ${shownPresence(userId, sql`mine.partner`)} end as presence
      from mine`);
  const [status] = await tx.select({ status: memberPresence.status }).from(memberPresence).where(eq(memberPresence.userId, userId));
  const [{ notices }] = await tx.select({ notices: count() }).from(memberNotice).where(and(eq(memberNotice.userId, userId), isNull(memberNotice.readAt)));
  const [{ requests }] = await tx.select({ requests: count() }).from(friendship).where(and(sql`${userId} in (${friendship.firstId}, ${friendship.secondId})`, ne(friendship.requestedBy, userId), isNull(friendship.acceptedAt)));
  const authority = await authorityOf(tx, userId);
  const quiet = status?.status === "busy", mayAnnounce = authority.permissions.has("community.announce");
  return {
    quiet, notices: quiet ? 0 : notices, requests,
    rooms: Object.fromEntries(rows.map(row => [row.slug, { unread: quiet || row.muted ? 0 : row.unread, muted: row.muted, hidden: row.hidden, staffOnly: row.staff_only && !mayAnnounce, presence: row.presence, about: row.about, position: row.position, board: row.board, partner: row.partner }])),
  };
}

/** For the first view of a page, before it reports anything itself. */
export const currentPulse = (userId: string) => readPulse(db, userId);

/** Each post remembers how far it was read, so its place in the list shows what is new. */
async function readPost(tx: Transaction, userId: string, roomId: number, post: number, messageId: number) {
  if (!Number.isSafeInteger(post)) throw new ChatError("INVALID_INPUT", "That message is invalid.");
  await tx.execute(sql`insert into platform.post_reader (user_id, post_id, read_through)
    select ${userId}, e.post_id, least(max(e.message_id), ${messageId}::int) from platform.board_entry e join ${chatMessage} m on m.id = e.post_id where e.post_id = ${post} and m.room_id = ${roomId} group by e.post_id
    on conflict (user_id, post_id) do update set read_through = greatest(${postReader}.read_through, excluded.read_through)`);
}

type Reader = { muted?: boolean; hidden?: boolean; readThrough?: number };
async function updateReader(tx: Transaction, userId: string, roomId: number, change: Reader) {
  const [{ newest }] = await tx.select({ newest: sql<number>`coalesce(max(${chatMessage.id}), 0)` }).from(chatMessage).where(eq(chatMessage.roomId, roomId));
  const through = change.readThrough === undefined ? undefined : Math.min(change.readThrough, newest);
  const values = { ...(change.muted !== undefined && { muted: change.muted }), ...(change.hidden !== undefined && { hiddenThrough: change.hidden ? newest : null }) };
  await tx.insert(conversationReader).values({ userId, roomId, readThrough: through ?? newest, ...values }).onConflictDoUpdate({
    target: [conversationReader.userId, conversationReader.roomId],
    // Two windows can report in any order. What was read once stays read.
    set: { readThrough: through === undefined ? sql`${conversationReader.readThrough}` : sql`greatest(${conversationReader.readThrough}, ${through})`, ...values },
  });
}
/** Someone who opens a conversation again wants it back in the list. */
export async function showConversation(tx: Transaction, userId: string, roomSlug: string) {
  await tx.update(conversationReader).set({ hiddenThrough: null }).where(and(eq(conversationReader.userId, userId), isNotNull(conversationReader.hiddenThrough),
    eq(conversationReader.roomId, sql`(select r.id from ${chatRoom} r where r.slug = ${roomSlug})`)));
}
async function openRoomId(tx: Transaction, userId: string, home: ChatHome, roomSlug: string) {
  const slug = await authorizeChatRoomSubscriptionInTransaction(tx, userId, roomSlug, home);
  const [room] = await tx.select({ id: chatRoom.id, scope: chatRoom.scope }).from(chatRoom).where(eq(chatRoom.slug, slug));
  return room;
}

/** Called by an open page: says it is here, records what it showed, and returns what is new elsewhere. */
export function pulse(userId: string, home: ChatHome, read: { roomSlug: string; messageId: number; post?: number | null } | null) {
  return db.transaction(async tx => {
    if (read) {
      if (!Number.isSafeInteger(read.messageId) || read.messageId < 0) throw new ChatError("INVALID_INPUT", "That message is invalid.");
      const room = await openRoomId(tx, userId, home, read.roomSlug);
      await updateReader(tx, userId, room.id, { readThrough: read.messageId });
      if (read.post) await readPost(tx, userId, room.id, read.post, read.messageId);
    }
    await tx.insert(memberPresence).values({ userId, seenAt: sql`now()` }).onConflictDoUpdate({ target: memberPresence.userId, set: { seenAt: sql`now()` } });
    return readPulse(tx, userId);
  });
}
export function changeConversation(userId: string, home: ChatHome, input: { roomSlug: string; muted?: boolean; hidden?: boolean }) {
  return db.transaction(async tx => {
    const room = await openRoomId(tx, userId, home, input.roomSlug);
    if (input.hidden && room.scope !== "direct") throw new ChatError("INVALID_INPUT", "Only a private conversation can be hidden.");
    await updateReader(tx, userId, room.id, { ...(typeof input.muted === "boolean" && { muted: input.muted }), ...(typeof input.hidden === "boolean" && { hidden: input.hidden }) });
    return readPulse(tx, userId);
  });
}

/** Finds the words exactly as typed, newest first. The reader's access and blocks apply as in the room itself. */
export async function searchMessages(userId: string, home: ChatHome, input: { roomSlug: string; search: string; post?: number | null }): Promise<FoundMessage[]> {
  const words = String(input.search ?? "").trim().slice(0, 100);
  if (words.length < 2) throw new ChatError("INVALID_INPUT", "Enter at least two characters to search.");
  return db.transaction(async tx => {
    const room = await openRoomId(tx, userId, home, input.roomSlug);
    const { rows } = await tx.execute<{ id: number; author: string; content: string; created: string; post: number | null; title: string | null }>(sql`
      select m.id, coalesce(nullif(btrim(u.display_username), ''), nullif(btrim(u.username), ''), u.name) as author, m.content, to_char(m.created_at, 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as created, e.post_id as post, first.title
      from ${chatMessage} m join ${user} u on u.id = m.author_user_id
        left join platform.board_entry e on e.message_id = m.id left join platform.board_entry first on first.message_id = e.post_id left join ${chatMessage} p on p.id = e.post_id
      where m.room_id = ${room.id} and m.status = 'active' and (position(lower(${words}) in lower(m.content)) > 0 or position(lower(${words}) in lower(coalesce(e.title, ''))) > 0)
        and (e.post_id is null or (p.status = 'active' and not ${blockedBy(userId, sql`p.author_user_id`)})) and (${input.post ?? null}::int is null or e.post_id = ${input.post ?? null}::int)
        and (${room.scope} <> 'global' or not ${blockedBy(userId, sql`m.author_user_id`)})
      order by m.created_at desc, m.id desc limit 50`);
    return rows.map(row => ({ id: row.id, author: row.author, content: row.content, createdAt: row.created, post: row.post, title: row.title }));
  });
}

const statuses = z.enum(["online", "away", "busy", "invisible"], "Choose a status.");
export async function saveStatus(userId: string, input: string) {
  const status = statuses.parse(input);
  await db.insert(memberPresence).values({ userId, status }).onConflictDoUpdate({ target: memberPresence.userId, set: { status } });
}

// ------------------------------------------------------------------- notices

/** Notices from someone the reader blocked stay out of sight. A message is quoted only while the reader can open its room. */
export async function noticesOf(userId: string): Promise<Notice[]> {
  const { rows } = await db.execute<{ id: string; kind: Notice["kind"]; actor: string | null; detail: string; created: string; unread: boolean; slug: string | null; name: string | null; scope: string | null; campaign: number | null; message: number | null; post: number | null; content: string | null; open: boolean }>(sql`
    select n.id, n.kind, coalesce(nullif(btrim(u.display_username), ''), nullif(btrim(u.username), ''), u.name) as actor, n.detail, to_char(n.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as created, n.read_at is null as unread,
      r.slug, r.name, r.scope::text, r.campaign_id as campaign, case when m.status = 'active' then m.id end as message, (select e.post_id from platform.board_entry e where e.message_id = m.id) as post, case when m.status = 'active' then m.content end as content, coalesce(${mayOpen(userId)}, false) as open
    from ${memberNotice} n left join ${user} u on u.id = n.actor_id left join ${chatMessage} m on m.id = n.message_id left join ${chatRoom} r on r.id = m.room_id
    where n.user_id = ${userId} and (n.actor_id is null or not ${blockedBy(userId, sql`n.actor_id`)})
    order by n.id desc limit 100`);
  return rows.map(row => ({
    id: Number(row.id), kind: row.kind, actor: row.actor, detail: row.detail, createdAt: row.created, unread: row.unread,
    room: row.open && row.slug ? { slug: row.slug, name: globalChatRoomLabel({ scope: row.scope!, slug: row.slug, name: row.name! }), campaignId: row.campaign } : null, messageId: row.open ? row.message : null, post: row.open ? row.post : null, content: row.open ? row.content : null,
  }));
}
/** One notice, or all of them. */
export async function readNotices(userId: string, noticeId?: number) {
  await db.update(memberNotice).set({ readAt: sql`now()` }).where(and(eq(memberNotice.userId, userId), isNull(memberNotice.readAt), noticeId === undefined ? undefined : eq(memberNotice.id, noticeId)));
  // Old news is only kept for a while.
  await db.delete(memberNotice).where(and(eq(memberNotice.userId, userId), isNotNull(memberNotice.readAt), lt(memberNotice.createdAt, sql`now() - interval '90 days'`)));
}

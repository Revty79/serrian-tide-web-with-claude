import "server-only";
import { and, eq, sql, type SQL } from "drizzle-orm";
import { chatMessage } from "@/db/chat-schema";
import { boardEntry, messageReply, roomDetail } from "@/db/platform/community";
import { ChatError, type ChatMessageDto } from "@/features/chat/chat";
import type { Connection, Transaction } from "../authority/core";
import { tell } from "./notices";
import { type OpenPost, TITLE_LIMIT } from "./pulse";
import { blockBetween, preferenceOf } from "./rules";

// Posts, answers and edits. The chat service calls these, so nothing here may import it.

const EXCERPT = 160;
type Room = { id: number; scope: string };
const numbered = (value: unknown) => {
  if (!Number.isSafeInteger(value) || Number(value) <= 0) throw new ChatError("INVALID_INPUT", "That message is invalid.");
  return Number(value);
};

/** Adds what the original messages don't carry. A quote follows the same rules as the message it repeats. */
export async function withExtras(tx: Connection, readerId: string, messages: ChatMessageDto[]): Promise<ChatMessageDto[]> {
  if (!messages.length) return messages;
  const { rows } = await tx.execute<{ id: number; username: string | null; edited: string | null; post: number | null; title: string | null; answers: boolean; reply: number | null; author: string | null; quote: string | null }>(sql`
    select m.id, nullif(btrim(a.username), '') as username, e.post_id as post, e.title, r.message_id is not null as answers, o.id as reply, left(o.content, ${EXCERPT + 1}) as quote,
      coalesce(nullif(btrim(p.display_username), ''), nullif(btrim(p.username), ''), p.name) as author,
      (select to_char(max(v.replaced_at) at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') from platform.message_version v where v.message_id = m.id) as edited
    from chat_message m join chat_room c on c.id = m.room_id join "user" a on a.id = m.author_user_id
      left join platform.board_entry e on e.message_id = m.id left join platform.message_reply r on r.message_id = m.id
      left join chat_message o on o.id = r.replied_to and o.status = 'active'
        and (c.scope <> 'global' or not exists (select 1 from platform.member_block b where b.user_id = ${readerId} and b.blocked_id = o.author_user_id))
      left join "user" p on p.id = o.author_user_id
    where m.id in ${messages.map(message => message.id)}`);
  const extras = new Map(rows.map(row => [row.id, row]));
  return messages.map(message => {
    const row = extras.get(message.id);
    if (!row) return message;
    return { ...message, extra: {
      username: row.username, editedAt: message.deleted ? null : row.edited, post: row.post, title: message.deleted ? null : row.title,
      reply: message.deleted || !row.answers ? null : row.reply === null ? { id: null, author: null, text: null }
        : { id: row.reply, author: row.author, text: row.quote!.length > EXCERPT ? row.quote!.slice(0, EXCERPT).trimEnd() + "…" : row.quote },
    } };
  });
}

/** The post someone opens. One that was removed keeps its replies readable, without its title. */
export async function openPost(tx: Connection, readerId: string, room: Room, value: unknown): Promise<OpenPost> {
  const [post] = await tx.select({ id: chatMessage.id, title: boardEntry.title, status: chatMessage.status }).from(boardEntry).innerJoin(chatMessage, eq(chatMessage.id, boardEntry.postId))
    .where(and(eq(boardEntry.messageId, numbered(value)), eq(boardEntry.postId, boardEntry.messageId), eq(chatMessage.roomId, room.id),
      sql`not exists (select 1 from platform.member_block b where b.user_id = ${readerId} and b.blocked_id = ${chatMessage.authorUserId})`));
  if (!post) throw new ChatError("MESSAGE_UNAVAILABLE", "That post can’t be found.");
  return { id: post.id, title: post.status === "active" ? post.title! : "Removed post", open: post.status === "active" };
}
export const inPost = (post: { id: number } | null): SQL | undefined => post ? sql`${chatMessage.id} in (select e.message_id from platform.board_entry e where e.post_id = ${post.id})` : undefined;

export function postTitle(value: unknown) {
  const title = String(value ?? "").trim().replace(/\s+/g, " ");
  if (title.length < 3 || title.length > TITLE_LIMIT) throw new ChatError("INVALID_INPUT", `Give your post a title of 3 to ${TITLE_LIMIT} characters.`);
  return title;
}
/** On the board a message is a new post or a reply to one. Everywhere else it is neither. */
export async function noteEntry(tx: Transaction, room: Room, messageId: number, { post, title }: { post?: number | null; title?: string }) {
  const [detail] = await tx.select({ board: roomDetail.board }).from(roomDetail).where(eq(roomDetail.roomId, room.id));
  if (!detail?.board) {
    if (post || title) throw new ChatError("INVALID_INPUT", "This is a chat. Posts belong on the board.");
    return;
  }
  if (!post) { await tx.insert(boardEntry).values({ messageId, postId: messageId, title: postTitle(title) }); return; }
  const [first] = await tx.select({ id: chatMessage.id }).from(boardEntry).innerJoin(chatMessage, eq(chatMessage.id, boardEntry.postId))
    .where(and(eq(boardEntry.messageId, numbered(post)), eq(boardEntry.postId, boardEntry.messageId), eq(chatMessage.roomId, room.id), eq(chatMessage.status, "active")));
  if (!first) throw new ChatError("MESSAGE_UNAVAILABLE", "That post was removed, so it can’t take replies.");
  await tx.insert(boardEntry).values({ messageId, postId: first.id });
}

/** Records which message this one answers, and tells the people it answers unless a mention already did. */
export async function noteReply(tx: Transaction, authorId: string, room: Room, messageId: number, { post, replyTo }: { post?: number | null; replyTo?: number | null }) {
  const answered = new Set<string>();
  if (replyTo) {
    const [first] = await tx.select({ id: chatMessage.id, authorId: chatMessage.authorUserId, post: boardEntry.postId }).from(chatMessage).leftJoin(boardEntry, eq(boardEntry.messageId, chatMessage.id))
      .where(and(eq(chatMessage.id, numbered(replyTo)), eq(chatMessage.roomId, room.id), eq(chatMessage.status, "active")));
    if (!first || (first.post ?? null) !== (post ?? null)) throw new ChatError("MESSAGE_UNAVAILABLE", "The message you’re replying to was removed. Cancel the reply to send yours on its own.");
    await tx.insert(messageReply).values({ messageId, repliedTo: first.id });
    if (room.scope !== "direct") answered.add(first.authorId);
  }
  if (post) answered.add((await tx.select({ authorId: chatMessage.authorUserId }).from(chatMessage).where(eq(chatMessage.id, post)))[0].authorId);
  answered.delete(authorId);
  for (const userId of answered) {
    if (await blockBetween(tx, authorId, userId) || !(await preferenceOf(tx, userId)).mentions) continue;
    const { rows: [told] } = await tx.execute(sql`select 1 from platform.member_notice where message_id = ${messageId} and user_id = ${userId}`);
    if (!told) await tell(tx, { userId, kind: "reply", actorId: authorId, messageId });
  }
}

import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { ChatError } from "@/features/chat/chat";
import { authorizeChatRoomSubscriptionInTransaction } from "@/features/chat/chat-service";
import type { BoardPost } from "./pulse";

const PAGE = 30;

/** The posts of one topic, the most recently answered first. `before` is the newest message of the last post already shown. */
export function listPosts(readerId: string, input: { roomSlug: string; before?: number | null }): Promise<{ posts: BoardPost[]; more: boolean }> {
  const before = input.before ?? null;
  if (before !== null && (!Number.isSafeInteger(before) || before <= 0)) throw new ChatError("INVALID_INPUT", "That page is invalid.");
  return db.transaction(async tx => {
    const slug = await authorizeChatRoomSubscriptionInTransaction(tx, readerId, input.roomSlug, { kind: "commons" });
    const visible = (alias: string) => sql`${sql.raw(alias)}.status = 'active' and not exists (select 1 from platform.member_block b where b.user_id = ${readerId} and b.blocked_id = ${sql.raw(alias)}.author_user_id)`;
    const name = (alias: string) => sql.raw(`coalesce(nullif(btrim(${alias}.display_username), ''), nullif(btrim(${alias}.username), ''), ${alias}.name)`);
    const at = (column: string) => sql.raw(`to_char(${column}, 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`);
    const { rows } = await tx.execute<{ id: number; title: string; excerpt: string; author: string; username: string | null; created: string; replies: number; last_id: number; last_author: string; last_at: string; unread: boolean }>(sql`
      select m.id, e.title, left(m.content, 220) as excerpt, ${name("a")} as author, nullif(btrim(a.username), '') as username, ${at("m.created_at")} as created,
        activity.replies, l.id as last_id, ${name("la")} as last_author, ${at("l.created_at")} as last_at,
        exists (select 1 from platform.board_entry x join chat_message n on n.id = x.message_id
          where x.post_id = m.id and n.id > coalesce(seen.read_through, 0) and n.author_user_id <> ${readerId} and ${visible("n")}) as unread
      from platform.board_entry e join chat_message m on m.id = e.message_id join chat_room c on c.id = m.room_id join "user" a on a.id = m.author_user_id
        cross join lateral (select max(n.id) as newest, count(*)::int - 1 as replies from platform.board_entry x join chat_message n on n.id = x.message_id where x.post_id = m.id and ${visible("n")}) activity
        join chat_message l on l.id = activity.newest join "user" la on la.id = l.author_user_id
        left join platform.post_reader seen on seen.post_id = m.id and seen.user_id = ${readerId}
      where c.slug = ${slug} and e.title is not null and ${visible("m")} and (${before}::int is null or activity.newest < ${before}::int)
      order by activity.newest desc limit ${PAGE + 1}`);
    return { more: rows.length > PAGE, posts: rows.slice(0, PAGE).map(row => ({
      id: row.id, title: row.title, excerpt: row.excerpt, author: row.author, username: row.username, createdAt: row.created, replies: row.replies,
      last: { id: row.last_id, author: row.last_author, at: row.last_at }, unread: row.unread,
    })) };
  });
}

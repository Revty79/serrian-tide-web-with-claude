import "server-only";
import { and, eq, isNull, sql } from "drizzle-orm";
import { memberNotice } from "@/db/platform/community";
import type { Transaction } from "../authority/core";
import { mentionedNames } from "./pulse";

// Writing notices. Kept apart from reading them, because the chat service calls this.

type New = typeof memberNotice.$inferInsert;
export const tell = (tx: Transaction, notice: New) => tx.insert(memberNotice).values(notice);
/** A withdrawn request shouldn't leave its notice behind. */
export const untell = (tx: Transaction, { userId, actorId, kind }: Required<Pick<New, "userId" | "kind">> & { actorId: string }) =>
  tx.delete(memberNotice).where(and(eq(memberNotice.userId, userId), eq(memberNotice.actorId, actorId), eq(memberNotice.kind, kind), isNull(memberNotice.readAt)));

/** Tells the people named with @ who can read the room, want to know, and have no block between them and the author. */
export async function tellMentioned(tx: Transaction, authorId: string, room: { id: number; scope: string; campaignId: number | null }, message: { id: number; content: string }) {
  const names = room.scope === "direct" ? [] : mentionedNames(message.content);
  if (!names.length) return;
  await tx.execute(sql`insert into platform.member_notice (user_id, kind, actor_id, message_id)
    select u.id, 'mention', ${authorId}, ${message.id} from "user" u
    where u.username in ${names} and u.id <> ${authorId}
      and exists (select 1 from user_role a where a.user_id = u.id)
      and not exists (select 1 from platform.community_preference c where c.user_id = u.id and not c.mentions)
      and not exists (select 1 from platform.member_block b where (b.user_id = u.id and b.blocked_id = ${authorId}) or (b.user_id = ${authorId} and b.blocked_id = u.id))
      and (${room.scope} = 'global' or exists (select 1 from campaign g where g.id = ${room.campaignId}
        and (g.created_by_user_id = u.id or exists (select 1 from campaign_player p where p.campaign_id = g.id and p.user_id = u.id))))`);
}

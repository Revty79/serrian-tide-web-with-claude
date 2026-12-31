import "server-only";
import { asc, eq, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/auth-schema";
import { communityPreference, memberBlock, memberPresence } from "@/db/community-schema";
import { Refused } from "../authority/core";
import { cardsOf } from "./profile";
import type { People, Person, PersonCard } from "./pulse";
import { noticesOf, shownPresence } from "./reading";
import { blockBetween, canBeFound, DEFAULT_PREFERENCE, preferenceOf } from "./rules";

// The People side of The Commons: who is here, who you know, and what you let others see.

const id = sql.raw(`"user"."id"`);
const shownName = sql.raw(`coalesce(nullif(btrim("user"."display_username"), ''), nullif(btrim("user"."username"), ''), "user"."name")`);
const LIST_LIMIT = 40;

async function persons(readerId: string, where: SQL, limit: number) {
  const { rows } = await db.execute<Person>(sql`select * from (
      select ${id} as id, nullif(btrim("user"."username"), '') as username, ${shownName} as name,
        case when lower(btrim("user"."name")) not in (lower(coalesce("user"."username", '')), lower(coalesce("user"."display_username", ''))) then nullif(btrim("user"."name"), '') end as called, ${shownPresence(readerId, id)} as presence,
        case when ${id} = ${readerId} then 'self' when f.first_id is null then 'none' when f.accepted_at is not null then 'friend' when f.requested_by = ${readerId} then 'sent' else 'received' end as relation
      from "user" left join friendship f on (f.first_id = ${readerId} and f.second_id = ${id}) or (f.second_id = ${readerId} and f.first_id = ${id})
      where ${where}) found
    order by array_position(array['online','busy','away'], presence) nulls last, lower(name), id limit ${limit}`);
  return rows;
}

/** Everything the People panel shows. Members who can't be found by name are left out of the list. */
export async function readPeople(userId: string, search = ""): Promise<People> {
  const wanted = search.trim().slice(0, 100);
  const matches = wanted ? sql`and (position(lower(${wanted}) in lower(coalesce("user"."display_username", ''))) > 0 or position(lower(${wanted}) in lower(coalesce("user"."username", ''))) > 0 or position(lower(${wanted}) in lower("user"."name")) > 0)` : sql``;
  const [members, known, blocked, [preference], [status], notices] = await Promise.all([
    persons(userId, sql`${id} <> ${userId} and exists (select 1 from user_role a where a.user_id = ${id}) and ${canBeFound(userId)} ${matches}`, LIST_LIMIT + 1),
    persons(userId, sql`f.first_id is not null`, 1000),
    db.select({ id: user.id, name: sql<string>`${shownName}` }).from(memberBlock).innerJoin(user, eq(user.id, memberBlock.blockedId)).where(eq(memberBlock.userId, userId)).orderBy(asc(sql`lower(${shownName})`)),
    db.select().from(communityPreference).where(eq(communityPreference.userId, userId)),
    db.select({ status: memberPresence.status }).from(memberPresence).where(eq(memberPresence.userId, userId)),
    noticesOf(userId),
  ]);
  const { directMessages, presence, friendRequests, searchable, mentions } = preference ?? DEFAULT_PREFERENCE;
  return { members: members.slice(0, LIST_LIMIT), more: members.length > LIST_LIMIT, known, blocked, notices, choices: { directMessages, presence, friendRequests, searchable, mentions, status: status?.status ?? "online" } };
}

/**
 * One member, by ID or by "@username". Someone who can't be found by name is still shown to people who already
 * meet them: friends, people they write with, people at the same table, and readers of their shared messages.
 */
export async function personCard(readerId: string, who: string): Promise<PersonCard> {
  const asked = who.startsWith("@") ? sql`lower("user"."username") = lower(${who.slice(1)})` : sql`${id} = ${who}`;
  const [person] = await persons(readerId, sql`${asked} and (${id} = ${readerId} or f.first_id is not null or ${canBeFound(readerId)}
    or exists (select 1 from member_block b where b.user_id = ${readerId} and b.blocked_id = ${id})
    or exists (select 1 from chat_message m join chat_room r on r.id = m.room_id where m.author_user_id = ${id} and m.status = 'active' and r.scope = 'global')
    or exists (select 1 from chat_room_member a join chat_room_member b on b.room_id = a.room_id where a.user_id = ${readerId} and b.user_id = ${id})
    or exists (select 1 from campaign c where (c.created_by_user_id = ${readerId} or exists (select 1 from campaign_player p where p.campaign_id = c.id and p.user_id = ${readerId}))
      and (c.created_by_user_id = ${id} or exists (select 1 from campaign_player p where p.campaign_id = c.id and p.user_id = ${id}))))`, 1);
  if (!person) throw new Refused("That member can’t be shown.");
  const [cards, block, preference, { rows: [talk] }] = await Promise.all([
    cardsOf([person.id]), blockBetween(db, readerId, person.id), preferenceOf(db, person.id),
    db.execute(sql`select 1 from chat_room_member a join chat_room_member b on b.room_id = a.room_id where a.user_id = ${readerId} and b.user_id = ${person.id} and a.user_id <> b.user_id`),
  ]);
  const card = cards.get(person.id)!, self = person.relation === "self", talking = Boolean(talk);
  const open = !self && !block, welcome = preference.directMessages === "everyone" || (preference.directMessages === "friends" && person.relation === "friend");
  // Someone who blocked the reader looks like a member who keeps to themselves, so the block isn't announced.
  const shown = block === "theirs" ? { bio: "", badge: null, portrait: null } : card;
  return { ...person, ...shown, blocked: block === "mine", talking, canMessage: open && (talking || welcome), canAsk: open && person.relation === "none" && preference.friendRequests };
}

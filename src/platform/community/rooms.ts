import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { chatRoom } from "@/db/chat-schema";
import { announcementRoom, roomDetail } from "@/db/community-schema";
import { publishChatDirectoryInvalidationInTransaction } from "@/features/chat/chat-live-events";
import { confirmPermission, Refused, type Transaction } from "../authority/core";
import { recordEvent } from "../authority/history";

/** The original site's shared room. It is this site's Global Chat, and it is always open. */
export const GLOBAL_CHAT = "crossroads";
type Starter = { slug: string; name: string; about: string; board: boolean; staffOnly?: boolean };
const STARTERS: Starter[] = [
  { slug: GLOBAL_CHAT, name: "Global Chat", about: "Talk with everyone, any time.", board: false },
  { slug: "commons-looking-for-group", name: "Looking for Group", about: "Find players or a seat at a table.", board: true },
  { slug: "commons-game-discussions", name: "Game Discussions", about: "Talk about games, rules and play styles.", board: true },
  { slug: "commons-world-building", name: "World Building", about: "Share ideas for settings, maps and lore.", board: true },
  { slug: "commons-help", name: "Help and Questions", about: "Ask the community for a hand.", board: true },
  { slug: "commons-announcements", name: "Announcements", about: "News and updates from Serrian Tide.", board: true, staffOnly: true },
  { slug: "commons-advertisements", name: "Advertisements", about: "Show off your games, products, streams and services.", board: true },
];
const lock = (tx: Transaction) => tx.execute(sql`select pg_advisory_xact_lock(hashtext('serrian-commons-rooms'))`);
const sameName = (name: string, except = 0) => and(eq(chatRoom.scope, "global"), sql`lower(${chatRoom.name}) = lower(${name})`, sql`${chatRoom.id} <> ${except}`);

/**
 * Makes sure Global Chat and the board exist. Bringing in the original site's records can replace every room, so
 * this is checked when The Commons opens. It only adds what is missing and never touches a room somebody changed.
 */
export async function readyRooms() {
  const { rows: [{ ready }] } = await db.execute<{ ready: boolean }>(sql`select (select count(*) from chat_room r join room_detail d on d.room_id = r.id where r.slug in ${STARTERS.map(room => room.slug)}) = ${STARTERS.length} as ready`);
  if (ready) return;
  await db.transaction(async tx => {
    await lock(tx);
    for (const [index, starter] of STARTERS.entries()) {
      let [room] = await tx.select({ id: chatRoom.id, name: chatRoom.name }).from(chatRoom).where(eq(chatRoom.slug, starter.slug)), added = false;
      if (!room) {
        const [taken] = await tx.select({ id: chatRoom.id }).from(chatRoom).where(sameName(starter.name));
        const values = { slug: starter.slug, name: taken ? `${starter.name} (Commons)` : starter.name, scope: "global" as const, campaignId: null, isArchived: false };
        // The original site's copy of this room is always number 1. Keeping that number lets the two be recognized as one.
        const [first] = starter.slug === GLOBAL_CHAT ? await tx.select({ id: chatRoom.id }).from(chatRoom).where(eq(chatRoom.id, 1)) : [true];
        [room] = await tx.insert(chatRoom).values(first ? values : { ...values, id: 1 }).returning({ id: chatRoom.id, name: chatRoom.name }); added = true;
        if (starter.staffOnly) await tx.insert(announcementRoom).values({ roomId: room.id }).onConflictDoNothing();
      } else if (starter.slug === GLOBAL_CHAT && room.name === "The Crossroads") {
        await tx.update(chatRoom).set({ name: starter.name, isArchived: false }).where(eq(chatRoom.id, room.id));
      }
      // A room that already holds chat stays a chat.
      await tx.insert(roomDetail).values({ roomId: room.id, about: starter.about, position: (index + 1) * 10, board: added && starter.board }).onConflictDoNothing();
    }
    await publishChatDirectoryInvalidationInTransaction(tx);
  });
}

const placed = sql`coalesce(${roomDetail.position}, 1000)`;
export async function listRooms() {
  await readyRooms();
  return db.select({
    id: chatRoom.id, slug: chatRoom.slug, name: chatRoom.name, archived: chatRoom.isArchived, about: sql<string>`coalesce(${roomDetail.about}, '')`, board: sql<boolean>`coalesce(${roomDetail.board}, false)`,
    staffOnly: sql<boolean>`exists (select 1 from announcement_room a where a.room_id = "chat_room"."id")`, messages: sql<number>`(select count(*)::int from chat_message where chat_message.room_id = "chat_room"."id")`,
  }).from(chatRoom).leftJoin(roomDetail, eq(roomDetail.roomId, chatRoom.id)).where(eq(chatRoom.scope, "global")).orderBy(chatRoom.isArchived, sql`coalesce(${roomDetail.board}, false)`, placed, chatRoom.id);
}

const roomName = (value: string) => {
  const name = value.trim().replace(/\s+/g, " ");
  if (name.length < 2 || name.length > 60) throw new Refused("Use a name of 2 to 60 characters.");
  return name;
};
const roomAbout = (value: string) => {
  const about = value.trim().replace(/\s+/g, " ");
  if (about.length > 200) throw new Refused("Use 200 characters or fewer to say what it’s for.");
  return about;
};
async function nameIsFree(tx: Transaction, name: string, except = 0) {
  await lock(tx);
  const [taken] = await tx.select({ id: chatRoom.id }).from(chatRoom).where(sameName(name, except));
  if (taken) throw new Refused("Another room already has that name.");
}
async function lastPlace(tx: Transaction) {
  const [{ last }] = await tx.select({ last: sql<number>`coalesce(max(${roomDetail.position}), 0)::int` }).from(roomDetail);
  return last + 10;
}

export function addRoom(staffId: string, value: string, { board = false, about = "" } = {}) {
  return db.transaction(async tx => {
    await confirmPermission(tx, staffId, "community.rooms");
    const name = roomName(value); await nameIsFree(tx, name);
    // The address never changes afterwards, so links keep working when a room is renamed.
    const base = "commons-" + (name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50).replace(/-+$/, "") || "room");
    let slug = base;
    for (let n = 2; (await tx.select({ id: chatRoom.id }).from(chatRoom).where(eq(chatRoom.slug, slug))).length; n++) slug = `${base}-${n}`;
    const [room] = await tx.insert(chatRoom).values({ slug, name, scope: "global", campaignId: null, isArchived: false }).returning({ id: chatRoom.id });
    await tx.insert(roomDetail).values({ roomId: room.id, about: roomAbout(about), position: await lastPlace(tx), board });
    await publishChatDirectoryInvalidationInTransaction(tx);
    await recordEvent(tx, { actorId: staffId, action: "community.room-added", subject: name, resulting: { kind: board ? "Board topic" : "Chat" } });
    return slug;
  });
}
export function changeRoom(staffId: string, id: number, change: { name: string; about?: string } | { archived: boolean } | { staffOnly: boolean } | { earlier: true }) {
  return db.transaction(async tx => {
    await confirmPermission(tx, staffId, "community.rooms");
    const [room] = await tx.select().from(chatRoom).where(and(eq(chatRoom.id, id), eq(chatRoom.scope, "global"))).for("update");
    if (!room) throw new Refused("That room can’t be found.");
    if ("name" in change) {
      const name = roomName(change.name); await nameIsFree(tx, name, id);
      await tx.update(chatRoom).set({ name, updatedAt: new Date() }).where(eq(chatRoom.id, id));
      if (change.about !== undefined) await tx.insert(roomDetail).values({ roomId: id, about: roomAbout(change.about), position: await lastPlace(tx) }).onConflictDoUpdate({ target: roomDetail.roomId, set: { about: roomAbout(change.about) } });
      await recordEvent(tx, { actorId: staffId, action: "community.room-renamed", subject: name, previous: { name: room.name }, resulting: { name } });
    } else if ("staffOnly" in change) {
      if (change.staffOnly && room.slug === GLOBAL_CHAT) throw new Refused("Global Chat is for everyone.");
      if (change.staffOnly) await tx.insert(announcementRoom).values({ roomId: id }).onConflictDoNothing();
      else await tx.delete(announcementRoom).where(eq(announcementRoom.roomId, id));
      await recordEvent(tx, { actorId: staffId, action: change.staffOnly ? "community.room-staff-only" : "community.room-open-to-all", subject: room.name });
    } else if ("earlier" in change) {
      await lock(tx);
      const rooms = await tx.select({ id: chatRoom.id, board: sql<boolean>`coalesce(${roomDetail.board}, false)` }).from(chatRoom).leftJoin(roomDetail, eq(roomDetail.roomId, chatRoom.id)).where(and(eq(chatRoom.scope, "global"), eq(chatRoom.isArchived, false))).orderBy(placed, chatRoom.id);
      const from = rooms.findIndex(row => row.id === id), to = rooms.findLastIndex((row, index) => index < from && row.board === rooms[from].board);
      if (from < 0 || to < 0) throw new Refused("That room is already first.");
      rooms.splice(to, 0, ...rooms.splice(from, 1));
      for (const [index, row] of rooms.entries()) await tx.insert(roomDetail).values({ roomId: row.id, position: (index + 1) * 10 }).onConflictDoUpdate({ target: roomDetail.roomId, set: { position: (index + 1) * 10 } });
    } else {
      if (change.archived && room.slug === GLOBAL_CHAT) throw new Refused("Global Chat always stays open.");
      await tx.update(chatRoom).set({ isArchived: change.archived, updatedAt: new Date() }).where(eq(chatRoom.id, id));
      await recordEvent(tx, { actorId: staffId, action: change.archived ? "community.room-archived" : "community.room-reopened", subject: room.name });
    }
    await publishChatDirectoryInvalidationInTransaction(tx);
  });
}

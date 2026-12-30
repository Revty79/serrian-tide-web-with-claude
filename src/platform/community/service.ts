import "server-only";
import { and, asc, count, desc, eq, gt, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";
import { db } from "@/db";
import { user } from "@/db/auth-schema";
import { chatMessage, chatRoom } from "@/db/chat-schema";
import { memberProfile } from "@/db/platform/authority";
import { announcementRoom, communityPreference, friendship, memberBlock, memberRestriction, messageReport } from "@/db/platform/community";
import { getOrCreateDirectConversationInTransaction, loadChatMessageInTransaction } from "@/features/chat/chat-service";
import { globalChatRoomLabel } from "@/features/chat/chat-routes";
import { publishChatDirectoryInvalidationInTransaction, publishChatMessageInvalidationInTransaction } from "@/features/chat/chat-live-events";
import { authorityOf, confirmPermission, Refused, type Transaction } from "../authority/core";
import { recordEvent } from "../authority/history";
import { tell, untell } from "./notices";
import { showConversation } from "./reading";
import { blockBetween, canBeFound, friendshipOf, preferenceOf, restrictionIsActive } from "./rules";

const shownName = sql<string>`coalesce(nullif(btrim(${sql.raw(`"user"."display_username"`)}), ''), nullif(btrim(${sql.raw(`"user"."username"`)}), ''), ${sql.raw(`"user"."name"`)})`;
export const REQUEST_LIMIT = 50, REPORT_LIMIT = 10;

/** Lock both accounts in one order, so two people acting on each other can't deadlock or duplicate a pair. */
async function bothMembers(tx: Transaction, userId: string, otherId: string) {
  if (userId === otherId) throw new Refused("That’s your own account.");
  const found = await tx.select({ id: user.id, name: shownName }).from(user).where(inArray(user.id, [userId, otherId])).orderBy(asc(user.id)).for("update");
  const other = found.find(row => row.id === otherId);
  if (!other) throw new Refused("That person can’t be found.");
  return other;
}
const samePair = (a: string, b: string) => or(and(eq(friendship.firstId, a), eq(friendship.secondId, b)), and(eq(friendship.firstId, b), eq(friendship.secondId, a)));

export async function findPeople(userId: string, search: string) {
  const wanted = search.trim().slice(0, 100);
  if (wanted.length < 2) return [];
  return db.select({ id: user.id, name: shownName }).from(user).where(and(
    sql`"user"."id" <> ${userId}`, canBeFound(userId),
    sql`(position(lower(${wanted}) in lower(coalesce("user"."display_username", ''))) > 0 or position(lower(${wanted}) in lower(coalesce("user"."username", ''))) > 0 or position(lower(${wanted}) in lower("user"."name")) > 0)`,
  )).orderBy(sql`lower(${shownName})`, asc(user.id)).limit(20);
}

export async function peopleOf(userId: string) {
  const pairs = await db.select({ id: user.id, name: shownName, requestedBy: friendship.requestedBy, acceptedAt: friendship.acceptedAt }).from(friendship)
    .innerJoin(user, or(and(eq(friendship.firstId, userId), eq(user.id, friendship.secondId)), and(eq(friendship.secondId, userId), eq(user.id, friendship.firstId)))).orderBy(sql`lower(${shownName})`);
  const blocked = await db.select({ id: user.id, name: shownName }).from(memberBlock).innerJoin(user, eq(user.id, memberBlock.blockedId)).where(eq(memberBlock.userId, userId)).orderBy(sql`lower(${shownName})`);
  return {
    friends: pairs.filter(row => row.acceptedAt), received: pairs.filter(row => !row.acceptedAt && row.requestedBy !== userId),
    sent: pairs.filter(row => !row.acceptedAt && row.requestedBy === userId), blocked, preference: await preferenceOf(db, userId),
  };
}

/** Asking someone who already asked you accepts their request. */
export function askFriend(userId: string, otherId: string) {
  return db.transaction(async tx => {
    const other = await bothMembers(tx, userId, otherId), block = await blockBetween(tx, userId, otherId);
    if (block === "mine") throw new Refused(`You blocked ${other.name}. Unblock them first.`);
    const existing = await friendshipOf(tx, userId, otherId);
    if (existing?.acceptedAt) throw new Refused(`You and ${other.name} are already friends.`);
    if (existing && existing.requestedBy !== userId) {
      await tx.update(friendship).set({ acceptedAt: new Date() }).where(samePair(userId, otherId));
      await untell(tx, { userId, actorId: otherId, kind: "friend-request" });
      await tell(tx, { userId: otherId, kind: "friend-accepted", actorId: userId });
      return `You and ${other.name} are now friends.`;
    }
    if (existing) throw new Refused(`Your request to ${other.name} is still waiting.`);
    const status = (await tx.select({ status: memberProfile.status }).from(memberProfile).where(eq(memberProfile.userId, otherId)))[0]?.status ?? "active";
    if (block || status !== "active" || !(await preferenceOf(tx, otherId)).friendRequests) throw new Refused(`${other.name} isn’t taking friend requests.`);
    const [{ waiting }] = await tx.select({ waiting: count() }).from(friendship).where(and(eq(friendship.requestedBy, userId), isNull(friendship.acceptedAt)));
    if (waiting >= REQUEST_LIMIT) throw new Refused("You have many requests waiting. Withdraw some before sending more.");
    // The table orders pairs by plain character code, whatever the database language is.
    const [firstId, secondId] = [userId, otherId].sort((a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)));
    await tx.insert(friendship).values({ firstId, secondId, requestedBy: userId });
    await tell(tx, { userId: otherId, kind: "friend-request", actorId: userId });
    return `Your request was sent to ${other.name}.`;
  });
}
export function answerFriend(userId: string, otherId: string, accept: boolean) {
  return db.transaction(async tx => {
    const other = await bothMembers(tx, userId, otherId);
    const where = and(samePair(userId, otherId), eq(friendship.requestedBy, otherId), isNull(friendship.acceptedAt));
    const changed = accept ? await tx.update(friendship).set({ acceptedAt: new Date() }).where(where).returning() : await tx.delete(friendship).where(where).returning();
    if (!changed.length) throw new Refused("That request is no longer waiting.");
    await untell(tx, { userId, actorId: otherId, kind: "friend-request" });
    if (accept) await tell(tx, { userId: otherId, kind: "friend-accepted", actorId: userId });
    return accept ? `You and ${other.name} are now friends.` : "Request declined. They aren’t told.";
  });
}
/** Ends a friendship, or withdraws a request you sent. */
export function removeFriend(userId: string, otherId: string) {
  return db.transaction(async tx => {
    const other = await bothMembers(tx, userId, otherId);
    const [gone] = await tx.delete(friendship).where(and(samePair(userId, otherId), or(isNotNull(friendship.acceptedAt), eq(friendship.requestedBy, userId)))).returning();
    if (!gone) throw new Refused("There is nothing to remove.");
    if (!gone.acceptedAt) await untell(tx, { userId: otherId, actorId: userId, kind: "friend-request" });
    return gone.acceptedAt ? `${other.name} is no longer in your friends.` : "Request withdrawn.";
  });
}
async function blockWithin(tx: Transaction, userId: string, otherId: string) {
  const other = await bothMembers(tx, userId, otherId);
  await tx.delete(friendship).where(samePair(userId, otherId));
  await tx.insert(memberBlock).values({ userId, blockedId: otherId }).onConflictDoNothing();
  return other;
}
export async function blockMember(userId: string, otherId: string) {
  const other = await db.transaction(tx => blockWithin(tx, userId, otherId));
  return `${other.name} is blocked. You won’t see their messages in shared rooms, and neither of you can write to the other privately.`;
}
export async function unblockMember(userId: string, otherId: string) {
  const gone = await db.delete(memberBlock).where(and(eq(memberBlock.userId, userId), eq(memberBlock.blockedId, otherId))).returning();
  if (!gone.length) throw new Refused("That person isn’t blocked.");
}
const preferences = z.object({ directMessages: z.enum(["everyone", "friends", "nobody"], "Choose who can write to you."), friendRequests: z.boolean(), searchable: z.boolean(), presence: z.enum(["everyone", "friends", "nobody"], "Choose who can see that you’re online.").optional(), mentions: z.boolean().optional() });
export async function savePreference(userId: string, input: unknown) {
  const values = preferences.parse(input);
  await db.insert(communityPreference).values({ userId, ...values }).onConflictDoUpdate({ target: communityPreference.userId, set: values });
}
export const openConversation = (userId: string, otherId: string) => db.transaction(async tx => {
  const room = await getOrCreateDirectConversationInTransaction(tx, userId, otherId);
  await showConversation(tx, userId, room.slug);
  return room;
});

/** The text is copied into the report, so removing the message later doesn't remove the evidence. */
export function reportMessage(userId: string, { roomSlug, messageId, reason, block }: { roomSlug: string; messageId: number; reason: string; block: boolean }) {
  return db.transaction(async tx => {
    const why = reason.trim();
    if (why.length < 3 || why.length > 500) throw new Refused("Say what’s wrong, in 3 to 500 characters.");
    // Reading it the normal way proves the reporter can see it.
    const message = await loadChatMessageInTransaction(tx, userId, { roomSlug, messageId });
    if (message.isOwn) throw new Refused("That’s your own message. You can delete it.");
    if (message.deleted || message.content === null) throw new Refused("That message was already removed.");
    await tx.select({ id: user.id }).from(user).where(eq(user.id, userId)).for("update");
    const [{ authorId, scope, name, slug }] = await tx.select({ authorId: chatMessage.authorUserId, scope: chatRoom.scope, name: chatRoom.name, slug: chatRoom.slug }).from(chatMessage).innerJoin(chatRoom, eq(chatRoom.id, chatMessage.roomId)).where(eq(chatMessage.id, messageId));
    const [already] = await tx.select({ id: messageReport.id }).from(messageReport).where(and(eq(messageReport.reporterId, userId), eq(messageReport.messageId, messageId), isNull(messageReport.resolvedAt)));
    if (!already) {
      const [{ recent }] = await tx.select({ recent: count() }).from(messageReport).where(and(eq(messageReport.reporterId, userId), gt(messageReport.createdAt, sql`now() - interval '10 minutes'`)));
      if (recent >= REPORT_LIMIT) throw new Refused("You’ve sent many reports. Wait a few minutes before sending another.");
      await tx.insert(messageReport).values({ reporterId: userId, subjectId: authorId, messageId, roomName: scope === "direct" ? "Private conversation" : globalChatRoomLabel({ scope, name, slug }), evidence: message.content, reason: why });
    }
    if (block) await blockWithin(tx, userId, authorId);
    return `${already ? "You already reported this message." : "Thank you. Your report was sent to the site’s staff."}${block ? ` ${message.authorName} is blocked.` : ""}`;
  });
}

// ---------------------------------------------------------------- moderation

export async function openReportCount() {
  const [{ waiting }] = await db.select({ waiting: count() }).from(messageReport).where(isNull(messageReport.resolvedAt));
  return waiting;
}
export async function listReports(resolved: boolean) {
  const reporter = alias(user, "reporter"), subject = alias(user, "subject"), staff = alias(user, "staff");
  return db.select({
    report: messageReport, reporter: reporter.name, subject: subject.name, staff: staff.name, scope: chatRoom.scope, slug: chatRoom.slug, status: chatMessage.status, sentAt: chatMessage.createdAt,
    earlier: sql<number>`(select count(*)::int from platform.message_report other where other.subject_id = ${messageReport.subjectId} and other.id <> ${messageReport.id})`,
  }).from(messageReport).innerJoin(reporter, eq(reporter.id, messageReport.reporterId)).innerJoin(subject, eq(subject.id, messageReport.subjectId))
    .leftJoin(staff, eq(staff.id, messageReport.resolvedBy)).leftJoin(chatMessage, eq(chatMessage.id, messageReport.messageId)).leftJoin(chatRoom, eq(chatRoom.id, chatMessage.roomId))
    .where(resolved ? isNotNull(messageReport.resolvedAt) : isNull(messageReport.resolvedAt)).orderBy(resolved ? desc(messageReport.resolvedAt) : asc(messageReport.id)).limit(100);
}

/** Closes every open report about the same message, since they all get the same answer. */
export function decideReport(staffId: string, reportId: number, { remove, note, pauseDays }: { remove: boolean; note: string; pauseDays: number | null | undefined }) {
  return db.transaction(async tx => {
    await confirmPermission(tx, staffId, "community.moderate");
    const [report] = await tx.select().from(messageReport).where(eq(messageReport.id, reportId)).for("update");
    if (!report || report.resolvedAt) throw new Refused("That report was already closed.");
    if (report.subjectId === staffId) throw new Refused("Someone else needs to decide a report about you.");
    const words = note.trim();
    if (words.length < 3 || words.length > 500) throw new Refused("Add a short note about your decision.");
    if (remove) {
      const [message] = report.messageId ? await tx.select({ id: chatMessage.id, status: chatMessage.status, scope: chatRoom.scope, slug: chatRoom.slug }).from(chatMessage).innerJoin(chatRoom, eq(chatRoom.id, chatMessage.roomId)).where(eq(chatMessage.id, report.messageId)).for("update", { of: chatMessage }) : [];
      if (!message) throw new Refused("That message no longer exists.");
      if (message.scope !== "global") throw new Refused("Only messages in shared rooms can be removed here.");
      if (message.status === "active") {
        await tx.update(chatMessage).set({ status: "deleted", deletedAt: sql`clock_timestamp()`, deletedByUserId: staffId, deletionReason: words }).where(eq(chatMessage.id, message.id));
        await tell(tx, { userId: report.subjectId, kind: "message-removed", messageId: message.id, detail: words });
        await publishChatMessageInvalidationInTransaction(tx, message.slug, message.id);
      }
    }
    if (pauseDays !== undefined) await restrictWithin(tx, staffId, report.subjectId, pauseDays, words);
    const resolution = `${remove ? "Message removed" : pauseDays !== undefined ? "Posting paused" : "No action"}: ${words}`;
    const same = and(isNull(messageReport.resolvedAt), report.messageId ? eq(messageReport.messageId, report.messageId) : eq(messageReport.id, reportId));
    const closed = await tx.update(messageReport).set({ resolvedAt: new Date(), resolvedBy: staffId, resolution }).where(same).returning({ id: messageReport.id });
    await recordEvent(tx, { actorId: staffId, targetId: report.subjectId, action: "community.report-decided", subject: report.roomName, reason: words, resulting: { removed: remove, reports: closed.length } });
    return closed.length > 1 ? `${closed.length} reports about this message are closed.` : "The report is closed.";
  });
}

/** `days` null means until someone lifts it. */
async function restrictWithin(tx: Transaction, staffId: string, userId: string, days: number | null, reason: string) {
  const staff = await confirmPermission(tx, staffId, "community.restrict");
  if (days !== null && (!Number.isInteger(days) || days < 1 || days > 365)) throw new Refused("Choose between 1 and 365 days.");
  if (reason.trim().length < 3 || reason.length > 500) throw new Refused("Give a reason. The member will see it.");
  const person = await bothMembers(tx, staffId, userId), theirs = await authorityOf(tx, userId);
  if (theirs.owner) throw new Refused("The Website Owner can’t be paused.");
  if (theirs.roles.includes("admin") && !staff.owner && staff.ownerExists) throw new Refused("Only the Website Owner can pause an administrator.");
  if (theirs.permissions.size && !staff.owner && !staff.roles.includes("admin")) throw new Refused("Only an administrator can pause another staff member.");
  await tx.update(memberRestriction).set({ liftedAt: new Date(), liftedBy: staffId }).where(and(eq(memberRestriction.userId, userId), restrictionIsActive()));
  await tx.insert(memberRestriction).values({ userId, reason: reason.trim(), createdBy: staffId, expiresAt: days === null ? null : new Date(Date.now() + days * 86_400_000) });
  await tell(tx, { userId, kind: "posting-paused", detail: reason.trim() });
  await recordEvent(tx, { actorId: staffId, targetId: userId, action: "community.posting-paused", subject: person.name, reason: reason.trim(), resulting: { days: days ?? "until lifted" } });
  return person;
}
export const restrictMember = (staffId: string, userId: string, days: number | null, reason: string) =>
  db.transaction(async tx => `${(await restrictWithin(tx, staffId, userId, days, reason)).name} can’t post in The Commons ${days === null ? "until you lift it" : `for ${days} ${days === 1 ? "day" : "days"}`}.`);
export function liftRestriction(staffId: string, id: number) {
  return db.transaction(async tx => {
    await confirmPermission(tx, staffId, "community.restrict");
    const [row] = await tx.update(memberRestriction).set({ liftedAt: new Date(), liftedBy: staffId }).where(and(eq(memberRestriction.id, id), restrictionIsActive())).returning();
    if (!row) throw new Refused("That pause already ended.");
    if (row.userId === staffId) throw new Refused("Someone else needs to lift a pause on you.");
    await recordEvent(tx, { actorId: staffId, targetId: row.userId, action: "community.pause-lifted" });
  });
}
export async function listRestrictions() {
  const member = alias(user, "member"), staff = alias(user, "staff");
  const rows = await db.select({ restriction: memberRestriction, member: member.name, staff: staff.name, active: sql<boolean>`${restrictionIsActive()}` }).from(memberRestriction)
    .innerJoin(member, eq(member.id, memberRestriction.userId)).leftJoin(staff, eq(staff.id, memberRestriction.createdBy)).orderBy(desc(memberRestriction.id)).limit(100);
  return rows.sort((a, b) => Number(b.active) - Number(a.active));
}
export async function memberByUsername(search: string) {
  const [row] = await db.select({ id: user.id }).from(user).where(sql`lower("user"."username") = lower(${search.trim()})`);
  if (!row) throw new Refused("No member has that username.");
  return row.id;
}

// --------------------------------------------------------------------- rooms

export const listRooms = () => db.select({ id: chatRoom.id, slug: chatRoom.slug, name: chatRoom.name, archived: chatRoom.isArchived, staffOnly: sql<boolean>`exists (select 1 from platform.announcement_room a where a.room_id = "chat_room"."id")`, messages: sql<number>`(select count(*)::int from chat_message where chat_message.room_id = "chat_room"."id")` })
  .from(chatRoom).where(eq(chatRoom.scope, "global")).orderBy(asc(chatRoom.isArchived), asc(chatRoom.id));
const roomName = (value: string) => {
  const name = value.trim().replace(/\s+/g, " ");
  if (name.length < 2 || name.length > 60) throw new Refused("Use a name of 2 to 60 characters.");
  return name;
};
async function nameIsFree(tx: Transaction, name: string, except = 0) {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext('serrian-commons-rooms'))`);
  const [taken] = await tx.select({ id: chatRoom.id }).from(chatRoom).where(and(eq(chatRoom.scope, "global"), sql`lower(${chatRoom.name}) = lower(${name})`, sql`${chatRoom.id} <> ${except}`));
  if (taken) throw new Refused("Another room already has that name.");
}
export function addRoom(staffId: string, value: string) {
  return db.transaction(async tx => {
    await confirmPermission(tx, staffId, "community.rooms");
    const name = roomName(value); await nameIsFree(tx, name);
    // The address never changes afterwards, so links keep working when a room is renamed.
    const base = "commons-" + (name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50).replace(/-+$/, "") || "room");
    let slug = base;
    for (let n = 2; (await tx.select({ id: chatRoom.id }).from(chatRoom).where(eq(chatRoom.slug, slug))).length; n++) slug = `${base}-${n}`;
    await tx.insert(chatRoom).values({ slug, name, scope: "global", campaignId: null, isArchived: false });
    await publishChatDirectoryInvalidationInTransaction(tx);
    await recordEvent(tx, { actorId: staffId, action: "community.room-added", subject: name });
    return slug;
  });
}
export function changeRoom(staffId: string, id: number, change: { name: string } | { archived: boolean } | { staffOnly: boolean }) {
  return db.transaction(async tx => {
    await confirmPermission(tx, staffId, "community.rooms");
    const [room] = await tx.select().from(chatRoom).where(and(eq(chatRoom.id, id), eq(chatRoom.scope, "global"))).for("update");
    if (!room) throw new Refused("That room can’t be found.");
    if ("name" in change) {
      const name = roomName(change.name); await nameIsFree(tx, name, id);
      await tx.update(chatRoom).set({ name, updatedAt: new Date() }).where(eq(chatRoom.id, id));
      await recordEvent(tx, { actorId: staffId, action: "community.room-renamed", subject: name, previous: { name: room.name }, resulting: { name } });
    } else if ("staffOnly" in change) {
      if (change.staffOnly) await tx.insert(announcementRoom).values({ roomId: id }).onConflictDoNothing();
      else await tx.delete(announcementRoom).where(eq(announcementRoom.roomId, id));
      await recordEvent(tx, { actorId: staffId, action: change.staffOnly ? "community.room-staff-only" : "community.room-open-to-all", subject: room.name });
    } else {
      await tx.update(chatRoom).set({ isArchived: change.archived, updatedAt: new Date() }).where(eq(chatRoom.id, id));
      await recordEvent(tx, { actorId: staffId, action: change.archived ? "community.room-archived" : "community.room-reopened", subject: room.name });
    }
    await publishChatDirectoryInvalidationInTransaction(tx);
  });
}

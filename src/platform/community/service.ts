import "server-only";
import { and, asc, count, desc, eq, gt, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";
import { db } from "@/db";
import { user } from "@/db/auth-schema";
import { chatMessage, chatRoom } from "@/db/chat-schema";
import { memberProfile } from "@/db/platform/authority";
import { boardEntry, communityPreference, friendship, memberBlock, memberRestriction, messageReport, messageVersion } from "@/db/platform/community";
import { CHAT_RATE_WINDOW_MAX_MESSAGES, ChatError, normalizeChatContent } from "@/features/chat/chat";
import { assertChatHomeRoom, type ChatHome } from "@/features/chat/chat-home";
import { getOrCreateDirectConversationInTransaction, loadChatMessageInTransaction } from "@/features/chat/chat-service";
import { globalChatRoomLabel } from "@/features/chat/chat-routes";
import { publishChatMessageInvalidationInTransaction } from "@/features/chat/chat-live-events";
import { authorityOf, confirmPermission, Refused, type Transaction } from "../authority/core";
import { recordEvent } from "../authority/history";
import { tell, tellMentioned, untell } from "./notices";
import { mentionedNames } from "./pulse";
import { showConversation } from "./reading";
import { postTitle } from "./replies";
import { assertMayPost, blockBetween, friendshipOf, preferenceOf, restrictionIsActive } from "./rules";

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

/** Changes the reader's own words. What they replaced is kept, so an edit can't hide something that was reported. */
export function editMessage(userId: string, home: ChatHome, input: { roomSlug: string; messageId: number; content: string; title?: string }) {
  return db.transaction(async tx => {
    const content = normalizeChatContent(input.content), before = await loadChatMessageInTransaction(tx, userId, input);
    if (!before.isOwn) throw new ChatError("MODERATION_DENIED", "You can only edit your own messages.");
    const [row] = await tx.select({ content: chatMessage.content, status: chatMessage.status, room: { id: chatRoom.id, slug: chatRoom.slug, scope: chatRoom.scope, campaignId: chatRoom.campaignId, archived: chatRoom.isArchived } })
      .from(chatMessage).innerJoin(chatRoom, eq(chatRoom.id, chatMessage.roomId)).where(eq(chatMessage.id, before.id)).for("update", { of: chatMessage });
    assertChatHomeRoom(home, row.room);
    if (row.status !== "active") throw new ChatError("MESSAGE_UNAVAILABLE", "That message was removed.");
    if (row.room.archived) throw new ChatError("ROOM_ARCHIVED", "This conversation is archived, so its messages stay as they are.");
    await assertMayPost(tx, userId, row.room);
    const oldTitle = before.extra?.title ?? null, title = oldTitle === null ? null : postTitle(input.title ?? oldTitle);
    if (content === row.content && title === oldTitle) return before;
    const [{ recent }] = await tx.select({ recent: count() }).from(messageVersion).innerJoin(chatMessage, eq(chatMessage.id, messageVersion.messageId))
      .where(and(eq(chatMessage.authorUserId, userId), gt(messageVersion.replacedAt, sql`now() - interval '1 minute'`)));
    if (recent >= CHAT_RATE_WINDOW_MAX_MESSAGES) throw new ChatError("RATE_LIMITED", "You’ve made many edits. Wait a minute before the next one.");
    await tx.insert(messageVersion).values({ messageId: before.id, content: oldTitle === null ? row.content : `${oldTitle}\n\n${row.content}` });
    await tx.update(chatMessage).set({ content }).where(eq(chatMessage.id, before.id));
    if (title !== oldTitle) await tx.update(boardEntry).set({ title }).where(eq(boardEntry.messageId, before.id));
    // People named for the first time hear about it. Those named before already did.
    const named = new Set(mentionedNames(row.content));
    await tellMentioned(tx, userId, row.room, { id: before.id, content: mentionedNames(content).filter(name => !named.has(name)).map(name => "@" + name).join(" ") });
    await publishChatMessageInvalidationInTransaction(tx, row.room.slug, before.id);
    return loadChatMessageInTransaction(tx, userId, input);
  });
}

async function mayReport(tx: Transaction, userId: string, reason: string) {
  const why = reason.trim();
  if (why.length < 3 || why.length > 500) throw new Refused("Say what’s wrong, in 3 to 500 characters.");
  await tx.select({ id: user.id }).from(user).where(eq(user.id, userId)).for("update");
  const [{ recent }] = await tx.select({ recent: count() }).from(messageReport).where(and(eq(messageReport.reporterId, userId), gt(messageReport.createdAt, sql`now() - interval '10 minutes'`)));
  if (recent >= REPORT_LIMIT) throw new Refused("You’ve sent many reports. Wait a few minutes before sending another.");
  return why;
}
/** For behavior that isn't one message. Staff see what the profile said at the time. */
export function reportMember(userId: string, otherId: string, reason: string) {
  return db.transaction(async tx => {
    const why = await mayReport(tx, userId, reason), other = await bothMembers(tx, userId, otherId);
    const [profile] = await tx.select({ bio: memberProfile.bio }).from(memberProfile).where(eq(memberProfile.userId, otherId));
    await tx.insert(messageReport).values({ reporterId: userId, subjectId: otherId, messageId: null, roomName: "Profile", evidence: profile?.bio || "This member has no bio.", reason: why });
    return `Thank you. Your report about ${other.name} was sent to the site’s staff.`;
  });
}

/** The text is copied into the report, so removing the message later doesn't remove the evidence. */
export function reportMessage(userId: string, { roomSlug, messageId, reason, block }: { roomSlug: string; messageId: number; reason: string; block: boolean }) {
  return db.transaction(async tx => {
    const why = await mayReport(tx, userId, reason);
    // Reading it the normal way proves the reporter can see it.
    const message = await loadChatMessageInTransaction(tx, userId, { roomSlug, messageId });
    if (message.isOwn) throw new Refused("That’s your own message. You can delete it.");
    if (message.deleted || message.content === null) throw new Refused("That message was already removed.");
    const [{ authorId, scope, name, slug }] = await tx.select({ authorId: chatMessage.authorUserId, scope: chatRoom.scope, name: chatRoom.name, slug: chatRoom.slug }).from(chatMessage).innerJoin(chatRoom, eq(chatRoom.id, chatMessage.roomId)).where(eq(chatMessage.id, messageId));
    const [already] = await tx.select({ id: messageReport.id }).from(messageReport).where(and(eq(messageReport.reporterId, userId), eq(messageReport.messageId, messageId), isNull(messageReport.resolvedAt)));
    if (!already) {
      await tx.insert(messageReport).values({ reporterId: userId, subjectId: authorId, messageId, roomName: scope === "direct" ? "Private conversation" : globalChatRoomLabel({ scope, name, slug }), evidence: message.extra?.title ? `${message.extra.title}\n\n${message.content}` : message.content, reason: why });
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
    versions: sql<string[]>`array(select v.content from platform.message_version v where v.message_id = ${messageReport.messageId} order by v.id desc limit 10)`,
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

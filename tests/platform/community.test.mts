// Friends, blocks, privacy, reports, pauses and rooms, run through the same chat service the site uses.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { loadEnvironment } from "../../tools/lib/database.mjs";
import { createTestDatabase } from "../../tools/test-database.mjs";

process.env.DATABASE_URL = await createTestDatabase("community", loadEnvironment());
const { db, pool } = await import("@/db");
const chat = await import("@/features/chat/chat-service"), community = await import("@/platform/community/service"), rooms = await import("@/platform/community/rooms");
const { readPeople } = await import("@/platform/community/people");
const found = async (reader: string, words: string) => (await readPeople(reader, words)).members.map(member => member.id);

const rows = async <T = Record<string, unknown>,>(text: string, values: unknown[] = []) => (await pool.query(text, values)).rows as T[];
const one = async <T = Record<string, unknown>,>(text: string, values: unknown[] = []) => (await rows<T>(text, values))[0];
async function person(id: string, ...roles: string[]) {
  await rows(`insert into "user" (id, name, email, username, display_username) values ($1,$1,$2,$1,$1)`, [id, id + "@example.test"]);
  for (const role of roles) await rows("insert into user_role (user_id, role) values ($1,$2)", [id, role]);
}
/** Messages are limited to one a second. Age the author's earlier ones instead of waiting. */
async function say(author: string, roomSlug: string, content: string) {
  await rows("update chat_message set created_at = created_at - interval '2 minutes' where author_user_id=$1", [author]);
  return (await chat.postChatMessage(author, { roomSlug, content, clientRequestId: randomUUID() })).message;
}
const read = async (reader: string, roomSlug: string) => (await chat.loadChatHistory(reader, { roomSlug })).messages.map(message => message.content);
const refused = (work: Promise<unknown>, words: RegExp) => assert.rejects(work, (error: Error) => { assert.match(error.message, words); return true; });

before(async () => {
  // Mixed case on purpose: a pair is stored in plain character order, which differs from most languages.
  await person("owner", "admin", "god"); await person("admin2", "admin"); await person("Bryn", "player"); await person("anselm", "player"); await person("cato", "player"); await person("moderator", "player");
  await rows("insert into platform.website_owner (singleton, user_id) values (true,'owner')");
  const role = await one<{ id: string }>("insert into platform.staff_role (name, description, permissions) values ('Moderators', '', '{admin.enter,community.moderate,community.restrict}') returning id");
  await rows("insert into platform.staff_assignment (role_id, user_id) values ($1,'moderator')", [role.id]);
  await rows("insert into chat_room (slug, name, scope) values ('crossroads','The Crossroads','global') on conflict do nothing");
});
after(() => pool.end());

test("friends: ask, answer, both at once, and withdraw", async () => {
  await community.askFriend("Bryn", "anselm");
  await refused(community.askFriend("Bryn", "anselm"), /still waiting/);
  await refused(community.answerFriend("Bryn", "anselm", true), /no longer waiting/);
  assert.match(await community.askFriend("anselm", "Bryn"), /now friends/);
  assert.equal((await rows("select * from platform.friendship")).length, 1);
  assert.deepEqual((await readPeople("Bryn")).known.map(row => [row.name, row.relation]), [["anselm", "friend"]]);
  await community.removeFriend("Bryn", "anselm");
  const both = await Promise.allSettled([community.askFriend("Bryn", "cato"), community.askFriend("cato", "Bryn")]);
  assert.deepEqual(both.map(result => result.status), ["fulfilled", "fulfilled"]);
  assert.equal((await one<{ accepted: boolean }>("select accepted_at is not null as accepted from platform.friendship")).accepted, true);
  await community.removeFriend("cato", "Bryn");
  await refused(community.askFriend("Bryn", "Bryn"), /own account/);
});

test("privacy choices decide who can write, ask and find", async () => {
  await community.savePreference("cato", { directMessages: "friends", friendRequests: true, searchable: false });
  assert.deepEqual(await found("Bryn", "cato"), []);
  assert.deepEqual(await chat.searchDirectMessageUsers("Bryn", "cato"), []);
  await refused(chat.getOrCreateDirectConversation("Bryn", "cato"), /only takes new messages from friends/);
  await community.askFriend("Bryn", "cato"); await community.answerFriend("cato", "Bryn", true);
  assert.deepEqual((await chat.searchDirectMessageUsers("Bryn", "cato")).map(row => row.userId), ["cato"]);
  assert.deepEqual(await found("Bryn", "CAT"), ["cato"]);
  const room = await chat.getOrCreateDirectConversation("Bryn", "cato");
  await community.savePreference("cato", { directMessages: "nobody", friendRequests: false, searchable: true });
  assert.equal((await chat.getOrCreateDirectConversation("Bryn", "cato")).slug, room.slug, "an existing conversation stays open");
  await say("Bryn", room.slug, "Still here");
  await refused(community.askFriend("anselm", "cato"), /isn’t taking friend requests/);
  await refused(community.savePreference("cato", { directMessages: "strangers", friendRequests: true, searchable: true }), /Choose who can write/);
  assert.deepEqual(await found("anselm", "cato"), ["cato"]);
});

test("a block hides shared messages from the person who blocked and stops private ones both ways", async () => {
  const room = await chat.getOrCreateDirectConversation("Bryn", "cato");
  const first = await say("cato", "crossroads", "Hello from Cato"); await say("Bryn", "crossroads", "Hello from Bryn");
  await community.blockMember("Bryn", "cato");
  assert.equal((await rows("select 1 from platform.friendship")).length, 0);
  assert.deepEqual(await read("Bryn", "crossroads"), ["Hello from Bryn"]);
  await refused(chat.loadChatMessage("Bryn", { roomSlug: "crossroads", messageId: first.id }), /unavailable/);
  assert.deepEqual(await read("cato", "crossroads"), ["Hello from Cato", "Hello from Bryn"]);
  await refused(say("Bryn", room.slug, "x"), /You blocked this person/); await refused(say("cato", room.slug, "x"), /isn’t taking messages from you/);
  assert.deepEqual(await found("cato", "Bryn"), []);
  await refused(community.askFriend("cato", "Bryn"), /isn’t taking friend requests/);
  await community.blockMember("cato", "owner");
  assert.ok((await read("owner", "crossroads")).includes("Hello from Cato"), "blocking a moderator doesn't hide you from them");
  await community.unblockMember("cato", "owner"); await community.unblockMember("Bryn", "cato");
  await say("Bryn", room.slug, "Peace?");
});

test("reports keep the text, close together and remove only shared messages", async () => {
  const bad = await say("cato", "crossroads", "Something unkind");
  const send = (reporter: string, block = false) => community.reportMessage(reporter, { roomSlug: "crossroads", messageId: bad.id, reason: "Unkind", block });
  await refused(send("cato"), /your own message/);
  assert.match(await send("anselm", true), /sent to the site’s staff\. cato is blocked/);
  await refused(send("anselm"), /unavailable/);
  await send("Bryn"); assert.match(await send("Bryn"), /already reported/);
  assert.equal(await community.openReportCount(), 2);
  await rows("update chat_message set content='edited' where id=$1", [bad.id]);
  const [{ report }] = await community.listReports(false);
  assert.equal(report.evidence, "Something unkind");
  await refused(community.decideReport("Bryn", report.id, { remove: true, note: "No right to", pauseDays: undefined }), /permission/);
  assert.match(await community.decideReport("moderator", report.id, { remove: true, note: "Be kind here", pauseDays: 1 }), /2 reports/);
  assert.equal(await community.openReportCount(), 0);
  assert.deepEqual(await one("select status, deleted_by_user_id, deletion_reason from chat_message where id=$1", [bad.id]), { status: "deleted", deleted_by_user_id: "moderator", deletion_reason: "Be kind here" });
  await refused(community.decideReport("owner", report.id, { remove: false, note: "Again", pauseDays: undefined }), /already closed/);
  await community.unblockMember("anselm", "cato");
});

test("a private message can be reported but not removed by staff, and outsiders can't report what they can't read", async () => {
  const room = await chat.getOrCreateDirectConversation("Bryn", "cato"), [{ id }] = await rows<{ id: number }>("select id from chat_message where content='Peace?'");
  await refused(community.reportMessage("anselm", { roomSlug: room.slug, messageId: id, reason: "Curious", block: false }), /unavailable|access/i);
  await community.reportMessage("cato", { roomSlug: room.slug, messageId: id, reason: "Pestering", block: false });
  const [{ report }] = await community.listReports(false);
  assert.equal(report.roomName, "Private conversation");
  await refused(community.decideReport("moderator", report.id, { remove: true, note: "Try", pauseDays: undefined }), /shared rooms/);
  assert.equal((await one<{ status: string }>("select status from chat_message where id=$1", [id])).status, "active");
  await community.decideReport("moderator", report.id, { remove: false, note: "Harmless", pauseDays: undefined });
});

test("a pause stops shared and private posting, never a Campaign, and ends on time", async () => {
  await refused(say("cato", "crossroads", "Am I paused?"), /posting is paused until .+ Reason: Be kind here/);
  const campaign = await one<{ id: number }>(`insert into campaign (name,overview,attribute_points,skill_points,max_starting_skill,points_to_unlock_next_tier,max_points_in_skill,starting_credit_amount,currency_system,fate_point_method,assigned_fate_points,created_by_user_id)
    values ('Ashfall','',0,0,0,0,100,0,'Credits','Assigned',0,'cato') returning id`);
  const { slug } = await db.transaction(tx => chat.synchronizeCampaignGeneralChatRoomInTransaction(tx, { campaignId: campaign.id, campaignName: "Ashfall" }));
  assert.equal((await say("cato", slug, "Roll for Initiative")).content, "Roll for Initiative");
  await rows("update platform.member_restriction set expires_at = now() - interval '1 minute' where user_id='cato'");
  await say("cato", "crossroads", "Back again");
  await community.restrictMember("moderator", "cato", null, "Until we talk");
  await refused(say("cato", "crossroads", "Hm"), /posting is paused\. Reason: Until we talk/);
  const active = (await community.listRestrictions()).filter(row => row.active);
  assert.equal(active.length, 1);
  await community.liftRestriction("moderator", active[0].restriction.id);
  await refused(community.liftRestriction("moderator", active[0].restriction.id), /already ended/);
  await say("cato", "crossroads", "Thank you");
});

test("staff limits: the Owner, administrators, fellow staff and yourself", async () => {
  await refused(community.restrictMember("moderator", "owner", 1, "No reason"), /Website Owner can’t be paused/);
  await refused(community.restrictMember("moderator", "admin2", 1, "No reason"), /Only the Website Owner can pause an administrator/);
  await refused(community.restrictMember("moderator", "moderator", 1, "No reason"), /own account/);
  await refused(community.restrictMember("Bryn", "cato", 1, "No reason"), /permission/);
  await refused(community.restrictMember("moderator", "cato", 0, "No reason"), /between 1 and 365/);
  await community.restrictMember("admin2", "moderator", 1, "Cooling off");
  const mine = (await community.listRestrictions()).find(row => row.active)!;
  await refused(community.liftRestriction("moderator", mine.restriction.id), /Someone else/);
  await community.liftRestriction("owner", mine.restriction.id);
  const own = await say("moderator", "crossroads", "I said something");
  await community.reportMessage("Bryn", { roomSlug: "crossroads", messageId: own.id, reason: "Staff too", block: false });
  const [{ report }] = await community.listReports(false);
  await refused(community.decideReport("moderator", report.id, { remove: false, note: "I’m innocent", pauseDays: undefined }), /Someone else/);
  await community.decideReport("owner", report.id, { remove: false, note: "Fine", pauseDays: undefined });
});

test("rooms: add, rename without moving, archive and reopen", async () => {
  await refused(rooms.addRoom("moderator", "Tables"), /permission/);
  const slug = await rooms.addRoom("owner", "Looking for a Table!");
  assert.equal(slug, "commons-looking-for-a-table");
  await refused(rooms.addRoom("owner", "looking for a table!"), /already has that name/);
  const room = (await rooms.listRooms()).find(row => row.slug === slug)!;
  await say("Bryn", slug, "Two seats open");
  await rooms.changeRoom("owner", room.id, { name: "Find a Table" });
  assert.equal(await rooms.addRoom("owner", "Looking for a table"), slug + "-2");
  await rooms.changeRoom("owner", room.id, { archived: true });
  await refused(say("Bryn", slug, "Hello?"), /archived/);
  assert.deepEqual(await read("anselm", slug), ["Two seats open"]);
  await rooms.changeRoom("owner", room.id, { archived: false });
  await say("Bryn", slug, "Open again");
  const events = (await rows<{ action: string }>("select action from platform.admin_event where action like 'community.%' order by id")).map(row => row.action);
  for (const action of ["community.report-decided", "community.posting-paused", "community.pause-lifted", "community.room-added", "community.room-renamed", "community.room-archived", "community.room-reopened"]) assert.ok(events.includes(action), action);
});

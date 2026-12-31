// Global Chat, the board, replies, edits, member cards and profile reports, through the services the site uses.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { loadEnvironment } from "../../tools/lib/database.mjs";
import { createTestDatabase } from "../../tools/test-database.mjs";

process.env.DATABASE_URL = await createTestDatabase("board", loadEnvironment());
const { pool } = await import("@/db");
const chat = await import("@/features/chat/chat-service"), community = await import("@/platform/community/service"), rooms = await import("@/platform/community/rooms");
const reading = await import("@/platform/community/reading"), people = await import("@/platform/community/people"), { listPosts } = await import("@/platform/community/board");

const rows = async <T = Record<string, unknown>,>(text: string, values: unknown[] = []) => (await pool.query(text, values)).rows as T[];
async function person(id: string, ...roles: string[]) {
  await rows(`insert into "user" (id, name, email, username, display_username) values ($1,$1,$2,$1,$1)`, [id, id + "@example.test"]);
  for (const role of roles) await rows("insert into user_role (user_id, role) values ($1,$2)", [id, role]);
}
type Extra = { post?: number; replyTo?: number; title?: string };
async function say(author: string, roomSlug: string, content: string, extra: Extra = {}) {
  await rows("update chat_message set created_at = created_at - interval '2 minutes' where author_user_id=$1", [author]);
  return (await chat.postChatMessage(author, { roomSlug, content, clientRequestId: randomUUID(), ...extra })).message;
}
const refused = (work: Promise<unknown>, words: RegExp) => assert.rejects(work, (error: Error) => { assert.match(error.message, words); return true; });
const commons = { kind: "commons" } as const, { GLOBAL_CHAT } = rooms, GROUP = "commons-looking-for-group", NEWS = "commons-announcements";
const inside = async (reader: string, post: number, roomSlug = GROUP) => (await chat.loadChatHistory(reader, { roomSlug, post })).messages.map(message => message.content);
const kinds = async (userId: string) => (await reading.noticesOf(userId)).map(notice => notice.kind);
const titles = async (reader: string) => (await listPosts(reader, { roomSlug: GROUP })).posts.map(post => post.title);

before(async () => {
  await person("owner", "admin", "god"); for (const id of ["ada", "ben", "cal", "dee"]) await person(id, "player");
  await rows("insert into website_owner (singleton, user_id) values (true,'owner')");
  await rows("delete from chat_room where scope='global'");
});
after(() => pool.end());

test("Global Chat and the board are there from the first visit, and come back if a transfer removes them", async () => {
  await Promise.all([rooms.readyRooms(), rooms.readyRooms()]);
  const list = await rooms.listRooms();
  assert.deepEqual(list.map(room => [room.name, room.board, room.staffOnly]), [["Global Chat", false, false], ["Looking for Group", true, false], ["Game Discussions", true, false], ["World Building", true, false], ["Help and Questions", true, false], ["Announcements", true, true], ["Advertisements", true, false]]);
  assert.equal(list[0].id, 1, "the same number the original site gives its shared room");
  for (const change of [{ archived: true }, { staffOnly: true }]) await assert.rejects(rooms.changeRoom("owner", 1, change as { archived: boolean }));
  await rows("delete from chat_room where scope='global'"); await rows("insert into chat_room (id, slug, name, scope) values (1,'crossroads','The Crossroads','global')");
  await say("ada", GLOBAL_CHAT, "An old line"); await rooms.readyRooms();
  assert.equal((await rooms.listRooms()).length, 7); assert.equal((await rooms.listRooms())[0].name, "Global Chat");
  assert.equal((await chat.loadChatHistory("ben", { roomSlug: GLOBAL_CHAT })).messages[0].content, "An old line");
  const help = (await rooms.listRooms()).find(room => room.slug === "commons-help")!;
  await rooms.changeRoom("owner", help.id, { name: "Ask Away", about: "Any question" }); await rooms.changeRoom("owner", help.id, { archived: true }); await rooms.readyRooms();
  const kept = (await rooms.listRooms()).find(room => room.id === help.id)!; assert.deepEqual([kept.name, kept.about, kept.archived], ["Ask Away", "Any question", true], "staff choices stay");
  await rooms.changeRoom("owner", help.id, { archived: false }); await rooms.changeRoom("owner", help.id, { earlier: true });
  assert.deepEqual((await rooms.listRooms()).map(room => room.name).slice(3, 5), ["Ask Away", "World Building"]);
});

let post = 0;
test("a post has a title and its own replies, and the newest activity comes first", async () => {
  await refused(say("ada", GROUP, "No title"), /title of 3 to 120/); await refused(say("ada", GLOBAL_CHAT, "Titled", { title: "In the chat" }), /Posts belong on the board/);
  const first = await say("ada", GROUP, "Two seats open", { title: "  Thursday   table " }); post = first.id;
  const other = await say("ben", GROUP, "Any night works", { title: "Looking for a table" });
  assert.equal(first.extra?.title, "Thursday table"); assert.deepEqual(await titles("cal"), ["Looking for a table", "Thursday table"]);
  await say("ben", GROUP, "I’m in", { post }); await say("cal", GROUP, "Me too", { post });
  assert.deepEqual(await titles("dee"), ["Thursday table", "Looking for a table"]);
  const [top] = (await listPosts("dee", { roomSlug: GROUP })).posts; assert.deepEqual([top.author, top.replies, top.last.author, top.unread], ["ada", 2, "cal", true]);
  assert.deepEqual(await inside("dee", post), ["Two seats open", "I’m in", "Me too"]); assert.deepEqual(await inside("dee", other.id), ["Any night works"]);
  await reading.pulse("dee", commons, { roomSlug: GROUP, messageId: top.last.id, post });
  assert.deepEqual((await listPosts("dee", { roomSlug: GROUP })).posts.map(entry => entry.unread), [false, true], "reading one post leaves the other unread");
  await refused(say("cal", "commons-game-discussions", "Wrong place", { post }), /can’t take replies/); await refused(say("ada", NEWS, "Hear me", { title: "Big news" }), /Only staff/);
  assert.equal((await say("owner", NEWS, "Welcome", { title: "The site is open" })).extra?.title, "The site is open");
  await community.blockMember("dee", "ada"); assert.deepEqual(await titles("dee"), ["Looking for a table"]); await assert.rejects(inside("dee", post)); await community.unblockMember("dee", "ada");
});

test("a long board comes in pages without gaps or repeats", async () => {
  await rows(`with added as (insert into chat_message (room_id, author_user_id, content, client_request_id, created_at) select r.id, 'cal', 'Post ' || n, gen_random_uuid(), now() - interval '1 day' from chat_room r, generate_series(1,65) n where r.slug='commons-world-building' returning id, content)
    insert into board_entry (message_id, post_id, title) select id, id, content from added`);
  const seen: string[] = []; let before: number | null = null, pages = 0;
  do { const page: Awaited<ReturnType<typeof listPosts>> = await listPosts("ada", { roomSlug: "commons-world-building", before }); seen.push(...page.posts.map(entry => entry.title)); before = page.more ? page.posts.at(-1)!.last.id : null; pages++; } while (before);
  assert.deepEqual([pages, seen.length, new Set(seen).size], [3, 65, 65]);
});

test("a reply quotes what the reader may see and tells the person once", async () => {
  await reading.readNotices("ada"); const before = (await kinds("ada")).length;
  const question = await say("ada", GLOBAL_CHAT, "Who is up for tonight?"), answer = await say("ben", GLOBAL_CHAT, "Me!", { replyTo: question.id });
  assert.deepEqual(answer.extra?.reply, { id: question.id, author: "ada", text: "Who is up for tonight?" }); assert.equal((await kinds("ada")).length, before + 1); assert.equal((await kinds("ada"))[0], "reply");
  await say("ben", GLOBAL_CHAT, "@ada really", { replyTo: question.id }); assert.equal((await kinds("ada")).length, before + 2, "a mention and a reply count once");
  const quoted = async (reader: string) => (await chat.loadChatMessage(reader, { roomSlug: GLOBAL_CHAT, messageId: answer.id })).extra?.reply?.text;
  await community.blockMember("cal", "ada"); assert.equal(await quoted("cal"), null); await community.unblockMember("cal", "ada");
  await refused(say("cal", GROUP, "Across rooms", { post, replyTo: question.id }), /was removed/);
  await chat.deleteChatMessage("ada", { roomSlug: GLOBAL_CHAT, messageId: question.id }); assert.equal(await quoted("dee"), null);
  await refused(say("cal", GLOBAL_CHAT, "Too late", { replyTo: question.id }), /was removed/);
});

test("people edit their own words, and what was there before is kept for reports", async () => {
  const change = (who: string, messageId: number, content: string, title?: string) => community.editMessage(who, commons, { roomSlug: GROUP, messageId, content, title });
  await refused(change("ben", post, "Mine now"), /your own messages/); await refused(change("ada", post, "Fine", "x"), /title of 3 to 120/);
  const edited = await change("ada", post, "One seat open", "Thursday table, one seat"); assert.equal(edited.extra?.title, "Thursday table, one seat"); assert.ok(edited.extra?.editedAt);
  assert.equal((await change("ada", post, "One seat open")).extra?.editedAt, edited.extra?.editedAt, "saving the same words is no edit");
  await community.reportMessage("cal", { roomSlug: GROUP, messageId: post, reason: "Misleading", block: false });
  const [{ report, versions }] = await community.listReports(false); assert.equal(report.evidence, "Thursday table, one seat\n\nOne seat open"); assert.deepEqual(versions, ["Thursday table\n\nTwo seats open"]);
  await community.decideReport("owner", report.id, { remove: true, note: "Be clear", pauseDays: undefined });
  assert.ok(!(await titles("cal")).includes("Thursday table, one seat")); await refused(change("ada", post, "Again"), /removed|unavailable/i); await refused(say("ben", GROUP, "Hello?", { post }), /can’t take replies/);
  const page = await chat.loadChatHistory("ben", { roomSlug: GROUP, post }); assert.deepEqual([page.post?.title, page.post?.open], ["Removed post", false]); assert.ok(page.messages.some(message => message.content === "I’m in"));
  assert.ok(!JSON.stringify(page).includes("One seat open"));
});

test("a member’s card shows what they share, and a hidden member only to people who already meet them", async () => {
  await rows("insert into member_profile (user_id, bio) values ('dee','I run the Long Tide') on conflict (user_id) do update set bio=excluded.bio");
  const card = await people.personCard("ada", "@DEE"); assert.deepEqual([card.id, card.bio, card.relation, card.canMessage, card.canAsk], ["dee", "I run the Long Tide", "none", true, true]);
  assert.ok(!JSON.stringify(card).includes("@example.test"));
  await community.savePreference("dee", { directMessages: "friends", friendRequests: false, searchable: false });
  await refused(people.personCard("ada", "dee"), /can’t be shown/); assert.ok(!(await people.readPeople("ada")).members.some(member => member.id === "dee"));
  await community.askFriend("dee", "ada"); assert.equal((await reading.currentPulse("ada")).requests, 1); assert.equal((await people.personCard("ada", "dee")).relation, "received");
  await community.answerFriend("ada", "dee", true); assert.equal((await reading.currentPulse("ada")).requests, 0); assert.equal((await people.personCard("ada", "dee")).canMessage, true);
  await community.blockMember("dee", "ada"); await say("dee", GLOBAL_CHAT, "Hello all");
  const cold = await people.personCard("ada", "dee"); assert.deepEqual([cold.bio, cold.canMessage, cold.canAsk, cold.blocked], ["", false, false, false], "a block isn’t announced");
  await community.unblockMember("dee", "ada");
  assert.match(await community.reportMember("cal", "dee", "Rude bio"), /dee was sent/); await refused(community.reportMember("cal", "cal", "Myself"), /own account/);
  const report = (await community.listReports(false)).at(-1)!.report; assert.deepEqual([report.roomName, report.evidence, report.messageId], ["Profile", "I run the Long Tide", null]);
  await refused(community.decideReport("owner", report.id, { remove: true, note: "Remove it", pauseDays: undefined }), /no longer exists/); await community.decideReport("owner", report.id, { remove: false, note: "Harmless", pauseDays: undefined });
});

// Unread counts, muting, hiding, mentions, notices, online status, search and announcement rooms.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { loadEnvironment } from "../../tools/lib/database.mjs";
import { createTestDatabase } from "../../tools/test-database.mjs";
import { mentionedNames, splitMentions } from "@/platform/community/pulse";

process.env.DATABASE_URL = await createTestDatabase("reading", loadEnvironment());
const { db, pool } = await import("@/db");
const chat = await import("@/features/chat/chat-service"), community = await import("@/platform/community/service"), reading = await import("@/platform/community/reading"), rooms = await import("@/platform/community/rooms"), people = await import("@/platform/community/people");

const rows = async <T = Record<string, unknown>,>(text: string, values: unknown[] = []) => (await pool.query(text, values)).rows as T[];
async function person(id: string, ...roles: string[]) {
  await rows(`insert into "user" (id, name, email, username, display_username) values ($1,$1,$2,$1,$1)`, [id, id + "@example.test"]);
  for (const role of roles) await rows("insert into user_role (user_id, role) values ($1,$2)", [id, role]);
}
async function say(author: string, roomSlug: string, content: string) {
  await rows("update chat_message set created_at = created_at - interval '2 minutes' where author_user_id=$1", [author]);
  return (await chat.postChatMessage(author, { roomSlug, content, clientRequestId: randomUUID() })).message;
}
const refused = (work: Promise<unknown>, words: RegExp) => assert.rejects(work, (error: Error) => { assert.match(error.message, words); return true; });
const commons = { kind: "commons" } as const, HALL = "hall";
let table: { id: number; slug: string }, campaign = { kind: "campaign", campaignId: 0 } as { kind: "campaign"; campaignId: number };
const state = async (userId: string, slug: string) => (await reading.currentPulse(userId)).rooms[slug];
const kinds = async (userId: string) => (await reading.noticesOf(userId)).map(notice => notice.kind);

before(async () => {
  await person("owner", "admin", "god"); for (const id of ["ada", "ben", "cal", "dee"]) await person(id, "player");
  await rows("insert into platform.website_owner (singleton, user_id) values (true,'owner')");
  await rows("insert into chat_room (slug, name, scope) values ($1,'Hall','global')", [HALL]);
  const [{ id }] = await rows<{ id: number }>("insert into campaign (name,overview,attribute_points,skill_points,max_starting_skill,points_to_unlock_next_tier,max_points_in_skill,starting_credit_amount,currency_system,fate_point_method,assigned_fate_points,created_by_user_id) values ('The Long Tide','',1,1,1,1,1,1,'Credits','Assigned',1,'owner') returning id");
  await rows("insert into campaign_player (campaign_id, user_id) values ($1,'ada')", [id]);
  const [room] = await rows<{ id: number; slug: string }>("select id, slug from chat_room where campaign_id=$1", [id]);
  table = room ?? (await rows<{ id: number; slug: string }>("insert into chat_room (slug, name, scope, campaign_id) values ('long-tide','General','campaign',$1) returning id, slug", [id]))[0];
  campaign = { kind: "campaign", campaignId: id };
});
after(() => pool.end());

test("mentions are read out of a sentence, not out of an address", () => {
  assert.deepEqual(mentionedNames("Hi @Ada, ask @ben.s. or @ben.s! mail cal@example.test"), ["ada", "ben.s"]);
  assert.equal(mentionedNames(Array.from({ length: 30 }, (_, index) => "@name" + index).join(" ")).length, 10);
  const line = "Hi @Ada, <b>ask</b> @ben.";
  assert.equal(splitMentions(line).map(part => part.text).join(""), line);
  assert.deepEqual(splitMentions(line).filter(part => part.mention).map(part => part.text), ["@Ada", "@ben"]);
});

test("a shared room counts from the first visit, a private message at once", async () => {
  await say("ben", HALL, "Before you came");
  assert.equal((await state("ada", HALL)).unread, 0);
  const newest = await say("ben", HALL, "Welcome");
  await reading.pulse("ada", commons, { roomSlug: HALL, messageId: newest.id });
  const next = await say("ben", HALL, "Something new"); await say("ada", HALL, "My own words");
  assert.equal((await state("ada", HALL)).unread, 1);
  // A late report from another window never makes read messages new again, and nobody can read ahead.
  await reading.pulse("ada", commons, { roomSlug: HALL, messageId: 999_999 }); await reading.pulse("ada", commons, { roomSlug: HALL, messageId: next.id - 1 });
  assert.equal((await state("ada", HALL)).unread, 0);
  await say("ben", HALL, "After that"); assert.equal((await state("ada", HALL)).unread, 1);
  await community.blockMember("ada", "ben"); assert.equal((await state("ada", HALL)).unread, 0); await community.unblockMember("ada", "ben");
  const direct = await community.openConversation("ben", "ada"); await say("ben", direct.slug, "Psst");
  assert.equal((await state("ada", direct.slug)).unread, 1); assert.equal((await state("ben", direct.slug)).unread, 0);
  assert.equal(await state("cal", direct.slug), undefined, "nobody else learns the conversation exists");
});

test("muting stops the count, and a hidden conversation returns with a new message", async () => {
  await reading.changeConversation("ada", commons, { roomSlug: HALL, muted: true });
  assert.deepEqual([(await state("ada", HALL)).muted, (await state("ada", HALL)).unread], [true, 0]);
  assert.equal((await reading.changeConversation("ada", commons, { roomSlug: HALL, muted: false })).rooms[HALL].unread, 1);
  await refused(reading.changeConversation("ada", commons, { roomSlug: HALL, hidden: true }), /private conversation/);
  const { slug } = await community.openConversation("ben", "ada");
  assert.equal((await reading.changeConversation("ada", commons, { roomSlug: slug, hidden: true })).rooms[slug].hidden, true);
  assert.equal((await state("ben", slug)).hidden, false);
  await say("ben", slug, "Still there?"); assert.equal((await state("ada", slug)).hidden, false);
  await reading.changeConversation("ada", commons, { roomSlug: slug, hidden: true }); await community.openConversation("ada", "ben");
  assert.equal((await state("ada", slug)).hidden, false);
  for (const work of [() => reading.changeConversation("cal", commons, { roomSlug: slug, muted: true }), () => reading.pulse("cal", commons, { roomSlug: slug, messageId: 1 }), () => reading.searchMessages("cal", commons, { roomSlug: slug, search: "still" }),
    () => reading.searchMessages("cal", campaign, { roomSlug: table.slug, search: "still" })]) await assert.rejects(work());
});

test("a mention tells people who can read the room, and only them", async () => {
  await say("ben", HALL, "@ada @cal @ben @nobody look"); assert.deepEqual([await kinds("ada"), await kinds("cal"), await kinds("ben")], [["mention"], ["mention"], []]);
  const [notice] = await reading.noticesOf("ada"); assert.deepEqual([notice.actor, notice.room?.slug, notice.unread, notice.content], ["ben", HALL, true, "@ada @cal @ben @nobody look"]);
  assert.equal((await reading.currentPulse("ada")).notices, 1);
  await say("owner", table.slug, "@ada @cal roll"); assert.equal((await kinds("ada")).length, 2); assert.equal((await kinds("cal")).length, 1);
  assert.equal((await reading.noticesOf("ada"))[0].room?.campaignId, campaign.campaignId);
  // Leaving the Campaign takes the words away again.
  await rows("delete from campaign_player where user_id='ada'"); assert.deepEqual([(await reading.noticesOf("ada"))[0].room, (await reading.noticesOf("ada"))[0].content], [null, null]);
  await rows("insert into campaign_player (campaign_id, user_id) values ($1,'ada')", [campaign.campaignId]);
  await community.blockMember("cal", "dee"); await say("dee", HALL, "@cal hello"); assert.equal((await kinds("cal")).length, 1); await community.unblockMember("cal", "dee");
  await community.savePreference("cal", { directMessages: "everyone", friendRequests: true, searchable: true, mentions: false }); await say("dee", HALL, "@cal again"); assert.equal((await kinds("cal")).length, 1);
  await reading.readNotices("ada"); assert.equal((await reading.currentPulse("ada")).notices, 0); assert.equal((await kinds("ada")).length, 2);
});

test("friend requests and moderators leave a notice, without naming the moderator", async () => {
  await community.askFriend("dee", "ada"); assert.equal((await kinds("ada"))[0], "friend-request");
  await community.removeFriend("dee", "ada"); assert.ok(!(await kinds("ada")).includes("friend-request"));
  await community.askFriend("dee", "ada"); await community.answerFriend("ada", "dee", true); assert.deepEqual(await kinds("dee"), ["friend-accepted"]); assert.ok(!(await kinds("ada")).includes("friend-request"));
  const rude = await say("dee", HALL, "Rude"); await chat.deleteChatMessage("owner", { roomSlug: HALL, messageId: rude.id, reason: "Be kind" });
  const [removed] = await reading.noticesOf("dee"); assert.deepEqual([removed.kind, removed.actor, removed.detail, removed.content], ["message-removed", null, "Be kind", null]);
  const own = await say("dee", HALL, "Oops"); await chat.deleteChatMessage("dee", { roomSlug: HALL, messageId: own.id }); assert.equal((await kinds("dee")).length, 2);
  await community.restrictMember("owner", "dee", 1, "Take a day"); assert.equal((await kinds("dee"))[0], "posting-paused");
});

test("online status follows the person’s choice", async () => {
  const sees = async (reader: string, who: string) => (await people.personCard(reader, who)).presence;
  await reading.pulse("ada", commons, null);
  assert.equal(await sees("dee", "ada"), "online", "friends see it"); assert.equal(await sees("ben", "ada"), null, "others don’t");
  const choose = (presence: string) => community.savePreference("ada", { directMessages: "everyone", friendRequests: true, searchable: true, presence, mentions: true });
  await choose("everyone"); assert.equal(await sees("ben", "ada"), "online");
  await community.blockMember("ada", "ben"); assert.equal(await sees("ben", "ada"), null); await community.unblockMember("ada", "ben");
  await reading.saveStatus("ada", "busy"); await reading.pulse("ada", commons, null); assert.equal(await sees("ben", "ada"), "busy");
  await say("ben", HALL, "Anyone?"); const quiet = await reading.currentPulse("ada"); assert.deepEqual([quiet.quiet, quiet.notices, quiet.rooms[HALL].unread], [true, 0, 0]);
  await reading.saveStatus("ada", "invisible"); assert.equal(await sees("ben", "ada"), null); await reading.saveStatus("ada", "online");
  await choose("nobody"); assert.equal(await sees("dee", "ada"), null); await choose("everyone");
  await rows("update platform.member_presence set seen_at = now() - interval '2 minutes'"); assert.equal(await sees("ben", "ada"), null);
  await assert.rejects(reading.saveStatus("ada", "admin"));
});

test("search finds the exact words the reader may see", async () => {
  await say("ben", HALL, "100% of the Tide_Glass"); const search = async (reader: string, words: string) => (await reading.searchMessages(reader, commons, { roomSlug: HALL, search: words })).map(message => message.content);
  assert.deepEqual(await search("ada", "tide_glass"), ["100% of the Tide_Glass"]); assert.deepEqual(await search("ada", "100%"), ["100% of the Tide_Glass"]); assert.deepEqual(await search("ada", "tideXglass"), []);
  assert.deepEqual(await search("ada", "Rude"), [], "removed messages stay removed");
  await community.blockMember("ada", "ben"); assert.deepEqual(await search("ada", "tide_glass"), []); await community.unblockMember("ada", "ben");
  await refused(reading.searchMessages("ada", commons, { roomSlug: HALL, search: " a " }), /two characters/);
});

test("only staff write in an announcement room", async () => {
  const slug = await rooms.addRoom("owner", "News"), [{ id }] = await rows<{ id: number }>("select id from chat_room where slug=$1", [slug]);
  await assert.rejects(rooms.changeRoom("ada", id, { staffOnly: true }));
  await rooms.changeRoom("owner", id, { staffOnly: true });
  await refused(say("ada", slug, "Me too"), /Only staff/); assert.equal((await say("owner", slug, "The site is open")).content, "The site is open");
  assert.deepEqual([(await state("ada", slug)).staffOnly, (await state("owner", slug)).staffOnly], [true, false]);
  assert.equal((await chat.loadChatHistory("ada", { roomSlug: slug })).messages.length, 1);
  await rooms.changeRoom("owner", id, { staffOnly: false }); await say("ada", slug, "Thank you");
  void db;
});

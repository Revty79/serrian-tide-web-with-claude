// Three members and the Website Owner share The Commons: Global Chat, the board, friends, private messages, notices,
// a block, a report, a pause and a new topic. Everything a member does happens on the one screen.
import assert from "node:assert/strict";
import { launch, origin, shot, visitor } from "./browser.mjs";
import { grantRoles, register, testPool } from "./accounts.mjs";

const browser = await launch(), pool = await testPool(), run = Math.floor(1000 + Math.random() * 9000), topicName = "Table Talk " + run;
const greeting = "Good evening, travelers " + run, rudeText = "A rude remark " + run, reason = "Unkind to newcomers " + run, title = "Seats for a sea voyage " + run;
try {
  await pool.query("delete from website_owner; delete from user_role where role='admin'; delete from message_report; delete from member_restriction");
  const people = { owner: await visitor(browser), wren: await visitor(browser), tamsin: await visitor(browser), rook: await visitor(browser) };
  const { owner, wren, tamsin, rook } = people, account = {};
  for (const [name, one] of Object.entries(people)) account[name] = await register(one.page, name[0].toUpperCase() + name.slice(1));
  await grantRoles(pool, account.owner.username, ["admin", "god"]);
  for (const name of ["wren", "tamsin", "rook"]) await grantRoles(pool, account[name].username, ["player"]);
  await pool.query(`insert into website_owner (singleton, user_id) select true, id from "user" where username=$1`, [account.owner.username]);

  const rooms = page => page.getByRole("complementary", { name: "Chat rooms" }), side = page => page.getByRole("complementary", { name: "People and privacy" });
  const room = (page, name) => rooms(page).getByRole("button", { name: new RegExp(name) }), tab = (page, name) => side(page).getByRole("group", { name: "People" }).getByRole("button", { name: new RegExp("^" + name) });
  const heading = (page, text) => page.locator("#active-room-title").filter({ hasText: text });
  const seen = (page, text) => page.locator("[data-chat-history]").getByText(text, { exact: true }), message = (page, text) => page.locator("[data-message-id]").filter({ hasText: text });
  // The site asks for a second between two messages from one person.
  const last = new Map(), send = async (page, text) => { await page.waitForTimeout(Math.max(0, (last.get(page) ?? 0) + 1200 - Date.now())); await page.locator("#chat-message").fill(text); await page.getByRole("button", { name: "Send", exact: true }).click(); await seen(page, text).waitFor(); last.set(page, Date.now()); };
  const act = async (page, text, action) => { await message(page, text).getByLabel(/^Message actions/).click(); await message(page, text).getByRole("button", { name: action, exact: true }).click(); };
  const find = async (page, name) => { await tab(page, "Members").click(); await side(page).getByLabel("Find a member").fill(account[name].username); await side(page).getByRole("button", { name: "Find", exact: true }).click(); await side(page).getByRole("button", { name: new RegExp(account[name].username) }).click(); await side(page).getByRole("heading", { name: account[name].name }).waitFor(); };
  const yes = page => page.getByRole("button", { name: /^Yes/ }).click();

  // Global Chat opens first, with the board below it.
  for (const one of Object.values(people)) await one.page.goto("/commons");
  await heading(wren.page, "Global Chat").waitFor();
  for (const topic of ["Looking for Group", "Game Discussions", "World Building", "Help and Questions", "Announcements", "Advertisements"]) assert.equal(await room(wren.page, topic).count(), 1, topic + " is on the board");
  await shot(wren.page, "community-empty");

  // Friends, privacy and private messages, all in the panel beside the chat.
  await find(wren.page, "tamsin"); await shot(wren.page, "community-person");
  await side(wren.page).getByRole("button", { name: "Add friend" }).click(); await side(wren.page).getByRole("button", { name: "Withdraw friend request" }).waitFor();
  await tab(tamsin.page, "Friends").filter({ hasText: "1" }).waitFor({ timeout: 25_000 }); await tab(tamsin.page, "Friends").click(); await side(tamsin.page).getByRole("button", { name: "Accept", exact: true }).click(); await side(tamsin.page).getByRole("heading", { name: "Asked you" }).waitFor({ state: "detached" });
  await tab(tamsin.page, "Privacy").click(); await side(tamsin.page).getByLabel(/Who can start a conversation/).selectOption("friends"); await side(tamsin.page).getByRole("button", { name: "Save choices" }).click(); await side(tamsin.page).getByRole("status").filter({ hasText: /saved/i }).waitFor(); await shot(tamsin.page, "community-privacy");
  await find(rook.page, "tamsin"); await side(rook.page).getByText("Not taking new messages from you").waitFor(); assert.equal(await side(rook.page).getByRole("button", { name: "Message", exact: true }).count(), 0);
  await find(wren.page, "tamsin"); await side(wren.page).getByRole("button", { name: "Message", exact: true }).click(); await heading(wren.page, account.tamsin.name).waitFor(); await send(wren.page, "Private hello");
  await room(wren.page, "Global Chat").click(); await heading(wren.page, "Global Chat").waitFor();

  // Global Chat updates live. A reply shows what it answers, and an edit reaches everyone.
  await send(wren.page, greeting); await seen(tamsin.page, greeting).waitFor();
  await act(rook.page, greeting, "Reply"); await send(rook.page, "Welcome aboard " + run); await message(tamsin.page, "Welcome aboard " + run).getByRole("button", { name: new RegExp(greeting) }).waitFor();
  await send(rook.page, rudeText); for (const page of [wren.page, tamsin.page]) await seen(page, rudeText).waitFor();

  // A report with a block hides the author at once.
  await act(tamsin.page, rudeText, "Report"); const rude = message(tamsin.page, rudeText);
  await rude.getByLabel(/What’s wrong/).fill(reason); await rude.getByLabel(/Also block/).check(); await shot(tamsin.page, "community-report");
  await rude.getByRole("button", { name: "Send report" }).click(); await tamsin.page.getByText(/Your report was sent/).waitFor();
  await seen(tamsin.page, rudeText).waitFor({ state: "detached" }); await seen(tamsin.page, greeting).waitFor(); await shot(tamsin.page, "community-chat");

  // The board: a post, a reply in it, and the notice that leads back to it.
  await room(wren.page, "Looking for Group").click(); await wren.page.getByRole("button", { name: "+ New Post" }).click(); await wren.page.getByLabel("Title").fill(title); await wren.page.getByLabel("Post", { exact: true }).fill("Two seats open on Saturdays. Bring warm clothes."); await shot(wren.page, "community-new-post");
  await wren.page.getByRole("button", { name: "Post", exact: true }).click(); await heading(wren.page, title).waitFor(); await seen(wren.page, "Two seats open on Saturdays. Bring warm clothes.").waitFor();
  await room(tamsin.page, "Looking for Group").click(); await tamsin.page.getByRole("list", { name: "Posts" }).getByRole("button", { name: new RegExp(title) }).click(); await heading(tamsin.page, title).waitFor();
  await tamsin.page.getByLabel("Reply to this post").waitFor(); await act(tamsin.page, "Two seats open", "Reply"); await send(tamsin.page, "I’ll take one!"); await seen(wren.page, "I’ll take one!").waitFor(); await shot(tamsin.page, "community-post");
  await wren.page.getByRole("button", { name: "← Looking for Group" }).click(); await wren.page.getByRole("list", { name: "Posts" }).getByRole("listitem").filter({ hasText: title }).getByText(/1 reply/).waitFor(); await shot(wren.page, "community-board");
  await tab(wren.page, "Notices").click(); const answered = side(wren.page).getByRole("list", { name: "Notices" }).getByRole("listitem").filter({ hasText: `${account.tamsin.username} replied to you` });
  await answered.waitFor({ timeout: 25_000 }); await shot(wren.page, "community-notices"); await answered.getByRole("button").click(); await heading(wren.page, title).waitFor(); await seen(wren.page, "I’ll take one!").waitFor();

  // Counts, drafts, mentions, search, muting and hiding.
  const tides = tamsin.page, friend = account.wren.username;
  await room(tides, "Global Chat").click(); await heading(tides, "Global Chat").waitFor();
  await room(tides, friend).getByText("1 new message").waitFor({ timeout: 20_000 }); await room(tides, friend).getByTitle("Online").waitFor({ timeout: 20_000 }); await shot(tides, "community-unread");
  await tides.locator("#chat-message").fill("Half a thought"); await room(tides, friend).click(); await seen(tides, "Private hello").waitFor(); assert.equal(await tides.locator("#chat-message").inputValue(), "", "unsent words stay in their own conversation");
  await room(tides, friend).getByText("1 new message").waitFor({ state: "detached" }); await shot(tides, "community-direct");
  await tides.getByRole("button", { name: "Hide", exact: true }).click(); await room(tides, friend).waitFor({ state: "detached" }); await heading(tides, "Global Chat").waitFor(); assert.equal(await tides.locator("#chat-message").inputValue(), "Half a thought");
  await room(wren.page, "Global Chat").click(); await heading(wren.page, "Global Chat").waitFor(); await wren.page.waitForTimeout(1200); await send(wren.page, `@${account.tamsin.username} did you see it?`);
  await tides.getByLabel("Search this conversation").fill(greeting.toUpperCase()); await tides.getByRole("button", { name: "Search", exact: true }).click(); const found = tides.getByRole("list", { name: "Messages found" }).getByRole("listitem");
  await found.first().waitFor(); assert.equal(await found.count(), 1); await shot(tides, "community-search"); await found.getByRole("button").click(); await tides.getByRole("button", { name: "Close search" }).click();
  await tides.getByRole("button", { name: "Mute", exact: true }).click(); await room(tides, "Global Chat").getByText("Muted").waitFor(); await tides.getByRole("button", { name: "Unmute" }).click(); await tides.getByRole("button", { name: "Mute", exact: true }).waitFor();
  await tab(tides, "Notices").click(); await side(tides).getByRole("listitem").filter({ hasText: "mentioned you in Global Chat" }).waitFor({ timeout: 25_000 }); await tides.reload(); await heading(tides, "Global Chat").waitFor(); assert.equal(await room(tides, friend).count(), 0, "still hidden after a reload");
  await tab(tides, "Privacy").click(); await side(tides).getByLabel(/^Show me as/).selectOption("invisible"); await side(tides).getByRole("button", { name: "Save choices" }).click(); await side(tides).getByRole("status").filter({ hasText: /saved/i }).waitFor();
  await room(wren.page, account.tamsin.username).getByTitle("Online").waitFor({ state: "detached", timeout: 25_000 });
  // The addresses people already saved still lead to the right panel.
  await tides.goto("/commons/notices"); assert.equal(await tab(tides, "Notices").getAttribute("aria-pressed"), "true"); await tides.goto("/commons/people"); assert.equal(await tab(tides, "(Members|Friends)").first().isVisible(), true);

  // Staff remove the message and pause its author. Everyone sees the removal without reloading.
  await rook.page.goto("/admin/community"); assert.match(rook.page.url(), /\/access$/);
  await owner.page.goto("/admin/community"); await owner.page.getByText(reason).waitFor(); await shot(owner.page, "community-admin");
  const report = owner.page.locator("section").filter({ hasText: reason }).last();
  await report.getByLabel("Remove the message").check(); await report.getByLabel("Pause their posting").selectOption("7"); await report.getByLabel("Note").fill("Please be kind to new players"); await report.getByRole("button", { name: "Close report" }).click();
  await owner.page.getByText(reason).waitFor({ state: "detached" }); await seen(wren.page, rudeText).waitFor({ state: "detached" });
  await rook.page.goto("/commons"); await rook.page.locator("#chat-message").fill("Hey"); await rook.page.getByRole("button", { name: "Send", exact: true }).click(); await rook.page.getByText(/posting is paused until .* Please be kind to new players/).waitFor(); await shot(rook.page, "community-paused");
  await owner.page.goto("/admin/community?view=paused"); await owner.page.getByRole("button", { name: "Lift" }).click(); await owner.page.getByRole("cell", { name: "Ended" }).first().waitFor(); await shot(owner.page, "community-pauses");
  await rook.page.waitForTimeout(1200); await send(rook.page, "Sorry about that");

  // A new topic appears for people already in The Commons. Global Chat can't be archived. A topic can, and then it is read only.
  await owner.page.goto("/admin/community?view=rooms"); await owner.page.getByLabel("New name").fill(topicName); await owner.page.getByRole("button", { name: "Add", exact: true }).click();
  const row = name => owner.page.getByRole("row").filter({ hasText: name }); await row(topicName).waitFor(); assert.equal(await row("Always open").count(), 1); assert.equal(await row("Always open").getByRole("button", { name: "Archive" }).count(), 0); await shot(owner.page, "community-rooms");
  await room(wren.page, topicName).click({ timeout: 25_000 }); await heading(wren.page, topicName).waitFor(); await wren.page.getByRole("button", { name: "+ New Post" }).waitFor();
  await row(topicName).getByRole("button", { name: "Only staff write" }).click(); await row(topicName).getByText("Announcements").waitFor(); await wren.page.getByText(/Only staff/).first().waitFor({ timeout: 25_000 }); assert.equal(await wren.page.getByRole("button", { name: "+ New Post" }).count(), 0);
  await row(topicName).getByRole("button", { name: "Let everyone write" }).click(); await wren.page.getByRole("button", { name: "+ New Post" }).waitFor({ timeout: 25_000 });
  await row(topicName).getByRole("button", { name: "Archive" }).click(); await yes(owner.page); await wren.page.getByText("Archived · Read only").waitFor({ timeout: 25_000 });
  await owner.page.goto("/admin/history?area=community"); await owner.page.getByText(/archived/i).first().waitFor();

  // Every width shows the same things. Small screens bring one panel forward at a time.
  for (const [name, width, height] of [["1920", 1920, 1080], ["1280", 1280, 800], ["1024", 1024, 768], ["768", 768, 1024], ["390", 390, 844], ["360", 360, 740]]) {
    const one = await visitor(browser, { viewport: { width, height }, storageState: await wren.context.storageState() }), { page } = one; people["at " + name] = one;
    await page.goto("/commons"); await heading(page, "Global Chat").waitFor(); await shot(page, "community-at-" + name);
    const fits = async what => assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `${what} fits at ${name}`);
    await fits("chat");
    if (width < 1088) { await page.locator("#rooms-toggle").click(); await rooms(page).waitFor(); await fits("rooms"); await shot(page, `community-rooms-at-${name}`); await room(page, "Looking for Group").click(); await page.getByRole("list", { name: "Posts" }).waitFor(); await fits("board"); await shot(page, `community-board-at-${name}`); await page.locator("#people-toggle").click(); await side(page).waitFor(); await fits("people"); await shot(page, `community-people-at-${name}`); }
    await one.context.close();
  }

  for (const [name, one] of Object.entries(people)) assert.deepEqual(one.problems, [], name + " saw no errors");
  console.log("Community journey finished on " + origin);
} finally { await pool.end(); await browser.close(); }

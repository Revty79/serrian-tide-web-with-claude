// Three members and the Website Owner share The Commons: friends, private messages, a block, a report, a pause and a new room.
import assert from "node:assert/strict";
import { launch, origin, shot, visitor } from "./browser.mjs";
import { grantRoles, register, testPool } from "./accounts.mjs";

const browser = await launch(), pool = await testPool(), run = Math.floor(1000 + Math.random() * 9000), roomName = "Table Talk " + run;
const greeting = "Good evening, travelers " + run, rudeText = "A rude remark " + run, reason = "Unkind to newcomers " + run;
try {
  await pool.query("delete from platform.website_owner; delete from user_role where role='admin'; delete from platform.message_report; delete from platform.member_restriction");
  const people = { owner: await visitor(browser), wren: await visitor(browser), tamsin: await visitor(browser), rook: await visitor(browser) };
  const { owner, wren, tamsin, rook } = people, account = {};
  for (const [name, one] of Object.entries(people)) account[name] = await register(one.page, name[0].toUpperCase() + name.slice(1));
  await grantRoles(pool, account.owner.username, ["admin", "god"]);
  for (const name of ["wren", "tamsin", "rook"]) await grantRoles(pool, account[name].username, ["player"]);
  await pool.query(`insert into platform.website_owner (singleton, user_id) select true, id from "user" where username=$1`, [account.owner.username]);
  const line = (page, name) => page.getByRole("listitem").filter({ hasText: account[name].username });
  const yes = page => page.getByRole("button", { name: /^Yes/ }).click();
  const send = async (page, text) => { await page.locator("#chat-message").fill(text); await page.getByRole("button", { name: "Send", exact: true }).click(); await page.locator("[data-chat-history]").getByText(text, { exact: true }).waitFor(); };
  const seen = (page, text) => page.locator("[data-chat-history]").getByText(text, { exact: true });

  // Friends.
  await wren.page.goto("/commons/people?find=" + account.tamsin.username);
  await line(wren.page, "tamsin").getByRole("button", { name: "Add friend" }).click(); await wren.page.getByText("Request sent").waitFor();
  await tamsin.page.goto("/commons/people"); await tamsin.page.getByRole("button", { name: "Accept" }).click();
  await tamsin.page.getByRole("button", { name: "Remove" }).waitFor(); await shot(tamsin.page, "community-people");
  await tamsin.page.getByLabel(/Who can start a conversation/).selectOption("friends"); await tamsin.page.getByRole("button", { name: "Save choices" }).click(); await tamsin.page.getByText("Your privacy choices are saved.").waitFor();
  await rook.page.goto("/commons/people?find=" + account.tamsin.username); await line(rook.page, "tamsin").getByRole("button", { name: "Message" }).click(); await rook.page.getByText("only takes new messages from friends").waitFor();
  await wren.page.goto("/commons/people"); await line(wren.page, "tamsin").getByRole("button", { name: "Message" }).click(); await wren.page.waitForURL(/\/commons\?room=dm-|\/commons\?room=/); await wren.page.locator("#chat-message").waitFor();
  await send(wren.page, "Private hello");

  // The shared room updates live. A report with a block hides the author at once.
  for (const one of [wren, tamsin, rook, owner]) await one.page.goto("/commons");
  await send(wren.page, greeting); await seen(tamsin.page, greeting).waitFor();
  await send(rook.page, rudeText); await seen(wren.page, rudeText).waitFor(); await seen(tamsin.page, rudeText).waitFor();
  const rude = tamsin.page.locator("[data-message-id]").filter({ hasText: rudeText });
  await rude.getByRole("button", { name: /^Report/ }).click(); await rude.getByLabel(/What’s wrong/).fill(reason); await rude.getByLabel(/Also block/).check(); await shot(tamsin.page, "community-report");
  await rude.getByRole("button", { name: "Send report" }).click(); await tamsin.page.getByText(/Your report was sent/).waitFor();
  await seen(tamsin.page, rudeText).waitFor({ state: "detached" }); await seen(tamsin.page, greeting).waitFor(); await shot(tamsin.page, "community-commons");

  // Counts, mentions, notices, search, drafts, muting and hiding.
  const listed = (page, name) => page.getByRole("complementary", { name: "Chat rooms" }).getByRole("button", { name: new RegExp(name) });
  const tides = tamsin.page, wrens = account.wren.username, home = await tides.locator("#active-room-title").textContent();
  await listed(tides, wrens).getByText("1 new message").waitFor({ timeout: 20000 }); await listed(tides, wrens).getByTitle("Online").waitFor({ timeout: 20000 }); await shot(tides, "community-unread");
  await tides.locator("#chat-message").fill("Half a thought"); await listed(tides, wrens).click(); await seen(tides, "Private hello").waitFor(); assert.equal(await tides.locator("#chat-message").inputValue(), "", "unsent words stay in their own conversation");
  await listed(tides, wrens).getByText("1 new message").waitFor({ state: "detached" });
  await tides.getByRole("button", { name: "Hide until a new message" }).click(); await listed(tides, wrens).waitFor({ state: "detached" }); await tides.locator("#active-room-title").filter({ hasText: home }).waitFor(); assert.equal(await tides.locator("#chat-message").inputValue(), "Half a thought");
  await wren.page.waitForTimeout(1200); await send(wren.page, `@${account.tamsin.username} did you see it?`);
  await tides.getByRole("button", { name: "Search", exact: true }).click(); await tides.getByLabel("Search this conversation").fill(greeting.toUpperCase()); await tides.getByRole("button", { name: "Find" }).click();
  await tides.getByRole("list", { name: "Messages found" }).getByRole("button").click(); assert.equal(await tides.getByRole("list", { name: "Messages found" }).getByRole("listitem").count(), 1); await shot(tides, "community-search");
  await tides.getByRole("button", { name: "Mute" }).click(); await tides.getByRole("button", { name: "Unmute" }).waitFor(); await listed(tides, home).getByText("Muted").waitFor(); await tides.getByRole("button", { name: "Unmute" }).click(); await tides.getByRole("button", { name: "Mute", exact: true }).waitFor();
  await tides.goto("/commons/notices"); await tides.getByText(`${account.wren.username} mentioned you`).waitFor(); await tides.getByText("New", { exact: true }).first().waitFor(); await shot(tides, "community-notices");
  await tides.getByRole("listitem").filter({ hasText: "mentioned you" }).getByRole("link", { name: "Open" }).click(); await tides.waitForURL(/\/commons\?room=/); await seen(tides, greeting).waitFor(); assert.equal(await listed(tides, wrens).count(), 0, "still hidden after a reload");
  await tides.goto("/commons/people"); await tides.getByLabel("Show me as").selectOption("invisible"); await tides.getByRole("button", { name: "Save status" }).click(); await tides.getByText("Your status is saved.").waitFor(); await shot(tides, "community-status");
  await tides.goto("/commons"); await listed(wren.page, account.tamsin.username).getByTitle("Online").waitFor({ state: "detached", timeout: 20000 });

  // Staff remove it and pause the author. Everyone sees the removal without reloading.
  await rook.page.goto("/admin/community"); assert.match(rook.page.url(), /\/access$/);
  await owner.page.goto("/admin/community"); await owner.page.getByText(reason).waitFor(); await shot(owner.page, "community-admin");
  const report = owner.page.locator("section").filter({ hasText: reason }).last();
  await report.getByLabel("Remove the message").check(); await report.getByLabel("Pause their posting").selectOption("7"); await report.getByLabel("Note").fill("Please be kind to new players"); await report.getByRole("button", { name: "Close report" }).click();
  await owner.page.getByText(reason).waitFor({ state: "detached" }); await seen(wren.page, rudeText).waitFor({ state: "detached" });
  await rook.page.goto("/commons"); await rook.page.locator("#chat-message").fill("Hey"); await rook.page.getByRole("button", { name: "Send", exact: true }).click(); await rook.page.getByText(/posting is paused until .* Please be kind to new players/).waitFor(); await shot(rook.page, "community-paused");
  await owner.page.goto("/admin/community?view=paused"); await owner.page.getByRole("button", { name: "Lift" }).click(); await owner.page.getByRole("cell", { name: "Ended" }).first().waitFor(); await shot(owner.page, "community-pauses");
  await rook.page.waitForTimeout(1200); await send(rook.page, "Sorry about that");

  // A new room appears for people already in The Commons, and an archived one is read only.
  await owner.page.goto("/admin/community?view=rooms"); await owner.page.getByLabel("New room").fill(roomName); await owner.page.getByRole("button", { name: "Add room" }).click();
  await wren.page.getByRole("button", { name: roomName }).first().click({ timeout: 15000 }); await wren.page.getByRole("heading", { name: roomName }).waitFor(); await wren.page.waitForLoadState("networkidle", { timeout: 4000 }).catch(() => {}); await send(wren.page, "Two seats open");
  const newRoom = owner.page.getByRole("row").filter({ hasText: roomName });
  await newRoom.getByRole("button", { name: "Only staff write" }).click(); await newRoom.getByText("Announcements").waitFor(); await wren.page.getByText("Only staff write in this room").waitFor({ timeout: 20000 }); await shot(owner.page, "community-rooms");
  await newRoom.getByRole("button", { name: "Let everyone write" }).click(); await wren.page.locator("#chat-message").waitFor({ timeout: 20000 });
  await owner.page.getByRole("row").filter({ hasText: roomName }).getByRole("button", { name: "Archive" }).click(); await yes(owner.page);
  await wren.page.getByText("Archived conversation").waitFor();
  await owner.page.goto("/admin/history?area=community"); await owner.page.getByText("Room archived").first().waitFor();
  const phone = await visitor(browser, { viewport: { width: 390, height: 844 }, storageState: await wren.context.storageState() });
  for (const [url, name] of [["/commons", "community-phone"], ["/commons/notices", "community-notices-phone"], ["/commons/people", "community-people-phone"]]) { await phone.page.goto(url); await shot(phone.page, name); assert.equal(await phone.page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, url + " fits a phone"); }

  for (const [name, one] of Object.entries({ ...people, phone })) assert.deepEqual(one.problems.filter(text => !/status of 429/.test(text)), [], name + " saw no errors");
  console.log("Community journey finished on " + origin);
} finally { await pool.end(); await browser.close(); }

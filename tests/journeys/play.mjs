// The whole game from an empty site, only through the pages people use: libraries, a World, a Campaign, two players,
// their Characters, a live Session with rolls and combat, and everything still there afterwards.
import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { root } from "../../tools/lib/database.mjs";
import { grantRoles, register, testPool } from "./accounts.mjs";
import { launch, origin, shot, visitor } from "./browser.mjs";

const browser = await launch(), pool = await testPool(), people = {}, problems = [];
const one = async (text, values = []) => (await pool.query(text, values)).rows[0];
const expected = [], missing = [];
let now = 0;
const file = path.join(root, `.local/play-state-${process.env.SERRIAN_TEST_DATABASE ?? "journey"}.json`), start = Number(process.env.FROM ?? 1);
const state = start > 1 && existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : { sessions: {}, accounts: {} };
async function person(key) {
  if (people[key]) return people[key];
  const found = await visitor(browser, state.sessions[key] ? { storageState: state.sessions[key] } : {});
  problems.push([key, found.problems]);
  found.page.on("response", response => { if (response.status() === 404) missing.push(`step ${now}: ${new URL(response.url()).pathname}`); });
  found.page.on("dialog", dialog => dialog.accept());
  return people[key] = found.page;
}
async function join(key, name, roles) {
  const page = await person(key);
  state.accounts[key] = await register(page, name);
  // Several sign-ups in a row from one address are slowed down on purpose, and register() waits and tries again.
  // Only that is expected, and only here: the same answer anywhere later still fails the journey.
  const list = problems.find(([who]) => who === key)[1];
  for (let index = list.length - 1; index >= 0; index--) if (/status of 429/.test(list[index])) list.splice(index, 1);
  await grantRoles(pool, state.accounts[key].username, roles);
  state.sessions[key] = await page.context().storageState();
  return page;
}
// A page answers clicks only once it has finished loading its scripts.
const settled = page => page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
const steps = [];
const step = (title, run) => steps.push([title, run]);

step("an administrator releases the official libraries", async () => {
  await pool.query("delete from platform.website_owner");
  const page = await join("owner", "Archivist", ["admin", "player"]);
  await page.goto("/admin/system");
  const button = page.getByRole("button", { name: "Mark as official" });
  if (await button.count()) {
    await button.click(); await page.getByRole("button", { name: /^Yes/ }).click();
    await page.getByText(/official records are now visible|Everything was already marked/).waitFor({ timeout: 90000 });
  }
  assert.equal((await one("select count(*)::int n from races where is_system_canon")).n, 56);
});
step("a G.O.D. and two players join, and see the official Races", async () => {
  const god = await join("god", "Marlow", ["god", "player"]);
  await join("wren", "Wren", ["player"]); await join("tam", "Tamsin", ["player"]);
  await god.goto("/heavens/races");
  await god.getByText("Centaur", { exact: false }).first().waitFor();
});
step("the G.O.D. writes a World", async () => {
  const god = await person("god");
  await god.goto("/worlds");
  await god.getByRole("button", { name: "Create world", exact: true }).click();
  const form = god.getByRole("dialog", { name: "Create a world" });
  await form.getByRole("textbox", { name: "World name" }).fill("Tidewatch");
  await form.getByRole("textbox", { name: "Description" }).fill("Islands held together by old bridges.");
  await form.getByRole("button", { name: "Create world", exact: true }).click();
  await god.getByText("World created.", { exact: false }).waitFor({ timeout: 60000 });
  await god.getByRole("link", { name: "Open Tidewatch" }).first().click();
  await god.waitForURL(url => /^\/worlds\/[0-9a-f-]{36}/.test(url.pathname), { timeout: 60000 });
  state.world = new URL(god.url()).pathname.split("/")[2];
  await god.getByRole("heading", { name: "Tidewatch" }).first().waitFor();
});
step("and draws its first map in the Atlas, which is there after a reload", async () => {
  const god = await person("god"), atlas = god.getByRole("region", { name: "Atlas V2 mapmaker" });
  const canvas = god.getByRole("region", { name: "Map canvas: Lantern Harbor", exact: true });
  await god.goto(`/worlds/${state.world}?tab=atlas`);
  // Editing belongs to one window at a time. Take it back if an earlier window still holds it.
  const editing = god.getByText("You are editing", { exact: true }).first(), take = god.getByRole("button", { name: /^(Reclaim control|Start editing)$/ }).first();
  await editing.or(take).first().waitFor();
  await settled(god);
  if (await take.count()) await take.click();
  await editing.waitFor();
  await atlas.getByText("Create a map", { exact: true }).click();
  await atlas.getByRole("textbox", { name: "New map name" }).fill("Lantern Harbor");
  await atlas.getByRole("combobox", { name: "Map type" }).selectOption({ label: "Tactical map" });
  await atlas.getByRole("button", { name: /^Small ·/ }).click();
  await atlas.getByRole("combobox", { name: "Starting terrain" }).selectOption({ label: "Grassland" });
  await atlas.getByRole("button", { name: "Create map", exact: true }).click();
  await canvas.waitFor({ timeout: 60000 });
  await god.getByRole("status").filter({ hasText: "Saved · revision 1" }).first().waitFor({ timeout: 60000 });
  await shot(god, "play-atlas");
  await god.reload();
  await atlas.getByRole("combobox", { name: "Open map" }).selectOption({ label: "Lantern Harbor" }).catch(() => {});
  await canvas.waitFor({ timeout: 60000 });
});
step("a Campaign takes its own copy of that World, with Races, systems and starting points", async () => {
  const god = await person("god");
  await god.goto("/heavens/campaigns/new");
  await settled(god);
  const fields = { name: "Bridges of Tidewatch", overview: "Two friends follow a drowned bell.", attributePoints: 150, skillPoints: 100, maxStartingSkill: 50,
    pointsToUnlockNextTier: 25, maxPointsInSkill: 100, startingCreditAmount: 500, assignedFatePoints: 3 };
  for (const [name, value] of Object.entries(fields)) await god.locator(`[name="${name}"]`).fill(String(value));
  const races = god.getByRole("region", { name: /^All Races/ });
  for (const race of ["Educated Human", "Forge Dwarf", "Centaur"]) await races.getByRole("checkbox", { name: "Select " + race, exact: true }).check();
  for (const system of ["Tier 1", "Tier 2", "Tier 3", "Spellcraft"]) await god.getByRole("checkbox", { name: system, exact: true }).check();
  for (const genre of ["Fantasy", "Universal"]) await god.getByLabel("Item genres").locator("label").filter({ hasText: genre }).getByRole("checkbox").check();
  // Genres fill the list on the left. The G.O.D. still chooses what the Campaign really has.
  await god.waitForFunction(() => [...document.querySelectorAll("button")].some(button => button.textContent.trim() === "Move All →" && !button.disabled));
  await god.getByRole("button", { name: "Move All →" }).click();
  await god.getByText("All matching Items have been added.").waitFor();
  await god.getByLabel("Source World", { exact: true }).selectOption(state.world);
  await god.getByRole("button", { name: "Prepare current private baseline" }).click();
  const review = god.getByRole("button", { name: "Review inheritance", exact: true });
  await god.waitForFunction(() => [...document.querySelectorAll("button")].some(button => button.textContent === "Review inheritance" && !button.disabled));
  await review.click();
  await god.getByLabel("I reviewed this independent continuity and its pinned source baseline.").check();
  await god.getByRole("button", { name: "Create Campaign", exact: true }).click();
  await god.waitForURL(url => url.pathname === "/heavens" && url.searchParams.has("campaign"), { timeout: 120000 });
  state.campaign = Number(new URL(god.url()).searchParams.get("campaign"));
  await shot(god, "play-campaign", { fullPage: true });
  const copy = await one("select x.world_id from world_campaign_context c join world_campaign_continuity x on x.context_id=c.id where c.campaign_id=$1", [state.campaign]);
  assert.ok(copy && copy.world_id !== state.world, "the Campaign has its own World");
});
const table = kind => `/convergence/${kind}?campaign=${state.campaign}`;
step("both players are invited and accept", async () => {
  const god = await person("god");
  await god.goto("/heavens?campaign=" + state.campaign);
  await settled(god);
  await god.getByRole("button", { name: "Add Player", exact: true }).click();
  for (const key of ["wren", "tam"]) {
    const row = god.getByRole("article").filter({ hasText: state.accounts[key].username });
    await row.getByRole("button", { name: "Invite", exact: true }).click();
    await god.getByRole("status").filter({ hasText: state.accounts[key].username }).waitFor();
  }
  for (const key of ["wren", "tam"]) {
    const page = await person(key);
    await page.goto("/convergence");
    const inbox = page.getByRole("region", { name: "Campaign invitations" });
    await inbox.getByText("Bridges of Tidewatch").waitFor();
    await settled(page);
    await inbox.getByRole("button", { name: "Accept invitation" }).click();
    await inbox.waitFor({ state: "hidden" });
  }
  const { n } = await one("select count(*)::int n from campaign_player where campaign_id=$1", [state.campaign]);
  assert.equal(n, 2);
});
step("the G.O.D. gives each player a Character", async () => {
  const god = await person("god");
  state.characters = {};
  await god.goto("/heavens?campaign=" + state.campaign);
  await settled(god);
  for (const key of ["wren", "tam"]) {
    const { username } = state.accounts[key];
    await god.getByLabel("Player", { exact: true }).selectOption({ label: username });
    await god.getByRole("button", { name: "New Character", exact: true }).click();
    await god.getByText(`New Character was created for ${username} and selected.`).waitFor({ timeout: 60000 });
    state.characters[key] = Number(await god.getByLabel("Character", { exact: true }).inputValue());
  }
});
step("a player is told plainly why something can't be done, and the G.O.D. fixes it in Campaign Settings", async () => {
  const wren = await person("wren"), god = await person("god");
  await wren.goto("/realms");
  await settled(wren);
  await wren.locator("#realm-campaign").selectOption(String(state.campaign));
  await wren.locator("#realm-character").selectOption(String(state.characters.wren));
  await wren.getByRole("button", { name: "Random Character", exact: true }).click();
  await wren.getByRole("dialog").getByRole("button", { name: /^Completely Random/ }).click();
  await wren.getByText("This Campaign has no allowed Races, so a legal random Character cannot be generated.").waitFor();
  expected.push(`wren: 500 ${origin}/realms`, "wren: console: Failed to load resource: the server responded with a status of 500 (Internal Server Error)");
  await god.goto("/heavens/campaigns?campaign=" + state.campaign);
  await settled(god);
  await god.getByRole("button", { name: "Allowed Races", exact: true }).click();
  const playable = god.getByRole("region", { name: /^Playable Races/ });
  for (const race of ["Educated Human", "Forge Dwarf"]) await playable.getByRole("checkbox", { name: "Select " + race, exact: true }).check();
  await god.getByRole("button", { name: "Save Campaign", exact: true }).click();
  await god.locator(".campaign-editor-header").getByText(/^Saved/).waitFor();
  await shot(god, "play-campaign-races");
});
step("each player builds a whole Character within the Campaign's limits and completes it", async () => {
  for (const key of ["wren", "tam"]) {
    const page = await person(key), id = state.characters[key];
    await page.goto("/realms");
    await settled(page);
    await page.locator("#realm-campaign").selectOption(String(state.campaign));
    await page.locator("#realm-character").selectOption(String(id));
    await page.getByRole("button", { name: "Random Character", exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name: /^Completely Random/ }).click();
    await page.waitForURL("**/realms/characters/" + id, { timeout: 60000 });
    await page.getByRole("tab").first().waitFor();
    await settled(page);
    await shot(page, "play-character-" + key, { fullPage: true });
    await page.getByRole("button", { name: "Complete Character", exact: true }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Complete Character", exact: true }).click();
    await page.getByText("Character creation is complete.", { exact: false }).first().waitFor({ timeout: 60000 });
    // What was saved is within what the Campaign allows.
    const saved = await one(`select p.creation_completed_at is not null as completed, p.credits_remaining::float credits,
      exists(select 1 from campaign_allowed_race r where r.campaign_id=$2 and r.race_id=p.race_id) as playable,
      (select sum(points)::int from campaign_character_skill_allocation where character_id=$1) as skills,
      (select max(points)::int from campaign_character_skill_allocation where character_id=$1) as highest
      from campaign_character_profile p where p.character_id=$1`, [id, state.campaign]);
    assert.ok(saved.completed && saved.playable, "complete, with a playable Race");
    assert.ok(saved.skills > 0 && saved.skills <= 100 && saved.highest <= 50, JSON.stringify(saved));
    assert.ok(saved.credits >= 0 && saved.credits <= 500, JSON.stringify(saved));
  }
});
const button = (within, name) => within.getByRole("button", { name, exact: true });
const runs = tool => `/convergence/god/run-active?campaign=${state.campaign}&session=${state.session}&scene=${state.scene}${tool ? "&workspace=" + tool : ""}`;
const plays = (key, tab) => `/convergence/play?campaign=${state.campaign}&character=${state.characters[key]}${tab ? "&tab=" + tab : ""}`;
const names = async () => Object.fromEntries(await Promise.all(["wren", "tam"].map(async key => [key, (await one("select name from campaign_character where id=$1", [state.characters[key]])).name])));
async function visit(page, url) { await page.goto(url); await settled(page); }
step("the G.O.D. starts a Session and both players see it open", async () => {
  const god = await person("god"), who = await names();
  await visit(god, table("god/prepare"));
  await button(god, "Quick Start").first().click();
  const dialog = god.getByRole("dialog");
  await dialog.getByLabel("Session title (optional)", { exact: true }).fill("The drowned bell");
  await dialog.getByLabel("Opening description for Players (optional)", { exact: true }).fill("Fog rolls over Lantern Harbor.");
  for (const name of Object.values(who)) await dialog.getByRole("checkbox", { name }).first().check();
  await button(dialog, "Review Quick Start").click();
  await button(dialog, "Start mapless Session").click();
  await god.waitForURL(url => url.pathname.endsWith("run-active") && !!url.searchParams.get("scene"), { timeout: 60000 });
  const at = new URL(god.url()).searchParams;
  state.session = Number(at.get("session")); state.scene = Number(at.get("scene"));
  for (const key of ["wren", "tam"]) {
    const page = await person(key);
    await visit(page, plays(key));
    await page.getByText("Fog rolls over Lantern Harbor.").first().waitFor();
  }
  await shot(god, "play-run"); await shot(await person("wren"), "play-player");
  // One player can't open the table as the other player's Character.
  const tam = await person("tam");
  assert.equal((await tam.request.get(plays("wren"))).status(), 404);
});
step("a private percentile check reaches one player, who rolls it, and the G.O.D. sees the result", async () => {
  const god = await person("god"), wren = await person("wren"), tam = await person("tam"), who = await names();
  await visit(god, runs("checks"));
  const compose = god.locator(".called-check-compose--check");
  await compose.getByLabel("Purpose", { exact: true }).fill("Hear the bell");
  await compose.getByRole("combobox", { name: /^Visibility/ }).selectOption("private");
  await compose.locator("fieldset label").filter({ hasText: who.wren }).locator("input").check();
  await button(compose, "Issue Called Check").click();
  await god.getByText("Called Check issued with frozen per-recipient mechanics.").waitFor();
  await visit(wren, plays("wren", "rolls"));
  const check = wren.locator("article").filter({ has: wren.getByRole("heading", { name: "Hear the bell", exact: true }) });
  await check.getByRole("combobox").first().selectOption("digital");
  await button(check, "Roll Percentile").click();
  await god.locator(".called-check-batch").filter({ hasText: "Hear the bell" }).getByText("RESOLVED", { exact: true }).waitFor({ timeout: 60000 });
  await shot(wren, "play-roll");
  await visit(tam, plays("tam", "rolls"));
  assert.equal(await tam.getByText("Hear the bell").count(), 0, "a private check stays private");
  const roll = await one("select * from campaign_session_roll where session_id=$1 order by id desc limit 1", [state.session]);
  assert.ok(roll, "the roll was saved");
});
const panel = page => page.locator(".tb-panel");
async function live(page, url) {
  await visit(page, url);
  await page.locator(".tabletop-live-status--live").first().waitFor({ timeout: 60000 });
  await button(page, "Map").first().click();
}
const choose = async (page, label) => { await button(panel(page), label).first().click(); await button(panel(page), "Confirm " + label).click(); };
async function closing(god, title, submit) {
  const form = panel(god).locator("details").filter({ has: god.locator("summary", { hasText: title }) }).first();
  await form.locator("summary").first().click();
  await form.locator("[name=reason]").fill("The harbor is quiet again.");
  await button(form, submit).click();
}
step("a fight starts, both players act in turn, and the G.O.D. closes it", async () => {
  const god = await person("god"), wren = await person("wren"), tam = await person("tam"), who = await names();
  await live(god, runs("live"));
  await button(god, "Start a fight").first().click();
  for (const name of Object.values(who)) await panel(god).getByRole("checkbox", { name, exact: true }).check();
  await shot(god, "play-fight-start");
  await button(panel(god), "Start combat").click();
  await panel(god).getByText(/^Round 1 · Initiative/).first().waitFor({ timeout: 60000 });
  await live(wren, plays("wren", "rolls")); await live(tam, plays("tam", "rolls"));
  await shot(wren, "play-fight-player"); await shot(god, "play-fight-god");
  // Whoever holds the highest Initiative acts. Nobody else is offered a choice.
  const next = button(panel(god), "Next Round"), advance = button(panel(god), "Advance Initiative"), passed = [];
  for (let turn = 0; turn < 60 && !await next.isEnabled(); turn++) {
    let acted = false;
    for (const [key, page] of [["wren", wren], ["tam", tam]]) if (!passed.includes(key) && await button(panel(page), "Pass").count()) { await choose(page, "Pass"); passed.push(key); acted = true; break; }
    if (!acted && await advance.isEnabled()) await advance.click();
    await god.waitForTimeout(500);
  }
  assert.equal(passed.length, 2, "both players had a turn");
  await next.click();
  await panel(god).getByText(/^Round 2 · Initiative/).first().waitFor({ timeout: 60000 });
  await panel(wren).getByText(/^Round 2 · Initiative/).first().waitFor({ timeout: 60000 });
  // Everyone's place survives a reload in the middle of a fight.
  await live(wren, plays("wren", "rolls"));
  await panel(wren).getByText(/^Round 2 · Initiative/).first().waitFor();
  await closing(god, "End encounter", "End combat");
  await closing(god, "Reconcile and return to exploration", "Resume exploration");
  await god.getByRole("button", { name: "Start a fight", exact: true }).first().waitFor({ timeout: 60000 });
});
step("the Session is finalized and its history stays", async () => {
  const god = await person("god"), wren = await person("wren");
  for (const [tool, name] of [["scenes", "Complete Scene"], ["closeout", "Finalize Session"]]) {
    await visit(god, runs(tool));
    await button(god, name).first().click();
    const dialog = god.getByRole("dialog");
    await button(dialog, name).click();
    await dialog.waitFor({ state: "hidden" });
  }
  await god.getByText("Session finalized. Awards recorded; existing history preserved.").waitFor({ timeout: 60000 });
  assert.equal((await one("select status from campaign_session where id=$1", [state.session])).status, "completed");
  await visit(wren, plays("wren", "history"));
  await wren.getByText("The drowned bell").first().waitFor();
  await shot(wren, "play-history");
});

try {
  for (const [index, [title, run]] of steps.entries()) {
    if (index + 1 < start) continue;
    const began = Date.now(); now = index + 1;
    await run();
    writeFileSync(file, JSON.stringify(state));
    console.log(`${index + 1}. ${title} (${((Date.now() - began) / 1000).toFixed(1)}s)`);
  }
  const seen = problems.flatMap(([who, list]) => list.map(text => `${who}: ${text}`));
  // Tables still open when the Session is finalized ask once more for its live map, and are told it has ended.
  assert.deepEqual(missing.filter(text => text !== `step ${steps.length}: /api/tabletop/atlas`), []);
  assert.deepEqual(seen.filter(text => !expected.includes(text) && !/status of 404/.test(text)), []);
  console.log("Play journey passed.");
} catch (error) {
  for (const [key, page] of Object.entries(people)) { console.error(key, page.url()); await shot(page, "play-failed-" + key).catch(() => {}); }
  console.error(problems.flatMap(([who, list]) => list.slice(0, 5).map(text => `${who}: ${text}`)).join("\n"));
  console.error(error);
  process.exitCode = 1;
} finally { await browser.close(); await pool.end(); }

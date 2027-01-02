// The whole game from an empty site, only through the pages people use: libraries, a World, a Campaign, two players,
// their Characters, a live Session with rolls and combat, and everything still there afterwards.
import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { root } from "../../tools/lib/database.mjs";
import { grantRoles, register, testPool } from "./accounts.mjs";
import { launch, markOfficial, origin, shot, visitor } from "./browser.mjs";

const browser = await launch(), pool = await testPool(), people = {}, problems = [];
const one = async (text, values = []) => (await pool.query(text, values)).rows[0];
const expected = [], missing = [], over = [];
let now = 0;
const file = path.join(root, `.local/play-state-${process.env.SERRIAN_TEST_DATABASE ?? "journey"}.json`), start = Number(process.env.FROM ?? 1);
const state = start > 1 && existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : { sessions: {}, accounts: {} };
async function person(key) {
  if (people[key]) return people[key];
  const found = await visitor(browser, state.sessions[key] ? { storageState: state.sessions[key] } : {});
  problems.push([key, found.problems]);
  found.page.on("response", response => { if (response.status() === 404) { const { pathname, searchParams } = new URL(response.url()); missing.push({ step: now, path: pathname, scene: Number(searchParams.get("scene")) }); } });
  found.page.on("dialog", dialog => dialog.accept());
  return people[key] = found.page;
}
async function join(key, name, roles) {
  const page = await person(key);
  state.accounts[key] = await register(page, name);
  await grantRoles(pool, state.accounts[key].username, roles);
  state.sessions[key] = await page.context().storageState();
  return page;
}
// A page answers clicks only once it has finished loading its scripts.
const settled = page => page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
const steps = [];
const step = (title, run) => steps.push([title, run]);

step("an administrator releases the official libraries", async () => {
  await pool.query("delete from website_owner");
  const page = await join("owner", "Archivist", ["admin", "player"]);
  await markOfficial(page);
  assert.equal((await one("select count(*)::int n from races where not is_system_canon")).n, 0);
});
step("a G.O.D. and two players join, and see the official Races", async () => {
  const god = await join("god", "Marlow", ["god", "player"]);
  await join("wren", "Wren", ["player"]); await join("tam", "Tamsin", ["player"]);
  await god.goto("/heavens/races");
  await god.getByText("Hill Dwarf", { exact: false }).first().waitFor();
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
  // A new map is private. Players can only be put on one that is shared.
  await atlas.getByRole("combobox", { name: "Map visibility" }).selectOption("world");
  await atlas.getByRole("button", { name: "Save map", exact: true }).click();
  await god.getByRole("status").filter({ hasText: "Saved · revision 2" }).first().waitFor({ timeout: 60000 });
  await shot(god, "play-atlas");
  await god.reload();
  await atlas.getByRole("combobox", { name: "Open map" }).selectOption({ label: "Lantern Harbor" }).catch(() => {});
  await canvas.waitFor({ timeout: 60000 });
  assert.equal(await atlas.getByRole("combobox", { name: "Map visibility" }).inputValue(), "world");
});
step("a Campaign takes its own copy of that World, with Races, systems and starting points", async () => {
  const god = await person("god");
  await god.goto("/heavens/campaigns/new");
  await settled(god);
  await god.getByLabel("Where it’s set").selectOption(state.world);
  await god.getByText("doesn’t list what exists there yet").waitFor({ timeout: 60000 });
  const fields = { name: "Bridges of Tidewatch", overview: "Two friends follow a drowned bell.", attributePoints: 150, skillPoints: 100, maxStartingSkill: 50,
    pointsToUnlockNextTier: 25, maxPointsInSkill: 100, startingCreditAmount: 500, assignedFatePoints: 3 };
  for (const [name, value] of Object.entries(fields)) await god.locator(`[name="${name}"]`).fill(String(value));
  const races = god.getByRole("region", { name: /^All Races/ });
  for (const race of ["High Elf", "Forge Dwarf", "Hill Dwarf"]) await races.getByRole("checkbox", { name: "Select " + race, exact: true }).check();
  for (const system of ["Tier 1", "Tier 2", "Tier 3", "Spellcraft"]) await god.getByRole("checkbox", { name: system, exact: true }).check();
  for (const genre of ["Fantasy", "Universal"]) await god.getByLabel("Item genres").locator("label").filter({ hasText: genre }).getByRole("checkbox").check();
  // Genres fill the list on the left. The G.O.D. still chooses what the Campaign really has.
  await god.waitForFunction(() => [...document.querySelectorAll("button")].some(button => button.textContent.trim() === "Move All →" && !button.disabled));
  await god.getByRole("button", { name: "Move All →" }).click();
  await god.getByText("All matching Items have been added.").waitFor();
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
  for (const race of ["High Elf", "Forge Dwarf"]) await playable.getByRole("checkbox", { name: "Select " + race, exact: true }).check();
  await god.getByRole("button", { name: "Save Campaign", exact: true }).click();
  await god.locator(".campaign-editor-header").getByText(/^Saved/).waitFor();
  await shot(god, "play-campaign-races");
});
step("points run out and a Race's maximum holds while a Character is made, for the player and for the G.O.D.", async () => {
  const wren = await person("wren"), god = await person("god"), id = state.characters.wren;
  const score = (page, name) => page.getByLabel(name + " Score", { exact: true }), says = (page, text) => page.getByRole("status").filter({ hasText: text }).first().waitFor();
  const saved = () => one(`select sum(value)::int total, max(value) filter (where attribute_key='STR')::int strength from campaign_character_attribute where character_id=$1`, [id]);
  const { id: race, cap } = await one("select r.id, c.max_value::int cap from races r join race_attribute_caps c on c.race_id=r.id and c.attribute_key in ('STR','Strength') where r.name='High Elf'");
  await visit(wren, "/realms/characters/" + id);
  await wren.getByLabel(/^Race/).first().selectOption(String(race)); await wren.getByText("RACE RECORD").waitFor();
  await wren.getByRole("tab", { name: /^Attributes/ }).first().click();
  // All 150 points are used: six Attributes at 25.
  await score(wren, "Strength").fill("90"); await says(wren, "No Attribute Points are left. Take some from another Attribute to raise Strength."); assert.equal(await score(wren, "Strength").inputValue(), "25");
  for (const name of ["Dexterity", "Constitution", "Charisma"]) await score(wren, name).fill("0");
  await score(wren, "Strength").fill("99"); await says(wren, `${cap} is the highest Strength for High Elf. After creation, only Quintessence goes past it.`); assert.equal(await score(wren, "Strength").inputValue(), String(cap));
  await score(wren, "Strength").scrollIntoViewIfNeeded(); await shot(wren, "play-limits-attributes");
  await wren.getByRole("tab", { name: /^Skills/ }).first().click();
  const skills = wren.getByLabel(/ Points Invested$/), name = async index => (await skills.nth(index).getAttribute("aria-label")).replace(" Points Invested", "");
  const first = await name(0); await wren.getByLabel(first + " Points Invested", { exact: true }).fill("90"); await says(wren, `50 is the most ${first} can have at the start.`);
  // Its branches are open now, so the next ones are found by name.
  const roots = await wren.locator(".character-skill-groups .character-skill-group > div > .character-skill-branch > .character-skill-row").getByLabel(/ Points Invested$/).evaluateAll(inputs => inputs.map(input => input.getAttribute("aria-label")));
  await wren.getByLabel(roots[1], { exact: true }).fill("90"); assert.equal(await wren.getByLabel(roots[1], { exact: true }).inputValue(), "50");
  await wren.getByLabel(roots[2], { exact: true }).fill("1"); await says(wren, "No Skill Points are left. Take some from another Skill first."); assert.equal(await wren.getByLabel(roots[2], { exact: true }).inputValue(), "0");
  await wren.getByText("100 / 100 points · 0 left").waitFor(); await wren.getByLabel(roots[2], { exact: true }).scrollIntoViewIfNeeded(); await shot(wren, "play-limits-skills");
  await button(wren, "Save Character").first().click(); await wren.getByText("Character draft saved.").waitFor();
  assert.ok((await saved()).total <= 150); assert.equal((await saved()).strength, cap);
  // The G.O.D. is held to the same limits until they set them aside.
  await visit(god, "/heavens/characters/" + id); await god.getByRole("tab", { name: /^Attributes/ }).first().click();
  await score(god, "Strength").fill("99"); await says(god, `${cap} is the highest Strength`); await shot(god, "play-limits-god");
  await button(god, "Set the limits aside").click(); await score(god, "Strength").fill("99"); await score(god, "Dexterity").fill("70");
  await button(god, "Save Character").first().click(); await god.getByText("G.O.D. changes were saved to the Character record.").waitFor();
  assert.equal((await saved()).strength, 99); await shot(god, "play-limits-aside");
  // What the G.O.D. gave stays with this Character, and the limits hold from there, for the player too.
  await button(god, "Follow the limits again").click(); await score(god, "Strength").fill("100"); await says(god, "99 is the highest Strength");
  await visit(wren, "/realms/characters/" + id); await wren.getByRole("tab", { name: /^Attributes/ }).first().click();
  await score(wren, "Dexterity").fill("80"); await says(wren, "70 is the highest Dexterity"); assert.equal(await score(wren, "Dexterity").inputValue(), "70");
  await score(wren, "Constitution").fill("5"); await says(wren, "No Attribute Points are left."); assert.equal(await score(wren, "Constitution").inputValue(), "0");
  // The G.O.D. takes it back, and the Campaign's own points count again.
  await visit(god, "/heavens/characters/" + id); await god.getByRole("tab", { name: /^Attributes/ }).first().click(); await button(god, "Set the limits aside").click();
  await score(god, "Dexterity").fill("0"); await score(god, "Strength").fill(String(cap)); await button(god, "Save Character").first().click(); await god.getByText("G.O.D. changes were saved to the Character record.").waitFor();
  assert.equal((await saved()).strength, cap); assert.equal((await one("select creation_given given from campaign_character_profile where character_id=$1", [id])).given, null);
});
step("a player rolls their Fate Points once, and the G.O.D. can change them and put the roll back", async () => {
  const wren = await person("wren"), god = await person("god"), id = state.characters.wren, kept = () => one("select fate_roll::int roll, fate_points::int points from campaign_character_profile where character_id=$1", [id]);
  const before = await kept(), setup = await one("select fate_point_method method, assigned_fate_points assigned, fate_point_share share, fate_point_rounding rounding from campaign where id=$1", [state.campaign]);
  await pool.query("update campaign set fate_point_method='Rolled', assigned_fate_points=null, fate_point_share='half', fate_point_rounding='up' where id=$1", [state.campaign]);
  await pool.query("update campaign_character_profile set fate_points=null where character_id=$1", [id]);
  await visit(wren, "/realms/characters/" + id); await button(wren, "Roll 1d10").scrollIntoViewIfNeeded(); await shot(wren, "play-fate-before"); await button(wren, "Roll 1d10").click();
  await wren.getByText(/^.*You rolled \d+, which gives \d+\./).waitFor(); const { roll, points } = await kept(); assert.equal(points, Math.ceil(roll / 2));
  assert.equal(await button(wren, "Roll 1d10").count(), 0); assert.equal(await wren.getByLabel("Fate Points", { exact: true }).count(), 0); await shot(wren, "play-fate-rolled");
  await visit(god, "/heavens/characters/" + id); await god.getByLabel(/^Fate Points/).fill("9"); await button(god, "Put back the rolled " + points).scrollIntoViewIfNeeded(); await shot(god, "play-fate-god");
  await button(god, "Save Character").first().click(); await god.getByText("G.O.D. changes were saved to the Character record.").waitFor(); assert.deepEqual(await kept(), { roll, points: 9 });
  await button(god, "Put back the rolled " + points).click(); await button(god, "Save Character").first().click(); await god.getByText("G.O.D. changes were saved to the Character record.").waitFor(); await god.waitForTimeout(1500); assert.deepEqual(await kept(), { roll, points });
  await pool.query("update campaign set fate_point_method=$2, assigned_fate_points=$3, fate_point_share=$4, fate_point_rounding=$5 where id=$1", [state.campaign, setup.method, setup.assigned, setup.share, setup.rounding]);
  await pool.query("update campaign_character_profile set fate_roll=$2, fate_points=$3 where character_id=$1", [id, before.roll, before.points]);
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
step("a Character looks like their Race from the start, and the player dresses them", async () => {
  const page = await person("wren"), id = state.characters.wren, seen = [], keep = response => seen.push(`${response.status()} ${new URL(response.url()).pathname}`);
  const { race } = await one("select r.name race from campaign_character_profile p join races r on r.id=p.race_id where p.character_id=$1", [id]);
  const open = async () => { await page.goto("/realms/characters/" + id); await page.getByRole("tab", { name: "Appearance" }).click(); await page.getByText("On the character sheet").waitFor(); await page.getByRole("button", { name: "Clothes", exact: true }).click(); };
  page.on("response", keep); await open(); await settled(page); page.off("response", keep);
  const art = "/art/races/" + race.toLowerCase().replaceAll(" ", "-");
  // 304: the browser has the picture already, and the site says it is still the same.
  assert.ok(seen.some(line => [200, 304].some(status => line.startsWith(status + " " + art))), race + ": " + seen.filter(line => line.includes("/art/")).join(", "));
  const cloak = page.getByRole("button", { name: "Cloak", exact: true }); await cloak.click(); await shot(page, "play-dress", { fullPage: true });
  await page.getByRole("button", { name: "Save appearance", exact: true }).first().click(); await page.getByText("Appearance saved.").waitFor();
  await open(); await cloak.and(page.locator("[aria-pressed=true]")).waitFor();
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
async function calculator(page) {
  await button(page, "Tools").click(); await button(page.getByRole("group", { name: "All tools" }), "Spell calculator").click();
  const tool = page.locator(".ct-tool").filter({ hasText: "Spell calculator" });
  return { tool, choice: name => tool.getByRole("combobox", { name, exact: true }), ready: tool.getByRole("region", { name: "Ready to cast" }) };
}
step("a player changes a Spell they know during play and casts it, and makes up a new one", async () => {
  const wren = await person("wren"), id = state.characters.wren;
  // A Master of Spellcraft with the Fire Sphere, whatever the random Character got.
  await pool.query("update campaign_character_profile set base_magic_steps=4 where character_id=$1", [id]);
  const give = async (name, points, parent = null) => {
    const { skill } = await one("select id skill from skill where name=$1 and created_by_user_id is null", [name]);
    return (await one("update campaign_character_skill_allocation set points=$3 where character_id=$1 and skill_id=$2 and parent_allocation_id is not distinct from $4::int returning id", [id, skill, points, parent])
      ?? await one("insert into campaign_character_skill_allocation (character_id, skill_id, points, parent_allocation_id) values ($1,$2,$3,$4) returning id", [id, skill, points, parent])).id;
  };
  await give("Channeling", 20); await give("Scorching Ray", 25, await give("Fire", 25, await give("Spellcraft", 25)));
  await visit(wren, plays("wren"));
  const { tool, choice, ready } = await calculator(wren), spell = choice("Spell");
  await spell.selectOption({ label: "Scorching Ray" });
  await button(tool, "More: Damage points").click(); await button(tool, "More: Damage points").click();
  await tool.getByLabel("Add a modifier").selectOption("concentration");
  await tool.getByRole("region", { name: "What is different" }).getByText(/Concentration/).waitFor();
  await shot(wren, "play-spell-change");
  await button(tool, "Ready this Spell").click();
  await button(ready, "Use Scorching Ray").waitFor();
  // Changed once more: now it heals, so nobody is hurt before the fight.
  await button(ready, "Change it").click();
  await button(tool, "Take out Damage").click(); await tool.getByLabel("Add a part").selectOption("effect healing"); await choice("Where this Healing goes").selectOption("full-body");
  await button(tool, "Ready this Spell").click(); await tool.getByText("What is different").waitFor({ state: "detached" });
  const cost = Number(/(\d+) Mana/.exec(await ready.innerText())[1]);
  await button(ready, "Use Scorching Ray").click();
  const cast = wren.getByRole("dialog", { name: "Scorching Ray" });
  await cast.getByRole("checkbox").first().check();
  await shot(wren, "play-spell-cast");
  if (await button(cast, "Refresh Preview").isEnabled()) await button(cast, "Refresh Preview").click();
  await cast.getByRole("button", { name: `Roll · Spend ${cost} Mana` }).click();
  await cast.getByText(/^Rolled \d+, needed/).waitFor();
  await button(cast, "Done").click();
  const { spent } = await one("select mana_spent::float spent from campaign_character_active_mana where character_id=$1 order by mana_spent desc limit 1", [id]);
  assert.equal(spent, cost, "the changed Spell costs what the calculator said");

  await spell.selectOption({ label: "New Spell" });
  await tool.getByLabel("Name", { exact: true }).fill("Lantern Ward"); await choice("Sphere").selectOption({ label: "Fire" });
  await choice("Range").selectOption("self"); await tool.getByLabel("Add a part").selectOption("effect buff"); await tool.getByLabel("Add a part").selectOption("duration combat-round");
  await tool.getByLabel("What this Buff changes").selectOption({ label: "Defense rolls" });
  await shot(wren, "play-spell-new");
  await button(tool, "Ready this Spell").click();
  await ready.getByText("Ready: Lantern Ward").waitFor();
  await shot(wren, "play-spell-ready");
  await button(ready, "Put it away").click(); await ready.waitFor({ state: "detached" });
});
step("a player gives hit points for Mana, and the G.O.D. says when time has healed them", async () => {
  const wren = await person("wren"), god = await person("god"), id = state.characters.wren;
  const kept = () => one("select (select burned_hp from campaign_character_active_health where character_id=$1) burned, (select sum(mana_spent)::float from campaign_character_active_mana where character_id=$1) spent", [id]), before = await kept();
  await visit(wren, plays("wren", "status"));
  const give = wren.locator("details.give-life").first();
  await give.locator("summary").click(); await give.getByLabel("How many").fill("2");
  await button(give, "Give 2 hit points").click(); await give.getByRole("alertdialog").scrollIntoViewIfNeeded(); await shot(wren, "play-give-life");
  await button(give, "Yes, give it").click(); await give.getByText(/^2 hit points became 50 \w+ Mana\.$/).waitFor();
  assert.deepEqual(await kept(), { burned: 2, spent: before.spent - 50 });
  // The sheet says what is missing, and only the G.O.D. can say that time has healed it.
  await visit(wren, "/realms/characters/" + id); await wren.getByRole("tab", { name: /^Attributes/ }).first().click();
  await wren.getByText("Given for Mana").waitFor(); await shot(wren, "play-given-sheet", { fullPage: true });
  assert.equal(await button(wren, "Manage Health").count(), 0);
  await visit(god, "/heavens/characters/" + id); await god.getByRole("tab", { name: /G\.O\.D/ }).first().click();
  await button(god, "Manage Health").click(); await god.getByLabel("Hit points healed").fill("1");
  await god.getByLabel("Hit points healed").scrollIntoViewIfNeeded(); await shot(god, "play-burn-heals");
  await button(god, "Time Has Healed This").click(); await god.getByText("Hit Points Given for Mana · 1").waitFor();
  assert.equal((await kept()).burned, 1);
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
  // Whoever opens the table lands on the fight, and finds the way back to it from anywhere.
  await visit(wren, plays("wren")); await panel(wren).getByText(/^Round 1 · Initiative/).first().waitFor({ timeout: 60000 });
  assert.equal(await wren.getByText("Coming Soon").count(), 0);
  for (const close of await wren.getByRole("button", { name: "Close Spell calculator", exact: true }).all()) await close.click();
  await button(wren, "Narrative").click(); await button(wren, "Go to the fight").waitFor(); await shot(wren, "play-fight-banner");
  await button(wren, "Go to the fight").click(); await panel(wren).getByText(/^Round 1 · Initiative/).first().waitFor();
  await live(wren, plays("wren", "rolls")); await live(tam, plays("tam", "rolls"));
  // Dice go on during a fight.
  await wren.getByLabel("Label", { exact: true }).fill("Does the bell ring?"); await button(wren, "Roll percentile").click();
  await wren.getByText("Roll recorded").first().waitFor();
  await shot(wren, "play-fight-player"); await shot(god, "play-fight-god");
  // The G.O.D. gives someone a penalty, sees it on them and takes it off again.
  const manage = panel(god).locator("details").filter({ has: god.locator("summary", { hasText: "Manage participant" }) }).first(), change = manage.getByRole("combobox", { name: "Change", exact: true });
  const weak = panel(god).getByText("Dust in the eyes · −10% · attack rolls · 2 more Rounds", { exact: true }).first();
  const record = async reason => { await manage.locator("[name=reason]").fill(reason); await button(manage, "Record change").click(); };
  await manage.locator("summary").first().click();
  await change.selectOption("affect");
  await manage.locator("[name=name]").fill("Dust in the eyes"); await manage.locator("[name=way]").selectOption("less"); await manage.locator("[name=amount]").fill("10"); await manage.locator("[name=times]").fill("2");
  await manage.locator("[name=name]").scrollIntoViewIfNeeded(); await shot(god, "play-fight-penalty");
  await record("The wind turns."); await weak.waitFor();
  await change.selectOption("unaffect"); await shot(god, "play-fight-penalty-on"); await record("Blinked away."); await weak.waitFor({ state: "detached" });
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
const token = id => `.tt-token[data-actor="${id}"]`;
const mapControls = page => page.getByRole("navigation", { name: "Map controls" });
async function onMap(page, url) {
  await visit(page, url);
  // Tool windows stay where someone left them, over the map too, and may cover one another.
  const close = page.locator(".ct-tool:visible").getByRole("button", { name: /^Close / });
  const clear = async () => { while (await close.count()) await close.last().dispatchEvent("click"); };
  await clear();
  await button(page, "Map").first().click();
  await page.locator(".tt-map").waitFor();
  // On a slow site they only come back once the map is there.
  await clear();
}
step("the G.O.D. adds the World's map, and the party walks onto it as their own figures", async () => {
  const god = await person("god");
  await visit(god, table("god/prepare"));
  await button(god, "Maps").first().click();
  await button(god, "Add World map").first().click();
  const library = god.getByRole("dialog", { name: "Campaign maps" });
  await library.getByLabel("World and map").selectOption({ index: 0 });
  await library.getByLabel("Where can Players walk?").selectOption("open");
  await library.getByRole("checkbox", { name: /^I reviewed revision/ }).check();
  await button(library, "Approve for this Campaign").click();
  await library.getByRole("heading", { name: "Manage World map" }).waitFor({ timeout: 60000 });
  await onMap(god, runs());
  await god.getByLabel("Opening map").selectOption({ index: 1 });
  await button(god, "Open selected map").click();
  for (const key of ["wren", "tam"]) {
    const page = await person(key);
    await onMap(page, plays(key, "rolls"));
    // Opening a map puts everyone on it. Someone who isn't there yet walks in.
    const own = page.locator(token(state.characters[key]) + '[data-own="true"][data-painted]'), enter = button(page, "Enter map");
    await own.or(enter).first().waitFor({ timeout: 60000 });
    if (await enter.count()) await enter.click();
    await own.waitFor({ timeout: 60000 });
  }
  await shot(await person("wren"), "play-map-player"); await shot(god, "play-map-god");
});
// Checks every drawn frame: the figure is there, it really moves, and its fallback initial never flashes up.
async function watch(page, id) {
  await page.locator(token(id) + "[data-painted]").waitFor({ timeout: 60000 });
  await page.evaluate(selector => {
    const actor = document.querySelector(selector), canvas = document.querySelector(".tt-actors"), ink = canvas.getContext("2d");
    const seen = { frames: 0, letters: 0, blank: 0, moving: 0, poses: new Set() };
    window.moved = () => seen.moving > 0;
    window.walked = () => { seen.done = true; return { ...seen, poses: seen.poses.size }; };
    requestAnimationFrame(function check() {
      if (seen.done) return;
      seen.frames++;
      if (getComputedStyle(actor.querySelector("b")).visibility !== "hidden") seen.letters++;
      const box = actor.getBoundingClientRect(), area = canvas.getBoundingClientRect(), wide = Math.round(box.width), high = Math.round(box.height * 1.3);
      const data = ink.getImageData(Math.round(box.x - area.x), Math.round(box.y - area.y - box.height * .35), wide, high).data;
      let sum = 0, count = 0;
      for (let i = 3; i < data.length; i += 4) if (data[i]) { count++; sum = (31 * sum + data[i - 1] + data[i - 2]) | 0; }
      if (!count) seen.blank++;
      seen.poses.add(sum);
      const { translate } = getComputedStyle(actor);
      if (!["none", "0px", "0px 0px"].includes(translate)) seen.moving++;
      requestAnimationFrame(check);
    });
  }, token(id));
}
step("a Character walks smoothly on every screen, and the G.O.D. can focus on them", async () => {
  const god = await person("god"), wren = await person("wren"), tam = await person("tam"), id = state.characters.wren, { wren: name } = await names();
  const place = page => page.locator(".tt-map footer").innerText().then(text => text.split(" · ").find(part => /^\d+, \d+$/.test(part)));
  for (const page of [wren, tam, god]) await watch(page, id);
  const pictures = [];
  wren.on("request", request => { if (request.url().includes(`resource=pose-${id}-`)) pictures.push(request.url()); });
  const field = wren.locator(".tt-viewport"), [x, y] = (await place(wren)).split(", ").map(Number);
  for (const [press, at] of [["s", [x, y + 1]], ["s", [x, y + 2]], ["d", [x + 1, y + 2]], ["ArrowDown", [x + 1, y + 3]]]) {
    await field.press(press);
    await wren.waitForFunction(text => document.querySelector(".tt-map footer").innerText.includes(text), at.join(", ") + " ·");
  }
  // The others get each step a moment later, on a busy computer more than a moment.
  for (const page of [tam, god]) await page.waitForFunction(() => window.moved(), null, { timeout: 10000 }).catch(() => {});
  await wren.waitForTimeout(700);
  for (const [who, page] of [["wren", wren], ["tam", tam], ["god", god]]) {
    const seen = await page.evaluate(() => window.walked());
    console.log(`   ${who} saw`, JSON.stringify(seen));
    assert.ok(seen.letters === 0 && seen.blank === 0 && seen.moving > 0 && seen.poses > 1, `${who}: ${JSON.stringify(seen)}`);
  }
  assert.equal(pictures.length, 0, "walking never downloads the figure again");
  const focus = button(god, "Focus map on " + name);
  await focus.click();
  await god.waitForFunction(text => document.querySelector(".tt-map footer")?.innerText.includes(text), `${x + 1}, ${y + 3} ·`);
  assert.equal(await focus.getAttribute("aria-pressed"), "true");
  assert.match(await mapControls(god).getByLabel("Map focus").locator("option:checked").innerText(), new RegExp("Focus on " + name));
  await shot(god, "play-map-focus");
});
step("a hidden trap stops a player until the G.O.D. decides, and a pause holds one Character", async () => {
  const god = await person("god"), wren = await person("wren"), tam = await person("tam"), { wren: name } = await names();
  await onMap(god, runs()); await onMap(wren, plays("wren", "rolls")); await onMap(tam, plays("tam", "rolls"));
  const place = page => page.locator(".tt-map footer").innerText().then(text => text.split(" · ").find(part => /^\d+, \d+$/.test(part)).split(", ").map(Number));
  const [x, y] = await place(wren), note = page => page.locator(".tt-roam small[role=status]"), tools = god.getByRole("complementary", { name: "Scene interactions" });
  const wounds = async () => (await one("select coalesce(sum(total_damage),0)::int n from campaign_character_active_health where character_id=$1", [state.characters.wren])).n;
  const unhurt = await wounds();
  await button(god, "Assisted · Nothing waiting").click();
  await tools.getByText("Traps and hazards · 0").click(); await tools.getByText("Add a hazard", { exact: true }).click();
  await tools.getByLabel("Type").first().selectOption("Pressure plate");
  for (const [label, text] of [["Private source", "Dart wall"], ["Name after discovery", "Loose tile"], ["What examination reveals", "Holes in the wall"], ["Square x", String(x)], ["Square y", String(y + 1)], ["Rule or private instructions", "Guards the bell"]]) await tools.getByLabel(label, { exact: true }).fill(text);
  await tools.getByLabel("When to trigger").selectOption("entry");
  await tools.getByLabel("Apply final damage").check(); await tools.getByLabel("Damage after defenses").fill("1");
  await shot(god, "play-trap-place");
  await button(tools, "Place hazard").click();
  await tools.getByText("Traps and hazards · 1").waitFor();

  // She heads past it, is stopped on it, and isn't told why. Her friend sees nothing. Nobody is hurt.
  await wren.locator(".tt-viewport").press("s");
  await wren.getByText("Wait here until the G.O.D. continues.").waitFor({ timeout: 20000 });
  assert.deepEqual([await place(wren), await wounds()], [[x, y + 1], unhurt]);
  for (const page of [wren, tam]) assert.doesNotMatch(await page.locator("body").innerText(), /Dart wall|Loose tile/);
  assert.doesNotMatch(await note(tam).innerText(), /Wait here/);
  await onMap(wren, plays("wren", "rolls")); await wren.getByText("Wait here until the G.O.D. continues.").waitFor({ timeout: 20000 });
  assert.equal(await wounds(), unhurt, "Loading the page again changes nothing.");
  const held = tools.getByRole("region", { name: "Movement on hold" });
  await held.getByText(name + " · Dart wall").waitFor({ timeout: 20000 });
  await shot(god, "play-trap-decide"); await shot(wren, "play-trap-wait");
  await button(held, "Apply its effect").click();
  await held.waitFor({ state: "detached", timeout: 20000 });
  assert.equal(await wounds(), unhurt + 6, "One point over the whole body is one for each of six body parts.");
  await note(wren).getByText(/Click a visible cell/).waitFor({ timeout: 20000 });
  await wren.locator(".tt-viewport").press("s");
  await wren.waitForFunction(text => document.querySelector(".tt-map footer").innerText.includes(text), `${x}, ${y + 2} ·`);

  // A pause for her alone leaves her friend free.
  await visit(god, runs("live"));
  await button(god, "Pause " + name).click(); await button(god, "Resume " + name).waitFor();
  await wren.getByText("Paused · chat and tools remain available.").first().waitFor({ timeout: 20000 });
  assert.doesNotMatch(await note(tam).innerText(), /Paused/);
  await shot(god, "play-pause-one");
  await button(god, "Resume " + name).click(); await button(god, "Pause " + name).waitFor();
  await onMap(god, runs());
});
step("a player keeps favorites and reads their sheet in a second window", async () => {
  const wren = await person("wren"), { wren: name } = await names();
  await button(wren, "Manage Character favorites").click();
  const options = wren.locator('[data-tool="shortcuts"]');
  await options.getByLabel("Review injuries", { exact: true }).check();
  await options.locator("fieldset").filter({ has: wren.locator("legend", { hasText: "Skills" }) }).getByRole("checkbox").first().check();
  await shot(wren, "play-favorites");
  await onMap(wren, plays("wren"));
  await button(wren, "★ Review injuries").click();
  const [sheet] = await Promise.all([wren.waitForEvent("popup"), button(wren, "Pop out Character sheet").click()]);
  await sheet.getByRole("heading", { name: "Character sheet · " + name }).waitFor({ timeout: 60000 });
  for (const part of ["Health and Mana", "Attributes", "Skills", "Inventory and equipment", "Spells and abilities"]) await sheet.getByRole("heading", { name: part, exact: true }).waitFor();
  const strength = await one("select value from campaign_character_attribute where character_id=$1 and attribute_key='STR'", [state.characters.wren]);
  assert.match(await sheet.getByRole("listitem").filter({ hasText: "Strength" }).innerText(), new RegExp("\\b" + strength.value + "\\b"));
  await shot(sheet, "play-sheet-window", { fullPage: true });
  await sheet.close();
  // The same favorites are on the Character's own page.
  await visit(wren, "/realms/characters/" + state.characters.wren);
  await wren.getByRole("tab", { name: /^Skills/ }).first().click();
  await wren.getByText("Frequently Used Skills", { exact: true }).click();
  assert.equal(await wren.locator("details").filter({ hasText: "Frequently Used Skills" }).locator("input:checked").count(), 1);
  await shot(wren, "play-favorites-sheet");
});
step("sheets stay private until the G.O.D. allows sharing and the player chooses who sees what", async () => {
  const god = await person("god"), wren = await person("wren"), tam = await person("tam"), who = await names();
  await visit(wren, plays("wren", "status")); await visit(tam, plays("tam", "status"));
  const consent = wren.locator("details").filter({ hasText: "Share my Character sheet" }).first(), received = tam.locator("details").filter({ hasText: "Shared with you · " + who.wren }).first();
  assert.equal(await consent.count(), 0, "off until the G.O.D. allows it");
  await visit(god, runs("live"));
  await button(god, "Allow sheet sharing").click();
  await consent.waitFor({ timeout: 60000 });
  await consent.locator("summary").first().click();
  await consent.getByLabel(who.tam, { exact: true }).check();
  await consent.getByLabel("Attributes", { exact: true }).check();
  await button(consent, "Save sheet access").click();
  await received.waitFor({ timeout: 60000 });
  await received.locator("summary").first().click();
  await received.getByRole("heading", { name: "Attributes" }).waitFor();
  await shot(tam, "play-shared-sheet"); await shot(wren, "play-share-sheet");
  // Only the chosen part leaves the server, not merely the screen.
  const skill = (await one("select s.name from campaign_character_skill_allocation a join skill s on s.id=a.skill_id where a.character_id=$1 and a.points>0 order by length(s.name) desc limit 1", [state.characters.wren])).name;
  const [shared] = (await (await tam.request.get(plays("tam", "status"))).text()).match(/Shared with you[\s\S]{0,4000}/) ?? [""];
  assert.ok(!shared.includes(skill), "Skills were not shared");
  await button(consent, "Stop sharing my sheet").click();
  await received.waitFor({ state: "detached", timeout: 60000 });
  // Turning sharing off ends every share, and turning it on again brings none of them back.
  await consent.getByLabel(who.tam, { exact: true }).check();
  await button(consent, "Select full sheet").click();
  await button(consent, "Save sheet access").click();
  await received.waitFor({ timeout: 60000 });
  await button(god, "Turn off sheet sharing").click();
  await received.waitFor({ state: "detached", timeout: 60000 });
  await button(god, "Allow sheet sharing").click();
  await consent.waitFor({ timeout: 60000 });
  await tam.waitForTimeout(1500);
  assert.equal(await received.count(), 0, "an old choice is not revived");
});
step("a prepared group and several of one Creature join a fight, each on its own square", async () => {
  const god = await person("god"), who = await names();
  await visit(god, runs("npcs"));
  const groups = god.locator("section").filter({ has: god.getByRole("heading", { name: "Prepared groups" }) }).first();
  await groups.getByText("Prepare a group or reinforcements", { exact: true }).click();
  await groups.getByLabel("Group name").fill("Harbor pack");
  await groups.getByLabel("Find NPCs or Creature definitions").fill("wolf");
  await groups.locator("[name=creature]").selectOption({ index: 1 });
  const creature = Number(await groups.locator("[name=creature]").inputValue());
  await groups.locator("[name=quantity]").fill("3");
  await button(groups, "Save prepared group").click();
  await groups.getByText("Harbor pack · group").waitFor({ timeout: 60000 });
  await onMap(god, runs());
  await god.locator(token(state.characters.wren)).waitFor({ timeout: 60000 });
  await button(god, "Start a fight").first().click();
  const fight = panel(god);
  for (const name of Object.values(who)) await fight.getByRole("checkbox", { name, exact: true }).check();
  await fight.getByLabel("Find a participant").fill("wolf");
  await button(fight, "Use Harbor pack × 3").click();
  await fight.getByText("Place the others yourself").click();
  for (const [i, [x, y]] of [[2, 2], [4, 2], [6, 2]].entries()) { await fight.getByLabel(`#${i + 1} X`).fill(String(x)); await fight.getByLabel(`#${i + 1} Y`).fill(String(y)); }
  await fight.getByText("Set or correct map scale").click();
  await fight.getByLabel("Feet per square").fill("3");
  await fight.locator("[name=why]").last().fill("Three feet to a square.");
  await shot(god, "play-group-setup");
  const wren = await person("wren");
  // Nearly all of their Mana is gone, so the Spell they make can only be paid for with life.
  await visit(wren, plays("wren", "status"));
  const purse = wren.locator("article").filter({ has: wren.getByRole("heading", { name: "Spellcraft", exact: true }) }).first(), left = Number(/(\d+) \/ \d+ Mana/.exec(await purse.innerText())[1]);
  await pool.query("update campaign_character_active_mana set mana_spent=mana_spent+$2 where character_id=$1 and system='Spellcraft'", [state.characters.wren, left - 1]);
  await onMap(wren, plays("wren"));
  const { tool, choice, ready } = await calculator(wren);
  await choice("Spell").selectOption({ label: "New Spell" });
  await tool.getByLabel("Name", { exact: true }).fill("Ring of Embers"); await choice("Sphere").selectOption({ label: "Fire" });
  await button(tool, "Take out this container").click(); await tool.getByLabel("Add a container").selectOption("aoe");
  await choice("Range").selectOption("self"); await choice("Shape").selectOption("radius"); await tool.getByLabel("Add a part").selectOption("effect damage");
  await tool.getByLabel("Add a modifier").selectOption("exclude-target");
  await button(tool, "Ready this Spell").click(); await ready.waitFor();
  const { unhurt } = await one("select coalesce(sum(total_damage), 0)::float unhurt from campaign_character_active_health where character_id=$1", [state.characters.wren]);
  await button(fight, "Start combat").click();
  await fight.getByText(/^Round 1 · Initiative/).first().waitFor({ timeout: 60000 });
  const { n } = await one("select count(*)::int n from campaign_session_encounter_participant p join campaign_session_encounter e on e.id=p.encounter_id where e.session_id=$1 and e.status='active' and p.creature_id is not null", [state.session]);
  assert.equal(n, 3, "three separate Creatures of " + creature);
  // Each stands on the map as its own figure, without anyone choosing one.
  await god.locator('.tt-token[data-actor^="-"][data-painted]').nth(2).waitFor({ timeout: 60000 });
  await shot(god, "play-group-fight");
  // The player's new Spell rolls its Sphere, so nobody has to give it a number. It reaches everyone around them, except whoever they leave out.
  await onMap(wren, plays("wren"));
  const pick = name => fight.getByRole("button", { name: new RegExp(name) }).first();
  await pick(who.wren).click();
  const manage = fight.locator("details").filter({ has: god.locator("summary", { hasText: "Manage participant" }) }).first(), change = manage.getByRole("combobox", { name: "Change", exact: true });
  await manage.locator("summary").first().click(); await change.selectOption("balance");
  await manage.locator("[name=value]").fill("60"); await manage.locator("[name=reason]").fill("First to act."); await button(manage, "Record change").click();
  await manage.locator("[name=value]").waitFor({ state: "detached" });
  await change.selectOption("sourceRule"); await button(manage, "Check equipment and abilities").click();
  await manage.getByText("What needs a ruling?").or(manage.getByText("No missing costs or checks here.")).waitFor(); assert.equal(await manage.getByRole("option", { name: "Ring of Embers (new)" }).count(), 0, "a Spell with a Sphere needs no ruling");
  await change.selectOption("");
  // News from the table starts the choice over, so it may take a second click.
  const offered = button(panel(wren), "Weapons, items & powers"), source = panel(wren).getByRole("combobox", { name: "Action source" });
  for (let i = 0; i < 20 && !await source.count(); i++) { if (await offered.count()) await offered.click(); await wren.waitForTimeout(700); }
  await source.selectOption({ label: "Ring of Embers (new)" });
  await panel(wren).getByRole("group", { name: /^Exclude Target/ }).getByRole("checkbox", { name: who.wren }).check();
  await shot(wren, "play-spell-leave-out");
  await button(panel(wren), "Review action").click(); await panel(wren).getByText("Left out · " + who.wren).waitFor();
  const risk = panel(wren).getByRole("button", { name: /^Cast anyway and risk \d+ hit points?$/ }), deadly = Number(/\d+/.exec(await risk.innerText())[0]);
  assert.equal(await button(panel(wren), "Commit action").isDisabled(), true); await panel(wren).getByText("This is raw magic: once it begins, only the G.O.D. can stop it.").waitFor(); await risk.scrollIntoViewIfNeeded(); await shot(wren, "play-spell-short");
  await risk.click(); await risk.waitFor({ state: "detached" }); await shot(wren, "play-spell-review");
  await button(panel(wren), "Commit action").click(); await panel(wren).getByText("Locked. Waiting for the other choices.").waitFor();
  for (const wolf of ["Wolf 1", "Wolf 2", "Wolf 3"]) {
    await pick(wolf).click(); await button(fight, "Hold").click(); await button(fight, "Confirm Hold").click(); await button(fight, "Hold").waitFor({ state: "detached" });
  }
  // It is under way and takes their life, so stopping it is for the G.O.D. and not for them.
  const stop = page => panel(page).getByText("Give up this action");
  await panel(wren).getByText("Only your G.O.D. can stop it now.").scrollIntoViewIfNeeded(); assert.equal(await stop(wren).count(), 0); await shot(wren, "play-raw-player");
  await pick(who.wren).click(); await fight.getByText("Whether it can still be stopped is your decision.").waitFor(); await stop(god).click();
  await button(fight, "Give up Ring of Embers (new)").scrollIntoViewIfNeeded(); await shot(god, "play-raw-god");
  await button(fight, "Advance Initiative").click();
  await fight.getByText(`Left out by the caster: ${who.wren}.`).waitFor(); await shot(god, "play-spell-lands");
  await button(fight, "Resolve actions").click(); await fight.getByRole("button", { name: new RegExp("▶ " + who.wren) }).waitFor();
  const { hurt } = await one("select coalesce(sum(total_damage), 0)::float hurt from campaign_character_active_health where character_id=$1", [state.characters.wren]);
  assert.equal(hurt, unhurt, "the Spell passes over whoever was left out");
  const { burned, mana } = await one("select (select burned_hp from campaign_character_active_health where character_id=$1) burned, (select mana_spent::float from campaign_character_active_mana where character_id=$1 and system='Spellcraft') mana", [state.characters.wren]);
  assert.ok([1, 1 + deadly].includes(burned) && mana > 0, "hit points pay for the missing Mana, and only if it works: " + burned);
  await closing(god, "End encounter", "End combat");
  await closing(god, "Reconcile and return to exploration", "Resume exploration");
  await button(god, "Start a fight").first().waitFor({ timeout: 60000 });
});
// The fight rules of January 1, 2027, each through the button that stands for it.
const plain = name => new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
const member = (page, name) => panel(page).locator(".tb-list").getByRole("button", { name: plain(name) }).first();
const opened = async details => { if (!await details.evaluate(element => element.open)) await details.locator("summary").first().click(); return details; };
const folded = (within, text) => within.locator("details").filter({ has: within.page().locator("summary", { hasText: text }) }).last();
/** One change under Manage participant, with its fields filled in. */
async function manage(god, name, change, fields = {}, picture, submit = "Record change") {
  await member(god, name).click();
  const form = await opened(panel(god).locator("details").filter({ has: god.locator("summary", { hasText: "Manage participant" }) }).first());
  await form.getByRole("combobox", { name: "Change", exact: true }).selectOption(change);
  for (const [field, value] of Object.entries({ ...fields, reason: "As the table agreed." })) {
    const input = form.locator(`[name=${field}]`);
    if (typeof value === "boolean") await input.setChecked(value);
    else if (await input.evaluate(element => element.tagName) === "SELECT") await input.selectOption(value); else await input.fill(value);
  }
  if (picture) { await form.locator("[name=reason]").scrollIntoViewIfNeeded(); await shot(god, picture); }
  // Right after another change the screen may still show the moment before it. The site says so, and the same click works a moment later.
  const done = form.locator("[name=reason]"), early = form.getByText("The encounter changed. Review the table before acting.");
  for (let i = 0; i < 5; i++) {
    await button(form, submit).click(); await done.or(early).first().waitFor({ state: "attached" });
    await Promise.race([done.waitFor({ state: "detached" }), early.waitFor()]);
    if (!await done.count()) return;
    await god.waitForTimeout(1500);
  }
  assert.fail("The change is never recorded.");
}
/** Waiting for a turn may have left another action open. */
async function shuts(page) { const other = button(panel(page), "Cancel"); if (await other.count()) await other.first().click(); }
/** Opens what someone can use and picks one of them. News from the table starts the choice over, so it may take a second click. */
async function chooses(page, name, source) {
  await member(page, name).click();
  await shuts(page);
  const offered = button(panel(page), "Weapons, items & powers"), choice = panel(page).getByRole("combobox", { name: "Action source" });
  for (let i = 0; i < 20 && !await choice.count(); i++) { if (await offered.count()) await offered.click(); await page.waitForTimeout(700); }
  await choice.selectOption(await choice.locator("option").filter({ hasText: new RegExp("^" + plain(source).source) }).first().getAttribute("value"));
}
/** Waits for now. Their screen may still show a turn that is over, and then there is nothing to confirm. */
async function holds(page) {
  const hold = button(panel(page), "Hold"), confirm = button(panel(page), "Confirm Hold");
  // An earlier try can have stopped halfway.
  const begun = await confirm.count(); if (!begun && !await hold.count()) return;
  await (begun ? Promise.resolve() : hold.click({ timeout: 3000 })).then(() => confirm.click({ timeout: 3000 })).then(() => confirm.waitFor({ state: "detached" })).catch(() => {});
}
/** Lets time pass until something shows. Nobody else does anything about it meanwhile. */
async function passes(god, shown, players) {
  const advance = button(panel(god), "Advance Initiative"), asked = button(panel(god), "Review responses"), nobody = button(panel(god), "Nobody else steps in"), aware = button(panel(god), "Record eligibility");
  for (let i = 0; i < 90; i++) {
    if (await shown.count()) return;
    // Several can be due at the same moment, and it goes on once each of them has chosen.
    const turns = (await panel(god).locator(".tb-list button").allInnerTexts()).map(text => text.split("\n")[0]).filter(text => text.startsWith("▶")).map(text => text.slice(2).replace(" · hidden", ""));
    // Whoever isn't aimed at could step in, and here nobody does. The question may be gone by the time it is answered.
    if (await nobody.count()) await nobody.click({ timeout: 3000 }).catch(() => {});
    else if (await asked.count()) {
      // A player who is being waited for answers on their own screen, which may follow a moment later.
      await god.waitForTimeout(3000); if (await shown.count()) return;
      await asked.first().click(); await panel(god).getByRole("button", { name: /^No defense/ }).first().click(); await panel(god).getByRole("button", { name: /^Confirm No defense/ }).click(); }
    // Whoever is aimed at may not see it coming. That is for the G.O.D. to say as well.
    else if (await aware.count()) {
      const form = panel(god).locator("form").filter({ has: god.getByRole("button", { name: "Record eligibility", exact: true }) }).first(), soon = { timeout: 3000 };
      await form.getByLabel("Can they respond?").selectOption("no", soon).then(() => form.locator("[name=reason]").fill("They are too far away.", soon)).then(() => aware.first().click(soon)).catch(() => {});
    }
    else if (await advance.isEnabled()) await advance.click();
    else for (const turn of turns) {
      const player = players.find(({ name }) => name === turn);
      if (player) await holds(player.page); else { await member(god, turn).click(); await holds(god); }
    }
    await god.waitForTimeout(500);
  }
  assert.fail("It never happens.");
}
/** Resolves what has just landed, and confirms whatever the G.O.D. is asked about it. */
async function resolves(god, before = () => {}) {
  const go = button(panel(god), "Resolve actions");
  await before(); await go.click(); await go.waitFor({ state: "detached" }); await decides(god);
}
async function decides(god) {
  const fight = panel(god), decide = button(fight, "Confirm decision");
  for (let i = 0; i < 6; i++) {
    await god.waitForTimeout(1200);
    if (!await decide.count()) return;
    const form = fight.locator("form").filter({ has: god.getByRole("button", { name: "Confirm decision", exact: true }) }).first(), choice = form.locator("[name=decision]");
    await choice.selectOption(await choice.locator("option[value=record]").count() ? "record" : "approve");
    await form.locator("[name=reason]").fill("It happens as it says."); await button(form, "Confirm decision").click();
  }
  assert.fail("There is always something left to decide.");
}
/** Makes up a Spell in the calculator and readies it. */
async function makes(page, name, parts, sizes = []) {
  const { tool, choice, ready } = await calculator(page);
  await choice("Spell").selectOption("new"); await tool.getByLabel("Name", { exact: true }).fill(name); await choice("Sphere").selectOption({ label: "Fire" });
  for (const [list, value] of parts) await (["Range"].includes(list) ? choice(list) : tool.getByLabel(list)).selectOption(value);
  for (const more of sizes) await button(tool, "More: " + more).click();
  await button(tool, "Ready this Spell").click(); await ready.getByText("Ready: " + name).waitFor();
  await page.locator(".ct-tool").filter({ hasText: "Spell calculator" }).getByRole("button", { name: /^Close / }).dispatchEvent("click");
}
/** Chooses by what an option says, not by its value. */
const picks = async (list, says) => list.selectOption(await list.locator("option").filter({ hasText: says }).first().getAttribute("value"));
/** Two squares next to someone that nobody they name stands on. */
const beside = ([x, y], ...taken) => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [x + dx, y + dy]).filter(([cx, cy]) => cx >= 0 && cy >= 0 && !taken.some(other => String([cx, cy]) === String(other)));
const spot = page => page.locator(".tt-map footer").innerText().then(text => text.split(" · ").find(part => /^\d+, \d+$/.test(part)).split(", ").map(Number));
async function ends(god) {
  const onward = button(panel(god), "Advance continued actions");
  await panel(god).getByText(/^Round \d+/).first().waitFor(); await god.waitForTimeout(1000);
  if (await button(panel(god), "Resolve actions").count()) await resolves(god);
  if (await panel(god).locator("summary", { hasText: "End encounter" }).count()) await closing(god, "End encounter", "End combat");
  await panel(god).locator("summary", { hasText: "Reconcile and return to exploration" }).waitFor(); const rest = button(panel(god), "Resolve actions"), back = panel(god).locator("button", { hasText: "Resume exploration" });
  for (let i = 0; i < 20 && !await back.isEnabled(); i++) { if (await rest.count()) await resolves(god); else if (await onward.count()) await onward.click(); await god.waitForTimeout(800); }
  await closing(god, "Reconcile and return to exploration", "Resume exploration"); await button(god, "Start a fight").first().waitFor({ timeout: 60000 });
}
step("a called shot, a Dodge with a step and a second roll, and an NPC gives up", async () => {
  const god = await person("god"), wren = await person("wren"), tam = await person("tam"), who = await names(), [mage, other] = [state.characters.wren, state.characters.tam];
  // A run that is taken up again first ends the fight the last one left.
  await onMap(god, runs()); await button(god, /^(Combat · Round|Start a fight)/).first().waitFor();
  if (await button(god, /^Combat · Round/).count()) await ends(god);
  // A Grand Master of Fire and Life with all their Mana, two Quintessence each, someone who can fly, a guard, and a snake with an ability it can use once.
  await pool.query("update campaign_character_active_mana set mana_spent=0 where character_id=$1", [mage]);
  await pool.query("update campaign_character_active_health set burned_hp=0 where character_id=$1", [mage]);
  await pool.query("update campaign_character_profile set quintessence=2, total_quintessence=greatest(total_quintessence, 2) where character_id=any($1)", [[mage, other]]);
  const { race: folk } = await one("select race_id race from campaign_character_profile where character_id=$1", [other]);
  await pool.query("delete from race_movement_modes where race_id=$1 and movement_mode='Fly'", [folk]);
  await pool.query("insert into race_movement_modes (race_id, movement_mode, base_value, sort_order) values ($1, 'Fly', 9, 9)", [folk]);
  // Two Races walk 2 ft for a point of Initiative, which is less than a square. The others walk 3.
  await pool.query("update race_movement_modes set base_value=greatest(base_value, 3) where race_id=$1 and movement_mode='Land'", [folk]);
  await pool.query("update campaign_character_skill_allocation a set points=80 from skill s where s.id=a.skill_id and a.character_id=$1 and s.name in ('Channeling','Fire','Spellcraft')", [mage]);
  const snake = await one("select id from creatures where canonical_name='Rattlesnake'");
  await pool.query("delete from creature_abilities where canonical_id='ABL-JOURNEY-COIL'");
  await pool.query(`insert into creature_abilities (creature_id, canonical_id, ability_name, ability_type, activation, mechanical_effect, authoring_json) values ($1,'ABL-JOURNEY-COIL','Tight Coil','Natural','Activated','It coils up and is harder to reach.',$2)`, [snake.id, JSON.stringify({ schemaVersion: 1, activationType: "activated", initiativeCost: 2, resolutionMode: "automatic", fixedRollTarget: null, targeting: "Self", costs: [], useConditions: [], magical: false, magic: null, useLimits: [{ maximumUses: 1, refreshScope: "encounter", refreshKey: null, notes: "", sortOrder: 0 }] })]);
  await pool.query("insert into campaign_player (campaign_id, user_id, is_npc_controller) select id, created_by_user_id, true from campaign where id=$1 on conflict do nothing", [state.campaign]);
  await pool.query("update campaign_character set archived_at=now() where name='Harbor Guard' and campaign_id=$1", [state.campaign]);
  const { id: guard } = await one("insert into campaign_character (campaign_id, player_user_id, name, is_npc, npc_build_mode) select $1, created_by_user_id, 'Harbor Guard', true, 'simple' from campaign where id=$1 returning id", [state.campaign]);
  await pool.query("insert into campaign_character_profile (character_id, race_id) select $1, race_id from campaign_character_profile where character_id=$2", [guard, other]);
  for (const key of ["STR", "DEX", "CON", "INT", "WIS", "CHR"]) await pool.query("insert into campaign_character_attribute (character_id, attribute_key, value) values ($1,$2,25)", [guard, key]);
  // They know one Spell that raises the dead.
  const known = async (name, parent) => (await one("insert into campaign_character_skill_allocation (character_id, skill_id, points, parent_allocation_id) select $1, id, 25, $3 from skill where name=$2 and created_by_user_id is null on conflict do nothing returning id", [mage, name, parent]))?.id
    ?? (await one("select a.id from campaign_character_skill_allocation a join skill s on s.id=a.skill_id where a.character_id=$1 and s.name=$2 and a.parent_allocation_id=$3", [mage, name, parent])).id;
  await known("Vital Wellspring", await known("Life", (await one("select a.id from campaign_character_skill_allocation a join skill s on s.id=a.skill_id where a.character_id=$1 and s.name='Spellcraft'", [mage])).id));

  await onMap(wren, plays("wren")); await onMap(tam, plays("tam")); await onMap(god, runs());
  const at = await spot(tam), taken = await spot(wren), [near, apart] = beside(at, taken);
  await button(god, "Start a fight").first().click();
  const fight = panel(god);
  for (const name of Object.values(who)) await fight.getByRole("checkbox", { name, exact: true }).check();
  await fight.getByRole("checkbox", { name: "Harbor Guard", exact: true }).check();
  await fight.getByLabel("Find a participant").fill("rattlesnake"); await fight.getByRole("checkbox", { name: "Rattlesnake", exact: true }).check();
  for (const [name, [x, y]] of [["Harbor Guard", apart], ["Rattlesnake", near]]) { const row = fight.locator(".tb-person").filter({ has: god.getByRole("checkbox", { name, exact: true }) }); await row.getByLabel("X", { exact: true }).fill(String(x)); await row.getByLabel("Y", { exact: true }).fill(String(y)); }
  await shot(god, "play-rules-start");
  await button(fight, "Start combat").click(); await fight.getByText(/^Round 1 · Initiative/).first().waitFor({ timeout: 60000 });
  await onMap(wren, plays("wren")); await onMap(tam, plays("tam"));
  await manage(god, "Rattlesnake", "balance", { value: "60" });

  // Its ability works once, and the G.O.D. can give that use back.
  const review = async page => { await button(panel(page), "Review action").click(); await button(panel(page), "Commit action").waitFor(); }, commit = async page => { await button(panel(page), "Commit action").click(); await button(panel(page), "Commit action").waitFor({ state: "detached" }); };
  const players = [{ name: who.wren, page: wren }, { name: who.tam, page: tam }], landed = button(fight, "Resolve actions");
  await chooses(god, "Rattlesnake", "Tight Coil"); await fight.getByRole("combobox", { name: "Target" }).selectOption({ label: "Rattlesnake 1" }); await review(god); await commit(god); await passes(god, landed, players); await resolves(god);
  await manage(god, "Rattlesnake", "giveBack", {}, "play-rules-give-back");

  // The bite is aimed at the head. Tam dodges one step aside, and pays Quintessence to roll it again.
  // Tam still has Initiative left when it lands, or they couldn't defend themselves.
  await manage(god, who.tam, "balance", { value: "59" }); await manage(god, "Rattlesnake", "balance", { value: "60" });
  // A random Character can start with a raft that nobody could walk with. The G.O.D. says they left it behind.
  await manage(god, who.tam, "load", { movement: "100" });
  await chooses(god, "Rattlesnake", "Venomous Bite"); await fight.getByRole("combobox", { name: "Target" }).selectOption({ label: who.tam });
  if (await fight.locator("[name=position]").count()) await fight.locator("[name=position]").fill("Right beside them");
  await review(god); const aim = fight.getByLabel("Where to aim"); await aim.selectOption(await aim.locator("option").filter({ hasText: /^Head · −10% to hit$/ }).getAttribute("value"));
  await fight.getByText(/^Called shot/).waitFor(); await aim.scrollIntoViewIfNeeded(); await shot(god, "play-rules-aim"); await commit(god);
  const asked = button(panel(tam), "Review responses"); await passes(god, asked, players); await asked.click();
  await panel(tam).getByRole("button", { name: /^Dodge · / }).click(); await button(panel(tam), "Move while dodging").click();
  const moves = panel(tam).getByText(/^Moves \d/);
  for (const arrow of ["←", "→", "↑", "↓"]) { await button(panel(tam), arrow).click(); await tam.waitForTimeout(1500); if (await moves.count()) break; await button(panel(tam), "Undo step").click(); }
  await moves.scrollIntoViewIfNeeded(); await shot(tam, "play-rules-dodge"); await button(panel(tam), "Confirm Dodge").click();
  const again = panel(tam).getByRole("button", { name: "Roll again for 1 Quintessence", exact: true }).first();
  await again.waitFor(); await again.scrollIntoViewIfNeeded(); await shot(tam, "play-rules-second-roll"); await again.click();
  await panel(tam).getByText("Choose which roll counts.").waitFor(); await shot(tam, "play-rules-which-roll"); await panel(tam).getByRole("button", { name: /^Keep / }).first().click();
  await panel(tam).getByText("Choose which roll counts.").waitFor({ state: "detached" });
  assert.equal((await one("select quintessence::int q from campaign_character_profile where character_id=$1", [other])).q, 1);
  await passes(god, landed, players); await resolves(god, () => shot(god, "play-rules-bite-lands"));
  assert.notDeepEqual(await spot(tam), at, "the step was taken");

  // The guard gives up, and Tam takes to the air.
  await manage(god, "Harbor Guard", "yield", {}, "play-rules-gives-up"); await fight.getByRole("heading", { name: "Harbor Guard · Gave up" }).waitFor();
  await manage(god, who.tam, "balance", { value: "50" }); const fly = button(panel(tam), "Change movement"); await passes(god, fly, [players[0]]); await fly.click();
  await panel(tam).getByLabel("How they move from then on").selectOption("Fly"); await shot(tam, "play-rules-fly"); await button(panel(tam), "Confirm Change movement").click();
  await passes(god, panel(tam).getByText(/^Fly · .* from the next Round on$/), players); await shot(tam, "play-rules-flies");
});
step("a Spell waits for its moment, its caster moves and withdraws it, and the surroundings change another", async () => {
  const god = await person("god"), wren = await person("wren"), tam = await person("tam"), who = await names(), id = state.characters.wren;
  await onMap(god, runs()); await onMap(wren, plays("wren")); await onMap(tam, plays("tam"));
  const fight = panel(god), mine = panel(wren), players = [{ name: who.wren, page: wren }, { name: who.tam, page: tam }];
  const resolve = button(fight, "Resolve actions");
  const spent = async () => (await one("select mana_spent::float n from campaign_character_active_mana where character_id=$1 and system='Spellcraft'", [id])).n;
  /** Wren casts a made-up Spell at the snake, to go off in another Round. */
  const casts = async (name, picture) => {
    await makes(wren, name, [["Range", "short"], ["Add a part", "effect damage"], ...["release-delayed", "component-requirement", "environmental-dependency", "backlash-risk"].map(modifier => ["Add a modifier", modifier])], Array(6).fill("Damage points"));
    await shuts(wren); await manage(god, who.wren, "balance", { value: "80" }); await passes(god, button(mine, "Weapons, items & powers"), [players[1]]);
    await chooses(wren, who.wren, name); await mine.getByRole("radio", { name: plain("Rattlesnake") }).check();
    await mine.getByLabel("When does it go off?").selectOption("round"); if (picture) { await mine.getByLabel("When does it go off?").scrollIntoViewIfNeeded(); await shot(wren, picture); }
    await button(mine, "Review action").click(); await mine.getByText(/^Goes off · as Round \d+ begins$/).waitFor();
    if (picture) { await mine.getByText(/^Goes off ·/).scrollIntoViewIfNeeded(); await shot(wren, picture + "-review"); }
    await button(mine, "Commit action").click();
    const held = mine.locator("details").filter({ has: wren.locator("summary", { hasText: new RegExp(name + ".* waits · goes off ") }) }).last();
    await passes(god, resolve, players); await resolves(god); await held.waitFor(); return opened(held);
  };
  const first = await casts("Slow Ember", "play-rules-delay"), paid = await spent();
  assert.ok(paid > 0); await shot(wren, "play-rules-held");
  await opened(folded(first, "Change the moment")); await first.getByLabel("When does it go off?").selectOption("now"); await first.getByLabel("At which Initiative?").fill("1"); await shot(wren, "play-rules-moment");
  await button(first, "Change the moment").click(); const later = mine.getByText(/Slow Ember.* waits · goes off this Round, at Initiative 1$/); await later.waitFor();
  await opened(first); await opened(folded(first, "Withdraw the Spell")); await button(first, "Withdraw the Spell").click(); await later.waitFor({ state: "detached" });
  assert.equal(await spent(), paid, "no Mana comes back");

  const second = await casts("Late Ember"); await button(second, "Let it go off now").click();
  const place = fight.getByLabel("What do they do to it?"); await passes(god, resolve, players);
  await resolves(god, async () => {
    // A failed roll leaves nothing for the surroundings to change.
    if (!await place.count()) return console.log("   Late Ember failed.");
    await place.selectOption("some"); await fight.getByLabel("How strong is it here, in percent?").fill("50"); await fight.getByLabel("What in the surroundings does that?").fill("Sea spray"); await place.scrollIntoViewIfNeeded(); await shot(god, "play-rules-surroundings");
  });
});
step("a Spell brings someone back to life, and another strikes back at its caster", async () => {
  const god = await person("god"), wren = await person("wren"), tam = await person("tam"), who = await names();
  await onMap(god, runs()); await onMap(wren, plays("wren")); await onMap(tam, plays("tam"));
  const fight = panel(god), mine = panel(wren), players = [{ name: who.wren, page: wren }, { name: who.tam, page: tam }], resolve = button(fight, "Resolve actions"), turn = async () => { await shuts(wren); await manage(god, who.wren, "balance", { value: "80" }); await passes(god, button(mine, "Weapons, items & powers"), [players[1]]); };
  const commit = async () => { await button(mine, "Review action").click(); await button(mine, "Commit action").click(); await passes(god, resolve, players); };
  await manage(god, "Harbor Guard", "condition", { condition: "dead" }); await fight.getByText(/^Harbor Guard · /).first().waitFor(); await shot(god, "play-rules-fall");
  await turn(); await chooses(wren, who.wren, "Vital Wellspring");
  // Its area goes on the map, here with the keyboard.
  await button(mine, "Choose on the map").click(); await wren.getByLabel("Exploration map").press("ArrowUp"); await button(mine, "Choose another place").waitFor(); await shot(wren, "play-rules-area"); await commit();
  const back = fight.locator("form").filter({ has: god.getByRole("button", { name: "Confirm who comes back", exact: true }) });
  await fight.getByLabel("How far does it reach from its middle, in feet?").fill("5");
  await resolve.click(); await fight.getByText(/^Back to life/).click(); await back.getByRole("radio", { name: plain("Harbor Guard") }).check(); await back.locator("[name=reason]").fill("The Spell worked."); await back.scrollIntoViewIfNeeded(); await shot(god, "play-rules-revive");
  await button(back, "Confirm who comes back").click(); await back.waitFor({ state: "detached" }); await member(god, "Harbor Guard").filter({ hasText: /\d$/ }).waitFor(); await decides(god);

  // Smoke makes sure the next one fails. It did no damage, so the G.O.D. says what it does to its caster.
  await manage(god, who.wren, "affect", { name: "Smoke in the eyes", way: "less", amount: "300", times: "5" });
  await makes(wren, "Hollow Bell", [["Range", "self"], ["Add a part", "effect buff"], ["Add a modifier", "backlash-risk"]]);
  await turn(); await chooses(wren, who.wren, "Hollow Bell"); await commit(); await resolve.click();
  const strikes = fight.locator("form").filter({ has: god.getByRole("button", { name: "Confirm the Backlash", exact: true }) });
  await fight.locator("summary").filter({ hasText: /^Backlash/ }).first().click(); await strikes.getByLabel("Their Mana is gone").check(); await strikes.getByLabel("They pass out").check(); await strikes.locator("[name=reason]").fill("The bell rings in their head."); await strikes.scrollIntoViewIfNeeded(); await shot(god, "play-rules-backlash");
  await button(strikes, "Confirm the Backlash").click(); await strikes.waitFor({ state: "detached" });
  await mine.getByText(/^You · /).first().waitFor(); await shot(wren, "play-rules-passed-out");
});
const elsewhere = steps.length + 1;
step("the G.O.D. sets the fight aside, plays another Scene and comes back to it", async () => {
  const god = await person("god"), wren = await person("wren"), fight = panel(god), road = state.scene;
  await onMap(god, runs()); await onMap(wren, plays("wren"));
  await opened(folded(fight, "Set this fight aside")); await button(fight, "Set it aside").click(); await button(fight, "Come back to this fight").waitFor(); await shot(god, "play-rules-aside");
  await panel(wren).getByText("This fight is set aside.", { exact: false }).waitFor(); assert.equal(await button(panel(wren), "Come back to this fight").count(), 0);
  await visit(god, runs("scenes")); await button(god, "New Scene").click(); await god.getByPlaceholder("The Bridge").fill("The old chapel"); await button(god, "Create Planned Scene").click();
  await button(god, "Start Scene").click(); const sure = god.getByRole("dialog"); await button(sure, "Start Scene").click(); await sure.waitFor({ state: "hidden" });
  const { id: chapel } = await one("select id from campaign_session_scene where session_id=$1 and title='The old chapel' and status='active'", [state.session]);
  state.scene = chapel; await onMap(god, runs()); await button(god, "Start a fight").first().click(); await fight.getByText(/^Set aside in/).waitFor(); await shot(god, "play-rules-elsewhere");
  state.scene = road; await fight.getByRole("link").first().click(); await god.waitForURL(url => url.searchParams.get("scene") === String(road)); await onMap(god, runs());
  await button(fight, "Come back to this fight").click(); await button(fight, "Pause fight").waitFor();
  await panel(wren).getByText("This fight is set aside.", { exact: false }).waitFor({ state: "detached" });
  await ends(god);
  await visit(god, runs("scenes").replace("scene=" + road, "scene=" + chapel)); await button(god, "Complete Scene").first().click(); const end = god.getByRole("dialog"); await button(end, "Complete Scene").click(); await end.waitFor({ state: "hidden" }); over.push(chapel);
});
step("more arrive at once, someone falls, a player throws real dice and drops something, and bare hands meet a bite", async () => {
  const god = await person("god"), wren = await person("wren"), tam = await person("tam"), who = await names(), id = state.characters.tam, fight = panel(god), mine = panel(tam);
  const torch = (await one("select id from items where name='Torch' and created_by_user_id is null")).id;
  await pool.query("insert into campaign_character_item (character_id, item_id, quantity, unit_cost_credits) values ($1,$2,3,1) on conflict (character_id, item_id) do update set quantity=campaign_character_item.quantity+3", [id, torch]);
  await onMap(wren, plays("wren")); await onMap(tam, plays("tam")); await onMap(god, runs());
  const [near] = beside(await spot(tam), await spot(wren)), players = [{ name: who.wren, page: wren }, { name: who.tam, page: tam }], landed = button(fight, "Resolve actions");
  await button(god, "Start a fight").first().click();
  for (const name of Object.values(who)) await fight.getByRole("checkbox", { name, exact: true }).check();
  await fight.getByLabel("Find a participant").fill("rattlesnake"); await fight.getByRole("checkbox", { name: "Rattlesnake", exact: true }).check();
  const row = fight.locator(".tb-person").filter({ has: god.getByRole("checkbox", { name: "Rattlesnake", exact: true }) }); await row.getByLabel("X", { exact: true }).fill(String(near[0])); await row.getByLabel("Y", { exact: true }).fill(String(near[1]));
  await button(fight, "Start combat").click(); await fight.getByText(/^Round 1 · Initiative/).first().waitFor({ timeout: 60000 }); await onMap(tam, plays("tam"));

  // Two wolves come running. Only the first needs a square.
  const more = await opened(folded(fight, "Bring in more")); await more.getByLabel("Find a participant").fill("wolf"); await more.getByRole("checkbox", { name: "Wolf", exact: true }).check();
  await more.getByLabel("Quantity of Wolf").fill("2"); await more.getByLabel("#1 X").fill("2"); await more.getByLabel("#1 Y").fill("2"); await more.locator("[name=reason]").last().fill("They heard the noise.");
  await button(more, "Bring them in").scrollIntoViewIfNeeded(); await shot(god, "play-gaps-more"); await button(more, "Bring them in").click(); await member(god, "Wolf 2").waitFor();

  const wounds = async () => (await one("select coalesce(sum(total_damage),0)::float n from campaign_character_active_health where character_id=$1", [id])).n;
  await manage(god, who.tam, "injure", { name: "Falls off the quay", amount: "1", protected: false }, "play-gaps-fall", "Hurt them"); assert.ok(await wounds() > 0);
  await manage(god, who.tam, "mend", {}, "play-gaps-heal", "Heal them"); assert.equal(await wounds(), 0);

  // Tam asks to let a torch fall. It costs nothing, so it happens at once and it is still their turn.
  await manage(god, who.tam, "balance", { value: "60" }); await member(tam, who.tam).filter({ hasText: /60$/ }).waitFor(); const other = button(mine, "Other actions"); await passes(god, other, [players[0]]); await other.click();
  await picks(mine.getByRole("combobox", { name: "Other action" }), /^Drop something$/);
  await picks(mine.getByRole("combobox", { name: "What", exact: true }), /^Torch/);
  await shot(tam, "play-gaps-ask"); await button(mine, "Ask your G.O.D.").click();
  await fight.getByText(new RegExp(plain(who.tam).source + " asks · Drop Torch")).waitFor(); await fight.getByLabel("Initiative cost").fill("0"); await shot(god, "play-gaps-asked"); await button(fight, "Allow").click();
  const drop = mine.getByRole("button", { name: /^Drop Torch/ }); await passes(god, drop, [players[0]]); await drop.click(); await mine.getByRole("button", { name: /^Confirm Drop Torch/ }).click(); await drop.waitFor({ state: "detached" });

  // It is still their turn. A punch with real dice, and the G.O.D. corrects the number while it doesn't count yet.
  await passes(god, button(mine, "Weapons, items & powers"), [players[0]]);
  await chooses(tam, who.tam, "Punch"); await mine.getByRole("combobox", { name: "Target" }).selectOption({ label: "Rattlesnake 1" }); await button(mine, "Review action").click();
  await mine.getByLabel("I throw my own dice").check(); await mine.getByLabel("What did you roll?").fill("41"); await mine.getByLabel("What did you roll?").scrollIntoViewIfNeeded(); await shot(tam, "play-gaps-own-dice");
  await button(mine, "Commit action").click(); await button(mine, "Commit action").waitFor({ state: "detached" });
  const sure = button(fight, "Confirm the 41"), wrong = fight.locator("summary", { hasText: "Correct a roll that" }); await passes(god, sure.or(wrong), players);
  if (await sure.count()) { await shot(god, "play-gaps-confirm"); await sure.click(); await wrong.waitFor(); }
  const rolls = await opened(folded(fight, "Correct a roll that")), punch = await opened(rolls.locator("details").filter({ hasText: "rolled 41" }).first());
  await punch.locator("[name=total]").fill("91"); await punch.locator("[name=reason]").fill("It was a nine and a one."); await shot(god, "play-gaps-correct"); await button(punch, "Correct this roll").click(); await fight.getByText(/rolled 91/).first().waitFor({ state: "attached" });
  await passes(god, landed, players); await resolves(god);

  // That hurt the snake, or knocked it out if Tam is strong. With its Health back it bites, and Tam has nothing but their hands.
  await member(god, "Rattlesnake").click(); await fight.getByText(/^Rattlesnake 1 · /).first().waitFor(); const out = await fight.getByText(/^Rattlesnake 1 · incapacitated/).count(), up = button(fight, "Wake them up now");
  await manage(god, "Rattlesnake", "mend", {}, "play-gaps-creature", "Heal them");
  if (out) { await member(god, "Rattlesnake").click(); await up.click(); await up.waitFor({ state: "detached" }); }
  await manage(god, who.tam, "balance", { value: "59" }); await manage(god, "Rattlesnake", "balance", { value: "60" });
  // Whoever holds may step in at any moment, and doesn't get a turn of their own for it.
  await member(god, "Rattlesnake").click(); await passes(god, member(god, "▶ Rattlesnake").or(fight.getByText(/^Rattlesnake 1 · holding/)), players);
  await chooses(god, "Rattlesnake", "Venomous Bite"); await fight.getByRole("combobox", { name: "Target" }).selectOption({ label: who.tam });
  await opened(folded(fight, "Hit several people with it")); await fight.getByText("One roll counts for all of them", { exact: false }).first().scrollIntoViewIfNeeded(); await shot(god, "play-gaps-several");
  if (await fight.locator("[name=position]").count()) await fight.locator("[name=position]").fill("Right beside them");
  await button(fight, "Review action").click(); await button(fight, "Commit action").click(); const asked = button(mine, "Review responses"); await passes(god, asked, players); await asked.click();
  const block = mine.getByRole("button", { name: /^Block · bare hand/ }); await block.waitFor(); await block.scrollIntoViewIfNeeded(); await shot(tam, "play-gaps-bare-hand"); await block.click();
  // The site remembers that Tam throws real dice.
  await mine.getByLabel("What did you roll?").fill("88"); await mine.getByRole("button", { name: /^Confirm Block · bare hand/ }).click();
  await passes(god, landed, players); await resolves(god); await ends(god);
  assert.equal((await one("select coalesce(sum(quantity),0)::int n from inventory_stack_custody where character_id=$1 and item_id=$2 and status='dropped'", [id, torch])).n, 1, "the torch lies on the ground");
});
step("the G.O.D. lets everyone rest and hands out the loot, and a player gives some of it to a friend", async () => {
  const god = await person("god"), wren = await person("wren"), who = await names(), [mage, other] = [state.characters.wren, state.characters.tam];
  const missing = async () => (await one("select (select coalesce(sum(greatest(mana_spent,0)),0)::float from campaign_character_active_mana where character_id=any($1)) + (select coalesce(sum(total_damage),0)::float from campaign_character_active_health where character_id=any($1)) n", [[mage, other]])).n;
  const purse = async id => (await one("select credits_remaining::float n from campaign_character_profile where character_id=$1", [id])).n;
  assert.ok(await missing() > 0, "the fights took something");
  await pool.query("update items set is_system_canon=true where name='Torch' and created_by_user_id is null");
  await visit(god, runs("respite"));
  const tool = god.locator(".ct-tool").filter({ hasText: "Rest & rewards" }), rest = folded(tool, /^Rest$/), loot = folded(tool, /^Hand out/); await button(rest, "Let them rest").waitFor({ timeout: 60000 });
  await rest.locator("[name=health-all]").check(); await rest.locator("[name=mana-all]").check(); await rest.getByLabel("How they rested").fill("A night at the Lantern"); await shot(god, "play-gaps-rest");
  await button(rest, "Let them rest").click(); await tool.getByText(/ back\./).first().waitFor(); assert.equal(await missing(), 0);

  const before = [await purse(mage), await purse(other)], coin = loot.locator("[name^=coin-]").last(); await coin.fill("7");
  await loot.getByLabel("Who gets Torch").selectOption({ label: who.wren });
  await button(loot, "Add an Item").click(); await loot.getByRole("combobox", { name: "Item", exact: true }).selectOption({ index: 1 }); await loot.getByLabel("How many").last().fill("2"); await loot.getByLabel("Who gets it").selectOption({ label: who.tam });
  await loot.locator("[name=reason]").fill("The smugglers' crate"); await button(loot, "Hand it out").scrollIntoViewIfNeeded(); await shot(god, "play-gaps-loot");
  await button(loot, "Hand it out").click(); const told = tool.getByText(/Torch × 1 · Dropped items/).first(); await told.waitFor(); await told.scrollIntoViewIfNeeded(); await loot.getByLabel("Who gets Torch").waitFor({ state: "detached" }); await shot(god, "play-gaps-handed-out");
  const after = [await purse(mage), await purse(other)]; assert.ok(after[0] > before[0] && after[1] > before[1], "both have their share");

  // The two stand side by side, and Wren gives the torch and one coin to Tam.
  await pool.query(`update tabletop_map_state set details=jsonb_set(details, array['locations',$2::text], (details->'locations'->$2::text) || jsonb_build_object('x', (details->'locations'->$3::text->>'x')::int + 1, 'y', (details->'locations'->$3::text->>'y')::int,
    'map', details->'locations'->$3::text->'map')) where session_id=$1 and subject=$4`, [state.session, String(mage), String(other), "scene:" + state.scene]);
  await onMap(wren, plays("wren")); await button(wren, /^Nearby · /).click(); const box = wren.getByRole("complementary", { name: "Scene interactions" }), gift = await opened(folded(box, "Give something to someone beside you"));
  await gift.getByLabel("Who gets it").selectOption({ label: who.tam }); await gift.getByLabel("What you give").selectOption("money"); await gift.locator("[name^=coin-]").last().fill("1"); await shot(wren, "play-gaps-give");
  await button(gift, "Give it").click(); await gift.getByText(new RegExp("^" + plain(who.tam).source + " has it now:")).waitFor(); assert.ok(await purse(mage) < after[0] && await purse(other) > after[1]);
  await picks(gift.getByRole("combobox", { name: "What you give" }), /^Torch/); await button(gift, "Give it").click();
  await gift.getByText(/has it now: Torch × 1\./).waitFor(); await visit(god, runs("chronicle")); await god.getByLabel("Search history").fill("torch"); await god.getByText(/Received · Torch × 1 · from /).filter({ visible: true }).first().waitFor();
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
const finalized = steps.length;
step("a player learns Spheres with Experience until their Intelligence allows no more, and raises it", async () => {
  const wren = await person("wren"), god = await person("god"), id = state.characters.wren, url = `/realms/characters/${id}/advance`;
  const learn = async page => { await visit(page, url); await page.getByRole("button", { name: /^Spend Experience/ }).click(); await page.getByRole("tab", { name: /^Intelligence/ }).click(); };
  const count = async page => (await page.getByText(/^By Intelligence: /).innerText()).match(/Spheres (\d+) of (\d+)/).slice(1).map(Number);
  await learn(wren); const [known] = await count(wren);
  // The G.O.D. gives them an Intelligence with room for one more, and a point more than that makes room for another.
  const { score } = await one("select max(score)::int score from attribute_score_reference where attribute_key='INT' and max_spheres=$1", [known + 1]);
  await visit(god, "/heavens/characters/" + id);
  await god.getByRole("tab", { name: "Attributes" }).click(); await god.getByLabel("Intelligence Score").fill(String(score));
  await god.getByRole("tab", { name: /G\.O\.D/ }).first().click();
  await god.getByLabel("Available Experience").fill("40"); await god.getByLabel("Available Quintessence").fill("10");
  await button(god, "Save Character").first().click(); await god.getByText("G.O.D. changes were saved to the Character record.").waitFor();
  const saved = () => one(`select (select value::int from campaign_character_attribute where character_id=$1 and attribute_key='INT') intelligence, experience::int, quintessence::int from campaign_character_profile where character_id=$1`, [id]);
  assert.deepEqual(await saved(), { intelligence: score, experience: 40, quintessence: 10 });
  const { rows: free } = await pool.query(`select s.name from skill s join skill_relationship r on r.skill_id=s.id and r.relationship_type='parent' join skill p on p.id=r.related_skill_id and p.name='Spellcraft'
    where s.tier=2 and s.archived_at is null and s.created_by_user_id is null and not exists (select 1 from campaign_character_skill_allocation a where a.character_id=$1 and a.skill_id=s.id) order by s.name limit 2`, [id]);
  const [first, second] = free.map(({ name }) => name), row = (page, name) => page.getByRole("article").filter({ hasText: "Spellcraft → " + name }).first(), number = (page, name) => row(page, name).getByRole("spinbutton");
  const confirm = async page => { await button(page, "Review Advancement").click(); await page.getByRole("button", { name: /^Confirm & Spend/ }).click(); };
  // Two windows each plan a different one. Only one has room, whichever is confirmed first.
  const other = await wren.context().newPage();
  await learn(wren); await learn(other);
  assert.deepEqual(await count(wren), [known, known + 1]);
  await number(other, second).fill("1"); await number(wren, first).fill("1");
  const full = `Intelligence ${score} allows ${known + 1} ${known ? "Spheres" : "Sphere"}. Raise Intelligence to learn another.`;
  await row(wren, second).getByText(full).waitFor(); assert.ok(await number(wren, second).isDisabled());
  await row(wren, second).evaluate(element => element.scrollIntoView({ block: "center" })); await shot(wren, "play-spheres-full");
  await confirm(wren); await wren.getByText("1 Skill advancement was saved.", { exact: false }).waitFor();
  await confirm(other); await other.getByText(full).first().waitFor(); await other.close();
  assert.equal((await saved()).experience, 30, "the refused one costs nothing");
  // Intelligence makes room.
  await button(wren, "← Advancement Paths").click(); await wren.getByRole("button", { name: /^Spend Quintessence/ }).click();
  await wren.locator(".quintessence-purchase select").first().selectOption({ label: "Intelligence" });
  await wren.getByRole("button", { name: /^Review · (5|10) Q$/ }).first().click(); await wren.getByRole("dialog").getByRole("button", { name: /^Confirm/ }).click();
  await wren.getByText("Intelligence increased by 1.", { exact: false }).waitFor();
  await learn(wren); assert.deepEqual(await count(wren), [known + 1, known + 2]);
  await number(wren, second).fill("1"); await confirm(wren); await wren.getByText("1 Skill advancement was saved.", { exact: false }).waitFor();
  assert.deepEqual(await count(wren), [known + 2, known + 2]); assert.equal((await saved()).experience, 20);
  await wren.evaluate(() => scrollTo(0, 0)); await shot(wren, "play-spheres-learned");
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
  // A planned or finished Scene has no live map, and neither does a finalized Session. A table that is open on one is told so.
  assert.deepEqual(missing.filter(({ step, path, scene }) => path !== "/api/tabletop/atlas" || !(step === elsewhere || step >= finalized || over.includes(scene))), []);
  assert.deepEqual(seen.filter(text => !expected.includes(text) && !/status of 404/.test(text)), []);
  console.log("Play journey passed.");
} catch (error) {
  for (const [key, page] of Object.entries(people)) { console.error(key, page.url()); await shot(page, "play-failed-" + key).catch(() => {}); }
  console.error(problems.flatMap(([who, list]) => list.slice(0, 5).map(text => `${who}: ${text}`)).join("\n"));
  console.error(error);
  process.exitCode = 1;
} finally { await browser.close(); await pool.end(); }

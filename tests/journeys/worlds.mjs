// A World's list of what exists there, its dates on the timeline, and Campaigns that start from it or from no World at all.
import assert from "node:assert/strict";
import { grantRoles, register, testPool } from "./accounts.mjs";
import { launch, origin, shot, visitor } from "./browser.mjs";

const browser = await launch(), pool = await testPool();
const one = async (text, values = []) => (await pool.query(text, values)).rows[0];
const settled = page => page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
const { page: god, problems, context } = await visitor(browser);
god.on("dialog", dialog => dialog.accept());
const say = text => console.log("· " + text);

try {
  const owner = await register(god, "Marlow");
  await grantRoles(pool, owner.username, ["admin", "god", "player"]);
  await god.goto("/admin/system");
  const official = god.getByRole("button", { name: "Mark as official" });
  if (await official.count()) { await official.click(); await god.getByRole("button", { name: /^Yes/ }).click(); await god.getByText(/official records are now visible|Everything was already marked/).waitFor({ timeout: 90000 }); }
  await god.goto("/worlds");
  await god.getByRole("button", { name: "Create world", exact: true }).click();
  const form = god.getByRole("dialog", { name: "Create a world" });
  await form.getByRole("textbox", { name: "World name" }).fill("Tidefall");
  await form.getByRole("button", { name: "Create world", exact: true }).click();
  await god.getByRole("link", { name: "Open Tidefall" }).first().click({ timeout: 60000 });
  await god.waitForURL(url => /^\/worlds\/[0-9a-f-]{36}/.test(url.pathname), { timeout: 60000 });
  const world = new URL(god.url()).pathname.split("/")[2];

  say("the World's own tab says nothing is listed yet, then takes a list");
  await god.goto(`/worlds/${world}?tab=library`);
  const editing = god.getByText("You are editing", { exact: true }).first(), take = god.getByRole("button", { name: /^(Reclaim control|Start editing)$/ }).first();
  await editing.or(take).first().waitFor(); await settled(god);
  if (await take.count()) await take.click();
  await editing.waitFor();
  await god.getByText("Nothing is listed yet").waitFor();
  await shot(god, "world-library-empty");
  await god.getByRole("button", { name: "Choose what exists here" }).click();
  const all = god.getByRole("region", { name: /^All Races/ }), playable = god.getByRole("region", { name: /^Playable Races/ });
  for (const race of ["Educated Human", "Forge Dwarf", "Centaur"]) await all.getByRole("checkbox", { name: "Select " + race, exact: true }).check();
  await playable.getByRole("checkbox", { name: "Select Educated Human", exact: true }).check();
  await shot(god, "world-library-races", { fullPage: true });
  const parts = god.getByRole("navigation", { name: "Parts of the list" });
  await parts.getByRole("button", { name: /^Creatures/ }).click();
  const creatures = god.getByRole("region", { name: "All Creatures" }), names = await creatures.getByRole("listitem").locator("strong").allTextContents();
  for (const name of names.slice(0, 3)) await creatures.getByRole("checkbox", { name: "Include " + name, exact: true }).check();
  await parts.getByRole("button", { name: /^Items/ }).click();
  await god.getByLabel("Item genres").locator("label").filter({ hasText: "Fantasy" }).getByRole("checkbox").check();
  await god.waitForFunction(() => [...document.querySelectorAll("button")].some(button => button.textContent.trim() === "Move All →" && !button.disabled));
  await god.getByRole("button", { name: "Move All →" }).click(); await god.getByText("All matching Items have been added.").waitFor();
  await parts.getByRole("button", { name: /^Systems/ }).click();
  for (const system of ["Tier 1", "Tier 2", "Faith"]) await god.getByRole("checkbox", { name: system, exact: true }).check();
  await parts.getByRole("button", { name: /^Currency/ }).click();
  await god.getByLabel("What people pay with").selectOption("Derived Currency");
  await god.getByLabel("Name", { exact: true }).fill("Shell"); await god.getByLabel("Worth in Credits").fill("0.5"); await god.getByLabel("Description", { exact: true }).fill("Polished and strung.");
  await god.getByRole("button", { name: "Save the list" }).click();
  await god.getByText("Saved what exists in this World.").waitFor({ timeout: 60000 });
  const saved = await one("select count(*) filter (where kind='race')::int races, count(*) filter (where kind='creature')::int creatures, count(*) filter (where kind='item')::int items, count(*) filter (where kind='system')::int systems, count(*) filter (where playable)::int playable from platform.world_content where world_id=$1", [world]);
  assert.deepEqual({ ...saved, items: saved.items > 0 }, { races: 3, creatures: 3, items: true, systems: 3, playable: 1 });

  say("a Creature gets a date, which is a real entry in the World's History");
  await god.getByRole("searchbox", { name: "Find" }).fill(names[0]);
  await god.getByRole("button", { name: `Add a date for ${names[0]}`, exact: true }).click();
  const date = god.getByRole("dialog", { name: "Add a date for " + names[0] });
  await date.getByLabel("World year").fill("500");
  await shot(god, "world-library-date");
  await date.getByRole("button", { name: "Add to the timeline" }).click();
  await god.getByText("It’s in this World’s History too.").waitFor({ timeout: 60000 });
  await god.getByRole("searchbox", { name: "Find" }).fill("");
  await god.getByLabel("Order").selectOption("date");
  assert.match(await god.getByRole("row").nth(1).textContent(), new RegExp(`${names[0]}.*First appeared Year 500`));
  await shot(god, "world-library-list", { fullPage: true });
  await god.getByRole("button", { name: /^First appeared/ }).click();
  const entry = god.getByRole("dialog").filter({ hasText: `${names[0]} first appeared` });
  await entry.getByText("About").waitFor(); await entry.getByText(/Creature · First appeared/).waitFor();
  await shot(god, "world-library-entry");
  await god.reload(); await entry.waitFor();
  await god.setViewportSize({ width: 390, height: 844 }); await god.goto(`/worlds/${world}?tab=library`); await god.getByRole("heading", { name: "What exists in Tidefall" }).waitFor(); await settled(god);
  await god.getByRole("heading", { name: "What exists in Tidefall" }).scrollIntoViewIfNeeded(); await shot(god, "world-library-phone"); await god.setViewportSize({ width: 1440, height: 900 });

  say("Create Campaign starts with the World, from its own link, and fills in what is there in the starting year");
  const fields = { overview: "A bell under the water.", attributePoints: 150, skillPoints: 100, maxStartingSkill: 50, pointsToUnlockNextTier: 25, maxPointsInSkill: 100, startingCreditAmount: 500, assignedFatePoints: 3 };
  const fill = async name => { for (const [key, value] of Object.entries({ name, ...fields })) await god.locator(`[name="${key}"]`).fill(String(value)); };
  await god.goto("/heavens/campaigns/new?world=" + world);
  assert.equal(await god.locator("form.campaign-create h2").first().textContent(), "World");
  await god.getByText(/Filled in from Tidefall: 3 Races \(1 playable\), 3 Creatures/).waitFor({ timeout: 60000 });
  assert.equal(await god.locator("[name=currencySystem]").inputValue(), "Derived Currency"); assert.equal(await god.locator("[name=derivedCurrencyName]").inputValue(), "Shell");
  await god.getByLabel("Starting World year (optional)").fill("300"); await god.keyboard.press("Tab");
  await god.getByText(/2 Creatures.*1 more isn’t there in Year 300/).waitFor({ timeout: 60000 });
  await shot(god, "campaign-world-first");

  say("what isn't in the World is behind Show everything");
  const races = god.getByRole("region", { name: /^Races of Tidefall/ });
  assert.equal(await races.getByRole("checkbox").count(), 3);
  const included = god.getByRole("region", { name: /^(Creatures of Tidefall|All Creatures)$/ });
  assert.equal(await included.getByRole("listitem").count(), 2);
  assert.equal(await god.locator("[name=allowedSystems]").count(), 3);
  await god.getByText("Showing the Creatures of Tidefall.").getByRole("button", { name: "Show everything" }).click();
  assert.ok(await included.getByRole("listitem").count() > 50);
  await included.getByRole("checkbox", { name: "Include " + names[4], exact: true }).check();
  await god.getByText("Showing all Creatures.").getByRole("button", { name: "Show only Tidefall" }).click();
  assert.equal(await included.getByRole("listitem").count(), 3, "a chosen Creature stays visible");
  await shot(god, "campaign-world-scoped", { fullPage: true });

  say("choices already made are never replaced without asking");
  await god.getByLabel("Starting World year (optional)").fill("900"); await god.keyboard.press("Tab");
  await god.getByText("Use Tidefall’s lists instead?", { exact: false }).waitFor({ timeout: 60000 });
  assert.ok(await god.getByRole("button", { name: "Create Campaign", exact: true }).isDisabled());
  await god.getByRole("button", { name: "Keep my choices" }).click();
  await god.getByLabel("Starting World year (optional)").fill("300"); await god.keyboard.press("Tab");
  await god.getByRole("button", { name: "Keep my choices" }).click({ timeout: 60000 });

  say("a mistake keeps the whole form, and then the Campaign gets its own copy of the World");
  await fill("Bells of Tidefall"); await god.locator("[name=derivedCurrencyDescription]").fill("   ");
  await god.getByRole("button", { name: "Create Campaign", exact: true }).click();
  await god.getByText("Currency 1 Description is required.").waitFor({ timeout: 60000 });
  assert.equal(await god.locator("[name=name]").inputValue(), "Bells of Tidefall");
  await god.locator("[name=derivedCurrencyDescription]").fill("Polished and strung.");
  await god.getByRole("button", { name: "Create Campaign", exact: true }).click();
  await god.waitForURL(url => url.pathname === "/heavens" && url.searchParams.has("campaign"), { timeout: 120000 });
  const first = Number(new URL(god.url()).searchParams.get("campaign"));
  const copy = await one("select x.world_id, c.starting_year from world_campaign_context c join world_campaign_continuity x on x.context_id=c.id where c.campaign_id=$1", [first]);
  assert.ok(copy && copy.world_id !== world); assert.equal(Number(copy.starting_year), 300);
  assert.equal((await one("select count(*)::int n from campaign_race where campaign_id=$1", [first])).n, 3); assert.equal((await one("select count(*)::int n from campaign_creature where campaign_id=$1", [first])).n, 3);
  assert.equal((await one("select count(*)::int n from platform.world_content_moment where world_id=$1", [copy.world_id])).n, 1);

  say("and a Campaign without a World works as before, with every library open");
  await god.goto("/heavens/campaigns/new"); await settled(god);
  assert.equal(await god.getByLabel("Where it’s set").inputValue(), "");
  assert.equal(await god.getByRole("button", { name: "Show everything" }).count(), 0);
  await god.getByRole("region", { name: /^All Races/ }).getByRole("checkbox", { name: "Select Centaur", exact: true }).check();
  await fill("Nowhere in Particular");
  await god.getByRole("button", { name: "Create Campaign", exact: true }).click();
  await god.waitForURL(url => url.pathname === "/heavens" && url.searchParams.has("campaign"), { timeout: 120000 });
  const second = Number(new URL(god.url()).searchParams.get("campaign"));
  assert.notEqual(second, first); assert.equal((await one("select count(*)::int n from world_campaign_context where campaign_id=$1", [second])).n, 0);

  say("switching a World on and off again leaves an untouched form as it started");
  await god.goto("/heavens/campaigns/new"); await settled(god);
  await god.getByLabel("Where it’s set").selectOption(world); await god.getByText(/Filled in from Tidefall/).waitFor({ timeout: 60000 });
  await god.getByLabel("Where it’s set").selectOption("");
  assert.equal(await god.locator("[name=campaignRaceIds]").count(), 0); assert.equal(await god.locator("[name=currencySystem]").inputValue(), "Credits"); assert.equal(await god.locator("[name=worldStart]").inputValue(), "");
  await god.setViewportSize({ width: 390, height: 844 }); await god.getByLabel("Where it’s set").selectOption(world); await god.getByText(/Filled in from Tidefall/).waitFor({ timeout: 60000 }); await shot(god, "campaign-world-phone");
  assert.deepEqual(problems, []);
  console.log("World journey finished on " + origin);
} catch (error) { await shot(god, "worlds-failed", { fullPage: true }).catch(() => {}); console.error(error, problems); process.exitCode = 1; }
finally { await context.close(); await browser.close(); await pool.end(); }

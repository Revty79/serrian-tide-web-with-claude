// Every page, for each kind of person, on a computer and on a phone: it opens, reports no fault, has a heading,
// and never makes the whole page scroll sideways. Runs after play.mjs, which leaves a World, a Campaign and Characters.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { root } from "../../tools/lib/database.mjs";
import { launch, shot, visitor } from "./browser.mjs";

const file = path.join(root, `.local/play-state-${process.env.SERRIAN_TEST_DATABASE ?? "journey"}.json`);
if (!existsSync(file)) { console.error("Run the play journey first. This one looks at what it made."); process.exit(1); }
const state = JSON.parse(readFileSync(file, "utf8")), campaign = `campaignId=${state.campaign}`;
const pages = {
  guest: ["/", "/login", "/register", "/forgot-password", "/nothing-here"],
  wren: ["/access", "/realms", `/realms/characters/${state.characters.wren}`, "/convergence", "/convergence/play", "/commons", "/commons/people", "/commons/notices", "/profile/settings",
    "/worlds", "/profile", "/profile/membership", "/shop", "/shop/cart", "/shop/library", "/shop/orders", "/shop/sell"],
  god: ["/access", "/heavens", "/heavens/campaigns", "/heavens/campaigns/new", "/heavens/races", "/heavens/skills", "/heavens/creatures", "/heavens/equipment",
    "/heavens/inventory", "/heavens/npcs", "/heavens/derived-abilities", `/heavens/characters/${state.characters.wren}`,
    "/worlds", `/worlds/${state.world}`, `/worlds/${state.world}?tab=atlas`, "/convergence", "/convergence/god", `/convergence/god/prepare?${campaign}`],
  owner: ["/admin", "/admin/users", "/admin/staff", "/admin/content", "/admin/appearance", "/admin/artwork", "/admin/community", "/admin/history", "/admin/memberships",
    "/admin/system", "/admin/transfer", "/admin/store", "/admin/store/creators", "/admin/store/orders", "/admin/store/promotions", "/admin/store/refunds",
    "/admin/store/reviews", "/admin/store/rules"],
};
const sizes = { computer: { width: 1440, height: 900 }, phone: { width: 390, height: 844 } };
const browser = await launch(), faults = [];
let seen = 0;
try {
  for (const [who, list] of Object.entries(pages)) for (const [size, viewport] of Object.entries(sizes)) {
    // One reload-free visitor per size, asking for less motion on the phone so both paths are covered.
    const { page, context, problems } = await visitor(browser, { viewport, reducedMotion: size === "phone" ? "reduce" : "no-preference", ...(who === "guest" ? {} : { storageState: state.sessions[who] }) });
    for (const url of list) {
      problems.length = 0;
      const name = `${who} ${url} (${size})`, response = await page.goto(url);
      const found = await page.evaluate(() => ({
        path: location.pathname, heading: document.querySelector("h1")?.textContent?.trim() ?? "",
        wide: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        moving: document.getAnimations().filter(one => one.playState === "running" && Number(one.effect?.getComputedTiming().duration) > 50).length,
      }));
      if (response.status() !== (url === "/nothing-here" ? 404 : 200)) faults.push(`${name}: answered ${response.status()}`);
      if (who !== "guest" && found.path === "/login") faults.push(`${name}: sent to sign in`);
      if (!found.heading) faults.push(`${name}: no heading`);
      if (found.wide > 1) faults.push(`${name}: ${found.wide}px too wide`);
      if (size === "phone" && found.moving) faults.push(`${name}: ${found.moving} moving parts despite the request for less motion`);
      for (const problem of problems) if (url !== "/nothing-here" || !/status of 404/.test(problem)) faults.push(`${name}: ${problem}`);
      if (process.env.SHOTS) await shot(page, `tour-${size}-${who}${url.replace(/\?.*/, "").replace(/[^a-z]+/gi, "-")}`);
      seen++;
    }
    await context.close();
  }
  assert.deepEqual(faults, []);
  console.log(`Tour journey passed. ${seen} page views.`);
} catch (error) { console.error(faults.length ? `${faults.length} faults in ${seen} page views:\n` + faults.join("\n") : error); process.exitCode = 1; } finally { await browser.close(); }

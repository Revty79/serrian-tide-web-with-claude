// Shared helpers for browser journeys. Uses synthetic accounts only.
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
import { root } from "../../tools/lib/database.mjs";

export const origin = process.env.SERRIAN_TEST_ORIGIN ?? "http://localhost:3210";
export const shots = path.join(root, ".local/shots");
mkdirSync(shots, { recursive: true });

export async function launch(options = {}) {
  for (const channel of ["chrome", "msedge"]) {
    try { return await chromium.launch({ channel, headless: true, ...options }); } catch { /* Try the next installed browser. */ }
  }
  throw new Error("Install Google Chrome or Microsoft Edge to run the browser journeys.");
}

/** A fresh signed-out visitor that records every console and network failure. */
export async function visitor(browser, options = {}) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, baseURL: origin, ...options });
  const page = await context.newPage();
  const problems = page.problems = [];
  page.on("pageerror", error => problems.push("page error: " + error.message));
  page.on("console", message => { if (message.type() === "error") problems.push("console: " + message.text()); });
  page.on("response", response => { if (response.status() >= 500) problems.push(`${response.status()} ${response.url()}`); });
  // Controls work once React has attached. Pages with a live connection never go quiet, so don't wait forever.
  for (const name of ["goto", "reload"]) {
    const open = page[name].bind(page);
    page[name] = async (...input) => { const response = await open(...input); await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {}); return response; };
  }
  return { context, page, problems };
}

export const shot = (page, name, options = {}) =>
  page.screenshot({ path: path.join(shots, name + ".png"), ...options });

/** An administrator ticks every library record that isn't official yet, and marks them. */
export async function markOfficial(page) {
  await page.goto("/admin/system");
  const panel = page.locator("#libraries"), button = panel.getByRole("button", { name: "Mark as official" });
  if (!await button.count()) return;
  for (const box of await panel.getByRole("checkbox").all()) await box.check();
  await button.click(); await panel.getByRole("button", { name: /^Yes/ }).click();
  await page.getByText(/now official, and visible to everyone/).waitFor({ timeout: 90000 });
}

// The Migration Center: upload, check, bring only chosen records and undo that. Then copy everything while
// the site runs, sign in with an original password, find the copied content on screen, and undo.
import assert from "node:assert/strict";
import { mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { hashPassword } from "better-auth/crypto";
import { TEST_PREFIX, dropTestDatabase, loadEnvironment, openWritable, root, withMaintenance } from "../../tools/lib/database.mjs";
import { backupDatabase } from "../../tools/lib/transfer.mjs";
import { createTestDatabase } from "../../tools/test-database.mjs";
import { makeOriginal } from "../fixtures/original-site.mjs";
import { launch, shot, visitor } from "./browser.mjs";
import { grantRoles, register, testPool } from "./accounts.mjs";

const base = loadEnvironment(), name = `journey-${Date.now()}.dump`, folder = path.join(root, ".local/test-storage/uploads"), file = path.join(folder, name);
mkdirSync(folder, { recursive: true });
const originUrl = await createTestDatabase("journey_origin", base), originDb = await openWritable(originUrl, { testOnly: true });
const password = "Original-Password-1";
await makeOriginal(originDb);
await originDb.query(`insert into "user" (id, name, email, username, display_username) values ('original-owner','Original Owner','original@example.test','originalowner','OriginalOwner')`);
await originDb.query("insert into account (id, issuer, account_id, provider_id, user_id, password, updated_at) values ('a1','local:credential','original-owner','credential','original-owner',$1,now())", [await hashPassword(password)]);
await originDb.query("insert into user_role (user_id, role) values ('original-owner','admin'),('original-owner','god'),('original-owner','player')");
await originDb.query("insert into skill (name, created_by_user_id) values ('Harborcraft','original-owner'),('Left Behind','original-owner')");
await originDb.query("insert into races (name, created_by_user_id) values ('Harborfolk','original-owner')");
await originDb.query("insert into race_skill_links (race_id, skill_id, link_type) select r.id, s.id, 'related' from races r, skill s where r.name='Harborfolk' and s.name='Harborcraft'");
await originDb.end();
await backupDatabase(originUrl, file);

const browser = await launch(); let pool = await testPool(), screen;
try {
  await pool.query("delete from website_owner; delete from user_role where role='admin'");
  const { page, problems } = await visitor(browser), boss = await register(page, "Sable");
  screen = page;
  await grantRoles(pool, boss.username, ["admin", "god"]);
  await pool.query(`insert into website_owner (user_id) select id from "user" where username=$1`, [boss.username]);
  await pool.end();

  await page.goto("/admin/transfer");
  await page.setInputFiles("input[type=file]", file);
  await page.getByRole("radio", { name: new RegExp(name) }).waitFor();
  await page.getByRole("radio", { name: new RegExp(name) }).check();
  await page.getByRole("button", { name: "Check this copy" }).click();
  await page.getByRole("heading", { name: "Check finished" }).waitFor({ timeout: 120000 });
  await page.getByText("All 1 passwords will keep working").waitFor();
  await shot(page, "transfer-checked", { fullPage: true });

  // Choose one Race. Its Skill comes along, and the other new Skill doesn't.
  await page.getByRole("radio", { name: /Choose what to bring/ }).check();
  await page.getByRole("button", { name: "Pick from Races" }).click();
  await page.getByRole("searchbox", { name: "Search Races" }).fill("harbor");
  await page.getByRole("checkbox", { name: "Harborfolk" }).check();
  await page.getByText("Races: 1").waitFor();
  await shot(page, "transfer-choosing", { fullPage: true });
  await page.getByRole("button", { name: "See what this brings" }).click();
  await page.getByText("What comes along, and why").click({ timeout: 120000 });
  await page.getByText("Harborcraft for Harborfolk").waitFor();
  await shot(page, "transfer-review", { fullPage: true });
  await page.reload(); // Nothing is lost by opening the page again except the ticks.
  await page.getByRole("button", { name: "Pick from Races" }).click();
  await page.getByRole("searchbox", { name: "Search Races" }).fill("harbor");
  await page.getByRole("checkbox", { name: "Harborfolk" }).check();
  await page.getByRole("button", { name: "See what this brings" }).click();
  const bring = page.getByRole("button", { name: "Bring these" });
  await bring.waitFor({ timeout: 120000 });
  assert.ok(await bring.isDisabled(), "nothing happens without the typed confirmation");
  const leave = page.getByRole("checkbox", { name: /Leave what was made on this site behind/ });
  if (await leave.count()) await leave.check();
  await page.getByLabel("Type BRING THESE").fill("BRING THESE");
  await bring.click();
  await page.getByRole("heading", { name: "Your choices are here" }).waitFor({ timeout: 240000 });
  await page.getByText("Brought what you chose").waitFor();
  assert.equal(await page.getByText("Sign in with your original username").count(), 0, "the same sign-in keeps working");
  await shot(page, "transfer-chosen", { fullPage: true });
  await page.goto("/heavens/races?search=Harborfolk");
  await page.getByText("Harborfolk").first().waitFor();
  pool = await testPool();
  assert.deepEqual((await pool.query("select name from skill where name in ('Harborcraft','Left Behind')")).rows, [{ name: "Harborcraft" }]);
  await pool.end();
  await page.goto("/admin/transfer");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await page.getByRole("button", { name: "Undo transfer" }).click();
  await page.getByText("The transfer was undone").waitFor({ timeout: 120000 });

  await page.goto("/admin/transfer");
  await page.getByRole("radio", { name: new RegExp(name) }).check();
  await page.getByRole("button", { name: "Check this copy" }).click();
  await page.getByRole("heading", { name: "Check finished" }).waitFor({ timeout: 120000 });
  await page.getByRole("radio", { name: /Copy everything/ }).check();
  await page.getByRole("checkbox", { name: /Leave accounts made only on this site/ }).check();
  await page.getByLabel("Type COPY EVERYTHING").fill("COPY EVERYTHING");
  await page.getByRole("button", { name: "Copy everything" }).click();
  await page.getByText("Your site now runs on the copied data").waitFor({ timeout: 240000 });
  await shot(page, "transfer-done");

  await page.goto("/login");
  await page.fill("#username", "OriginalOwner"); await page.fill("#password", password);
  await page.locator("form[method=post] button[type=submit]").click();
  await page.waitForURL(/\/access/);
  await page.goto("/heavens/skills?search=Harborcraft");
  await page.getByText("Harborcraft").first().waitFor();
  await page.goto("/commons");
  await page.getByText(/^live$/i).first().waitFor({ timeout: 30000 });

  await page.goto("/admin/transfer");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await page.getByRole("button", { name: "Undo transfer" }).click();
  await page.getByText("The transfer was undone").waitFor({ timeout: 120000 });
  pool = await testPool();
  assert.equal((await pool.query(`select count(*)::int as n from "user" where username=$1`, [boss.username])).rows[0].n, 1, "undo brings the earlier accounts back");
  assert.deepEqual(problems.filter(text => !/401|ERR_|Failed to (load|fetch)|503/.test(text)), []);
  console.log("Transfer journey passed.");
} catch (error) { if (screen) await shot(screen, "transfer-failed", { fullPage: true }).catch(() => {}); throw error; } finally {
  await browser.close(); await pool.end().catch(() => {});
  rmSync(file, { force: true }); rmSync(path.join(root, ".local/test-storage/transfer", process.env.SERRIAN_TEST_DATABASE ?? "journey"), { recursive: true, force: true });
  await dropTestDatabase(base, TEST_PREFIX + "journey_origin");
  const spare = await withMaintenance(base, async client => (await client.query("select datname from pg_database where datname like 'serrian\\_tide\\_claude\\_test\\_%'")).rows.map(row => row.datname));
  for (const database of spare) if (/_test_t_(previous|undone|source)(_\d+)?$/.test(database)) await dropTestDatabase(base, database);
}

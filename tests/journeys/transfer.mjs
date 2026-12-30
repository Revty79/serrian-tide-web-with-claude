// The Migration Center: upload, check, copy everything while the site runs, sign in with an
// original password, find the copied content on screen, then undo.
import assert from "node:assert/strict";
import { mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { hashPassword } from "better-auth/crypto";
import { TEST_PREFIX, dropTestDatabase, loadEnvironment, openWritable, root, withMaintenance } from "../../tools/lib/database.mjs";
import { backupDatabase } from "../../tools/lib/transfer.mjs";
import { createTestDatabase } from "../../tools/test-database.mjs";
import { launch, shot, visitor } from "./browser.mjs";
import { grantRoles, register, testPool } from "./accounts.mjs";

const base = loadEnvironment(), name = `journey-${Date.now()}.dump`, folder = path.join(root, ".local/test-storage/uploads"), file = path.join(folder, name);
mkdirSync(folder, { recursive: true });
const originUrl = await createTestDatabase("journey_origin", base), originDb = await openWritable(originUrl, { testOnly: true });
const password = "Original-Password-1";
await originDb.query("drop schema platform cascade; drop table drizzle.__platform_migrations");
await originDb.query(`insert into "user" (id, name, email, username, display_username) values ('original-owner','Original Owner','original@example.test','originalowner','OriginalOwner')`);
await originDb.query("insert into account (id, issuer, account_id, provider_id, user_id, password, updated_at) values ('a1','local:credential','original-owner','credential','original-owner',$1,now())", [await hashPassword(password)]);
await originDb.query("insert into user_role (user_id, role) values ('original-owner','admin'),('original-owner','god'),('original-owner','player')");
await originDb.query("insert into skill (name, created_by_user_id) values ('Harborcraft','original-owner')");
await originDb.end();
await backupDatabase(originUrl, file);

const browser = await launch(); let pool = await testPool();
try {
  await pool.query("delete from platform.website_owner; delete from user_role where role='admin'");
  const { page, problems } = await visitor(browser), boss = await register(page, "Sable");
  await grantRoles(pool, boss.username, ["admin"]);
  await pool.query(`insert into platform.website_owner (user_id) select id from "user" where username=$1`, [boss.username]);
  await pool.end();

  await page.goto("/admin/transfer");
  await page.setInputFiles("input[type=file]", file);
  await page.getByRole("radio", { name: new RegExp(name) }).waitFor();
  await page.getByRole("radio", { name: new RegExp(name) }).check();
  await page.getByRole("button", { name: "Check this copy" }).click();
  await page.getByRole("heading", { name: "Check finished" }).waitFor({ timeout: 120000 });
  await page.getByText("All 1 passwords will keep working").waitFor();
  await shot(page, "transfer-checked", { fullPage: true });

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
} finally {
  await browser.close(); await pool.end().catch(() => {});
  rmSync(file, { force: true }); rmSync(path.join(root, ".local/import", name), { force: true });
  await dropTestDatabase(base, TEST_PREFIX + "journey_origin");
  const spare = await withMaintenance(base, async client => (await client.query("select datname from pg_database where datname like 'serrian\\_tide\\_claude\\_test\\_%'")).rows.map(row => row.datname));
  for (const database of spare) if (/_test_(previous|undone)_\d+$/.test(database)) await dropTestDatabase(base, database);
}

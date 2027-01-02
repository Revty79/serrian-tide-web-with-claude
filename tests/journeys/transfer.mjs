// The Migration Center: upload, check, bring only chosen records and undo that. Then copy everything while
// the site runs, sign in with an original password, find the copied content on screen, and undo.
import assert from "node:assert/strict";
import { mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { dropTestDatabase, loadEnvironment, root, withMaintenance } from "../../tools/lib/database.mjs";
import { backupDatabase } from "../../tools/lib/transfer.mjs";
import { ORIGINAL, originalDatabase } from "../fixtures/original-database.mjs";
import { launch, shot, visitor } from "./browser.mjs";
import { grantRoles, register, signIn, testPool } from "./accounts.mjs";
import { checkCopy, copyEverything } from "./moving.mjs";

const base = loadEnvironment(), name = `journey-${Date.now()}.dump`, folder = path.join(root, ".local/test-storage/uploads"), file = path.join(folder, name);
mkdirSync(folder, { recursive: true });
const original = await originalDatabase(base);
await backupDatabase(original.url, file);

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
  await checkCopy(page, name);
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
  await checkCopy(page, name);
  await copyEverything(page);
  await shot(page, "transfer-done");

  await signIn(page, ORIGINAL.username, ORIGINAL.password);
  await page.goto("/heavens/skills?search=Harborcraft");
  await page.getByText("Harborcraft").first().waitFor();
  await page.goto("/commons");
  await page.getByText(/^live$/i).first().waitFor({ timeout: 30000 });

  await page.goto("/admin/transfer");
  // The backup isn't needed any more. What came from it stays, and can still be undone.
  const backup = page.getByRole("group", { name });
  await backup.getByRole("button", { name: "Remove" }).click();
  await shot(page, "transfer-removing");
  await backup.getByRole("button", { name: "Cancel" }).click();
  await backup.getByRole("button", { name: "Remove" }).click();
  await backup.getByRole("button", { name: "Yes, remove" }).click();
  await page.getByText(`${name} was removed.`).waitFor();
  assert.equal(await backup.count(), 0);
  await page.reload();
  assert.equal(await backup.count() + await page.getByRole("heading", { name: "2. Choose what to do" }).count(), 0, "there is nothing left to choose from");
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
  await original.forget();
  const spare = await withMaintenance(base, async client => (await client.query("select datname from pg_database where datname like 'serrian\\_tide\\_claude\\_test\\_%'")).rows.map(row => row.datname));
  for (const database of spare) if (/_test_t_(previous|undone|source)(_\d+)?$/.test(database)) await dropTestDatabase(base, database);
}

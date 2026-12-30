// Ownership, staff access, suspension and the activity history, through the real screens.
import assert from "node:assert/strict";
import { launch, shot, visitor } from "./browser.mjs";
import { grantRoles, register, testPool } from "./accounts.mjs";

const browser = await launch(), pool = await testPool();
try {
  await pool.query("delete from platform.website_owner; delete from user_role where role='admin'");
  const owner = await visitor(browser), member = await visitor(browser);
  const boss = await register(owner.page, "Marrow"), person = await register(member.page, "Wren");
  await member.page.goto("/admin");
  assert.match(member.page.url(), /\/access$/, "a player can't open Admin");
  await grantRoles(pool, boss.username, ["admin"]);

  await owner.page.goto("/admin");
  await owner.page.getByRole("button", { name: "Become the Website Owner" }).click();
  await owner.page.getByRole("button", { name: /^Yes/ }).click();
  await owner.page.getByText("doesn’t have a Website Owner").waitFor({ state: "detached" });
  await shot(owner.page, "admin");

  await owner.page.goto("/admin/users?search=" + person.username);
  await owner.page.getByRole("button", { name: "G.O.D. +" }).click();
  await owner.page.getByRole("button", { name: "G.O.D. ✓" }).waitFor();
  await shot(owner.page, "admin-users");

  await owner.page.goto("/admin/staff");
  const support = owner.page.locator("section", { has: owner.page.getByRole("heading", { name: "Customer Support" }) }).first();
  await support.getByLabel("Add a person by username").fill(person.username);
  await support.getByRole("button", { name: "Add", exact: true }).click();
  await support.getByText("@" + person.username).waitFor();
  await shot(owner.page, "admin-staff", { fullPage: true });

  await member.page.goto("/admin");
  assert.match(member.page.url(), /\/admin$/, "staff can open Admin");
  assert.equal(await member.page.getByRole("heading", { name: "MIGRATION CENTER" }).count(), 0);
  await shot(member.page, "admin-as-support");
  await member.page.goto("/admin/transfer");
  assert.match(member.page.url(), /\/admin$/, "staff can't open the Migration Center");
  assert.equal((await member.page.request.get("/api/admin/transfer")).status(), 401);
  assert.equal((await member.page.request.put("/api/admin/transfer", { data: "PGDMP", headers: { "x-file-name": "x.dump" } })).status(), 403);

  const { rows: [{ id }] } = await pool.query(`select id from "user" where username=$1`, [person.username]);
  await owner.page.goto("/admin/users/" + id);
  await owner.page.getByRole("textbox", { name: "Reason", exact: true }).fill("Testing suspension");
  await owner.page.getByRole("button", { name: "Suspend account" }).click();
  await owner.page.getByRole("button", { name: /^Yes/ }).click();
  await owner.page.getByRole("button", { name: "Restore account" }).waitFor();
  await shot(owner.page, "admin-account");
  await member.page.goto("/access");
  assert.match(member.page.url(), /\/login/, "a suspended member is signed out at once");
  await member.page.waitForLoadState("networkidle");
  await member.page.fill("#username", person.username); await member.page.fill("#password", person.password);
  await member.page.locator("form[method=post] button[type=submit]").click();
  await member.page.getByText("This account is suspended").waitFor();
  await owner.page.getByRole("textbox", { name: "Reason", exact: true }).fill("Testing finished");
  await owner.page.getByRole("button", { name: "Restore account" }).click();
  await owner.page.getByRole("button", { name: "Suspend account" }).waitFor();
  await member.page.locator("form[method=post] button[type=submit]").click();
  await member.page.waitForURL(/\/access/);

  await owner.page.goto("/admin/history");
  for (const text of ["Suspended", "Restored", "Claimed", "Assigned"]) await owner.page.getByText(text, { exact: false }).first().waitFor();
  await shot(owner.page, "admin-history");
  assert.deepEqual(owner.problems, []);
  assert.deepEqual(member.problems.filter(text => !/40[13]/.test(text)), []);
  console.log("Admin journey passed.");
} finally { await browser.close(); await pool.end(); }

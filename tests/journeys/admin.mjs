// Ownership, staff access, suspension and the activity history, through the real screens.
import assert from "node:assert/strict";
import { launch, shot, visitor } from "./browser.mjs";
import { grantRoles, register, signIn, testPool } from "./accounts.mjs";

const browser = await launch(), pool = await testPool();
try {
  await pool.query("delete from website_owner; delete from user_role where role='admin'");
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
  for (const [level, name] of [["creator", "Creator"], ["ascendant", "Ascendant"], ["god", "G.O.D."]]) {
    await owner.page.getByLabel("Level").last().selectOption(level); await owner.page.getByRole("button", { name: "Set", exact: true }).click(); await owner.page.getByRole("status").filter({ hasText: `Level set: ${name}` }).waitFor(); assert.equal(await owner.page.getByLabel("Level").last().inputValue(), level);
    await member.page.goto("/profile"); await member.page.getByText(new RegExp(`You are an? ${name.replaceAll(".", "\\.")}`)).waitFor();
    if (level === "creator") { await member.page.goto("/shop/sell"); assert.equal(await member.page.getByRole("button", { name: "Create product" }).isEnabled(), true, "a Creator can sell"); await shot(member.page, "level-creator-workspace"); }
  }
  await member.page.goto("/shop/sell"); assert.equal(await member.page.getByRole("button", { name: "Create product" }).isEnabled(), false, "a G.O.D. can't sell");
  await member.page.goto("/heavens"); assert.match(member.page.url(), /\/heavens$/, "a G.O.D. opens The Heavens");
  await shot(owner.page, "admin-users");

  // A G.O.D. makes a Skill that dodges. It counts without anyone else, and an administrator can look up and add others.
  await member.page.goto("/heavens/skills"); await member.page.waitForLoadState("networkidle");
  await member.page.getByRole("button", { name: "New Skill" }).click();
  await member.page.getByRole("textbox", { name: "Name *" }).fill("Mirror Arts"); await member.page.getByRole("combobox", { name: "Primary Attribute" }).selectOption("INT"); await member.page.getByRole("spinbutton", { name: "Tier" }).fill("1");
  await member.page.getByRole("checkbox", { name: /Can be used to Dodge/ }).check(); await member.page.getByRole("button", { name: "Save Skill" }).click();
  await member.page.getByText("was saved and placed").waitFor(); assert.equal(await member.page.getByRole("checkbox", { name: /Can be used to Dodge/ }).isChecked(), true); await shot(member.page, "skill-dodges");
  await owner.page.goto("/admin/system"); await owner.page.waitForLoadState("networkidle");
  const dodge = owner.page.locator("#dodge"), counts = dodge.getByRole("region", { name: "Skills for Dodge" }), found = dodge.getByRole("region", { name: "Skills found" });
  for (const name of ["Evasion", "Mirror Arts"]) await counts.getByRole("row", { name: new RegExp("^" + name) }).waitFor();
  await dodge.getByRole("searchbox").fill("quick duck"); await found.getByText("Counts already").waitFor();
  await dodge.getByRole("searchbox").fill("tumbling"); await found.getByRole("row", { name: /^Tumbling Egress/ }).getByRole("button", { name: "Use for Dodge" }).click(); await dodge.getByText("Tumbling Egress now counts for Dodge.").waitFor(); await shot(owner.page, "admin-dodge");
  await counts.getByRole("row", { name: /Tumbling/ }).getByRole("button", { name: "Remove" }).click(); await counts.getByRole("button", { name: "Yes, remove" }).click(); await dodge.getByText("Tumbling Egress no longer counts for Dodge.").waitFor();

  // Which armor can be layered, in one list. A suggestion counts once it is saved.
  const armor = owner.page.locator("#armor-layers"), layer = name => armor.getByRole("combobox", { name: "Layer of " + name, exact: true });
  assert.equal(await layer("Chain Shirt").inputValue(), "Mail"); await layer("Leather Armor").selectOption("Padding"); await shot(owner.page, "admin-armor-layers", { fullPage: true });
  await armor.getByRole("button", { name: "Save layers" }).click(); await armor.getByText(/pieces of armor saved/).waitFor();
  await owner.page.reload(); await owner.page.waitForLoadState("networkidle"); await armor.locator("summary").click(); assert.deepEqual([await layer("Leather Armor").inputValue(), await layer("Ballistic Vest").inputValue()], ["Padding", ""]);

  // Who the parts of a Spell reach comes first, then how Spells grow, then their bonuses. Each makes a backup.
  const growth = owner.page.locator("#spell-growth"), sides = owner.page.locator("#spell-sides");
  await growth.getByText("Then this button appears").waitFor(); await growth.locator("summary").click(); await growth.getByRole("row", { name: /damage becomes 2/ }).waitFor(); await growth.scrollIntoViewIfNeeded(); await shot(owner.page, "admin-spell-growth");
  await sides.getByRole("button", { name: "Set allies and enemies" }).click(); await sides.getByRole("button", { name: /^Yes/ }).click(); await sides.waitFor({ state: "detached", timeout: 120_000 });
  await growth.getByRole("button", { name: "Let these Spells grow" }).click(); await growth.getByRole("button", { name: /^Yes/ }).click(); await growth.waitFor({ state: "detached", timeout: 120_000 });
  const bonuses = owner.page.locator("#spell-bonuses");
  await bonuses.locator("summary").click(); await bonuses.getByRole("row", { name: /^Force Buckler 50% bonus \+10% to defense and blocks\. In a fight: \+10% · defense rolls 15 7 7$/ }).waitFor(); await bonuses.scrollIntoViewIfNeeded(); await shot(owner.page, "admin-spell-bonuses");
  await bonuses.getByRole("button", { name: "Correct bonuses and penalties" }).click(); await bonuses.getByRole("button", { name: /^Yes/ }).click(); await bonuses.waitFor({ state: "detached", timeout: 120_000 });

  // A Rattlesnake that came over with only the word gets its venom with one button.
  await pool.query("update creature_attacks set authoring_json=null, special_effect='Venom' where canonical_id='ATK-RATTLESNAKE-VENOMOUS-BITE'");
  await owner.page.reload(); await owner.page.waitForLoadState("networkidle"); const venoms = owner.page.locator("#venoms");
  await venoms.getByRole("row", { name: /^Rattlesnake Venomous Bite/ }).waitFor(); await venoms.scrollIntoViewIfNeeded(); await shot(owner.page, "admin-venom");
  await venoms.getByRole("button", { name: "Let the venom work" }).click(); await venoms.getByRole("button", { name: /^Yes/ }).click(); await venoms.waitFor({ state: "detached", timeout: 120_000 });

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
  // Someone who can't get into their email: the administrator makes a link and hands it over.
  await owner.page.getByText("Help them choose a new password").click(); const help = owner.page.locator("details", { hasText: "Help them choose a new password" });
  await help.getByLabel("Reason").fill("Lost their mailbox"); await help.getByRole("button", { name: "Make a link" }).click();
  const link = await help.getByLabel("Link to choose a new password").inputValue(); await shot(owner.page, "admin-password-link");
  person.password = "Synthetic-handed-1"; const elsewhere = await visitor(browser); await elsewhere.page.goto(link);
  await elsewhere.page.getByLabel("New password", { exact: true }).fill(person.password); await elsewhere.page.getByLabel("Confirm new password").fill(person.password); await elsewhere.page.getByRole("button", { name: "Reset password" }).click();
  await elsewhere.page.getByText("Your password has been reset.").waitFor(); assert.deepEqual(elsewhere.problems, []);
  await signIn(member.page, person.username, person.password);
  const why = button => owner.page.locator("form").filter({ has: owner.page.getByRole("button", { name: button }) }).getByLabel("Reason");
  await why("Suspend account").fill("Testing suspension");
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
  await why("Restore account").fill("Testing finished");
  await owner.page.getByRole("button", { name: "Restore account" }).click();
  await owner.page.getByRole("button", { name: "Suspend account" }).waitFor();
  await member.page.locator("form[method=post] button[type=submit]").click();
  await member.page.waitForURL(/\/access/);

  await owner.page.goto("/admin/history");
  for (const text of ["Suspended", "Restored", "Claimed", "Assigned", "Lost their mailbox"]) await owner.page.getByText(text, { exact: false }).first().waitFor();
  await shot(owner.page, "admin-history");
  assert.deepEqual(owner.problems, []);
  assert.deepEqual(member.problems.filter(text => !/40[13]/.test(text)), []);
  console.log("Admin journey passed.");
} finally { await browser.close(); await pool.end(); }

// A product with a file and two Races is made, bought with a test payment, used, refunded, and a membership is started.
import assert from "node:assert/strict";
import { launch, origin, shot, visitor } from "./browser.mjs";
import { grantRoles, register, testPool } from "./accounts.mjs";

const browser = await launch(), pool = await testPool(), title = "The Lantern Coast " + Math.floor(100 + Math.random() * 900);
try {
  await pool.query("delete from website_owner; delete from user_role where role='admin'; update product set status='retired' where status='published'");
  const owner = await visitor(browser), buyer = await visitor(browser), stranger = await visitor(browser);
  const boss = await register(owner.page, "Halden"), customer = await register(buyer.page, "Ysolde");
  await grantRoles(pool, boss.username, ["admin", "god"]);
  await pool.query(`insert into website_owner (singleton, user_id) select true, id from "user" where username=$1`, [boss.username]);
  const confirm = page => page.getByRole("button", { name: /^Yes/ }).click();

  const races = ["Lantern Folk", "Shoal Giants"].map(name => name + " " + title.slice(-3));
  for (const name of races) await pool.query("insert into races (name, size, created_by_user_id) select $1, 'Medium', id from \"user\" where username=$2", [name, boss.username]);

  // A product made by mistake goes away again.
  await owner.page.goto("/admin/store");
  await owner.page.getByLabel("Title").fill("Made by mistake"); await owner.page.getByRole("button", { name: "Create product" }).click(); await owner.page.waitForURL(/\/shop\/sell\/[0-9a-f-]{36}/);
  await owner.page.goto("/admin/store"); const mistake = owner.page.getByRole("row", { name: /Made by mistake/ }); assert.equal(await mistake.getByRole("link", { name: "Edit" }).count(), 1);
  await mistake.getByRole("button", { name: "Delete" }).click(); await confirm(owner.page); await mistake.waitFor({ state: "detached" });

  // The Website Owner prepares an official product.
  await owner.page.getByLabel("Title").fill(title);
  await owner.page.getByRole("button", { name: "Create product" }).click();
  await owner.page.waitForURL(/\/shop\/sell\/[0-9a-f-]{36}/); await owner.page.waitForLoadState("networkidle");
  const product = owner.page.url().split("/").pop();
  // Two of their own Races go in together.
  await owner.page.getByRole("button", { name: /^Races/ }).click(); await owner.page.getByLabel("Search races").fill(title.slice(-3));
  for (const name of races) await owner.page.getByRole("checkbox", { name: new RegExp(name) }).check();
  await shot(owner.page, "store-picker", { fullPage: true }); await owner.page.getByRole("button", { name: "Add 2 to this product" }).click(); await owner.page.getByText("Added 2.").waitFor();
  await owner.page.getByLabel("Choose a file").setInputFiles({ name: "Lantern Coast.pdf", mimeType: "application/pdf", buffer: Buffer.from("made-up adventure") });
  await owner.page.getByText("Lantern Coast.pdf was added.").waitFor();
  await owner.page.getByLabel("Summary").fill("A haunted shoreline adventure for four to six Characters.");
  await owner.page.getByLabel("Description").fill("Three nights on a coast where the lighthouses light themselves.\n\nIncludes a printable guide.");
  await owner.page.getByRole("button", { name: "Save listing" }).click(); await owner.page.getByText("Saved.", { exact: true }).waitFor();
  await owner.page.getByLabel("Price in USD").fill("12.50"); await owner.page.getByRole("button", { name: "Save price" }).click(); await owner.page.getByText("Price saved.").waitFor();
  await shot(owner.page, "store-edit", { fullPage: true });
  await owner.page.getByRole("button", { name: "Publish version 1" }).click(); await owner.page.getByRole("link", { name: "View in the Shop" }).waitFor();

  // A visitor can look, but needs an account to buy.
  await stranger.page.goto("/shop"); await stranger.page.getByRole("link", { name: title }).click();
  await stranger.page.getByRole("heading", { name: title, level: 1 }).waitFor(); await stranger.page.getByText("2 Races", { exact: true }).waitFor(); await shot(stranger.page, "store-visitor", { fullPage: true });
  const { rows: [file] } = await pool.query("select id from product_file where product_id=$1", [product]);
  assert.equal((await stranger.page.request.get("/api/store/files/" + file.id)).status(), 404);
  assert.equal((await buyer.page.request.get("/api/store/files/" + file.id)).status(), 404, "a customer can't download before paying");
  await stranger.page.getByRole("button", { name: "Add to cart" }).click(); await stranger.page.waitForURL(/\/login/);

  // The customer declines once, then pays.
  await buyer.page.goto("/shop"); await shot(buyer.page, "store-home");
  await buyer.page.getByRole("link", { name: title }).click(); await buyer.page.waitForURL(/lantern/);
  await buyer.page.getByRole("button", { name: "Add to cart" }).click(); await buyer.page.waitForURL(/\/shop\/cart/); await shot(buyer.page, "store-cart");
  await buyer.page.getByRole("button", { name: "Continue to payment" }).click(); await buyer.page.waitForURL(/\/shop\/pay\//); await shot(buyer.page, "store-pay");
  await buyer.page.getByRole("button", { name: "Decline the card" }).click(); await buyer.page.getByText("you weren’t charged").waitFor();
  await buyer.page.goto("/shop/cart"); await buyer.page.getByRole("button", { name: "Continue to payment" }).click(); await buyer.page.waitForURL(/\/shop\/pay\//);
  await buyer.page.getByRole("button", { name: "Pay now" }).click(); await buyer.page.getByText("Everything is in your").waitFor(); await shot(buyer.page, "store-receipt");
  const order = buyer.page.url();
  await buyer.page.goto("/shop/library"); await buyer.page.getByRole("link", { name: title }).waitFor(); await shot(buyer.page, "store-library");
  const [download] = await Promise.all([buyer.page.waitForEvent("download"), buyer.page.getByRole("link", { name: "Download" }).click()]);
  assert.equal(download.suggestedFilename(), "Lantern Coast.pdf");
  // The Races are in the customer's own library, marked as bought.
  await buyer.page.getByRole("link", { name: "Open Races" }).click(); await buyer.page.waitForURL(/\/heavens\/races/); await buyer.page.getByText(races[0]).first().waitFor(); await buyer.page.getByText("From the Shop", { exact: true }).first().waitFor(); await shot(buyer.page, "store-bought-race");
  await buyer.page.getByText(races[0]).first().click(); await buyer.page.waitForLoadState("networkidle"); await shot(buyer.page, "store-bought-race-open");
  await stranger.page.goto(order); assert.match(stranger.page.url(), /\/login/, "receipts are private");
  const forged = await buyer.page.request.post("/api/store/notifications/sandbox", { data: JSON.stringify([{ id: "x", type: "payment.succeeded", reference: "y" }]), headers: { "x-serrian-signature": "00".repeat(32) } });
  assert.equal(forged.status(), 400);
  for (const page of ["/admin/store", "/admin/memberships", "/admin/system", "/admin/store/orders"]) { await buyer.page.goto(page); assert.match(buyer.page.url(), /\/access$/, page + " is for staff"); }

  // Refund.
  await buyer.page.goto(order); await buyer.page.getByText("Ask for a refund", { exact: true }).click(); await buyer.page.getByLabel("What went wrong?").fill("Bought it twice at the table"); await buyer.page.getByRole("button", { name: "Send request" }).click(); await buyer.page.getByText("Refund requested").waitFor();
  await owner.page.goto("/admin/store/refunds"); await shot(owner.page, "store-refunds");
  await owner.page.getByLabel("Access").selectOption("remove"); await owner.page.getByLabel("Note to the customer").first().fill("Refunded, sorry about that"); await owner.page.getByRole("button", { name: "Refund", exact: true }).click();
  await owner.page.getByText("No refunds are waiting.").waitFor();
  await buyer.page.goto("/shop/library"); await buyer.page.getByText("Nothing here yet.").waitFor(); assert.equal((await buyer.page.request.get("/api/store/files/" + file.id)).status(), 404);

  // Promotion, rules and a membership.
  await owner.page.goto("/admin/store/promotions"); const code = "WINTER-" + title.slice(-3), fresh = owner.page.locator("section", { has: owner.page.getByRole("heading", { name: "New promotion" }) }).last();
  await fresh.getByLabel("Name").fill("Winter Tide"); await fresh.getByLabel("Percent off").fill("20"); await fresh.getByLabel("Code").fill(code.toLowerCase()); await fresh.getByRole("button", { name: "Create promotion" }).click(); await owner.page.getByText(code, { exact: true }).waitFor(); await shot(owner.page, "store-promotions");
  await owner.page.goto("/admin/store/rules"); await owner.page.getByLabel(/Commission/).fill("15"); await owner.page.getByRole("button", { name: "Save rules" }).click(); await owner.page.getByText("Rules saved.").waitFor(); await shot(owner.page, "store-rules");
  await owner.page.goto("/admin/memberships"); const { rows: [plan] } = await pool.query("select name from membership_plan where id='god'");
  await owner.page.getByText("Edit " + plan.name, { exact: true }).click(); const form = owner.page.locator("details[open]"); await form.getByLabel("Monthly price").fill("7"); await form.getByLabel(/People can buy it/).check(); await form.getByRole("button", { name: "Save plan" }).click(); await form.getByText("Saved.").waitFor(); await shot(owner.page, "admin-memberships", { fullPage: true });
  await buyer.page.goto("/profile/membership"); await buyer.page.getByRole("button", { name: "Choose " + plan.name }).click(); await buyer.page.waitForURL(/\/shop\/pay\//); await buyer.page.getByRole("button", { name: "Pay now" }).click(); await buyer.page.waitForURL(/\/profile\/membership/); await buyer.page.getByText(/Renews/).waitFor(); await shot(buyer.page, "membership", { fullPage: true });
  await buyer.page.getByRole("button", { name: "Cancel renewal" }).click(); await confirm(buyer.page); await buyer.page.getByText(/^Ends /).waitFor();
  await owner.page.goto("/admin/memberships"); await owner.page.getByRole("button", { name: "Send" }).click(); await owner.page.getByText("Renewed for another period.").waitFor();
  await owner.page.goto("/admin/store/orders"); await shot(owner.page, "store-orders"); await owner.page.goto("/admin/system"); await shot(owner.page, "admin-system", { fullPage: true });
  assert.deepEqual(await (await stranger.page.request.get("/api/health")).json(), { ok: true, reason: "ready" });

  for (const [name, one] of Object.entries({ owner, buyer, stranger })) {
    const unexpected = one.problems.filter(text => !/status of 40[0-4]/.test(text)); // Refusals this journey asks for.
    assert.deepEqual(unexpected, [], name + " saw no errors");
  }
  console.log("Store journey finished on " + origin + " as " + customer.name);
} finally { await pool.end(); await browser.close(); }

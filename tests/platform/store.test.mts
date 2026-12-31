// Exercises the real Shop engine against a disposable database. No money, no real accounts.
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { rmSync } from "node:fs";
import path from "node:path";
import { after, before, test } from "node:test";
import type { Member } from "@/platform/authority/core";
import type { Deliverable } from "@/db/store-schema";
import { loadEnvironment, root } from "../../tools/lib/database.mjs";
import { createTestDatabase } from "../../tools/test-database.mjs";

const real = loadEnvironment();
process.env.DATABASE_URL = await createTestDatabase("store", real);
process.env.SERRIAN_PAYMENTS = "sandbox";
process.env.SERRIAN_STORE_ROOT = path.join(root, ".local/test-storage/store-test");
const { db, pool } = await import("@/db");
const catalog = await import("@/platform/store/catalog"), orders = await import("@/platform/store/orders");
const { sandboxNotification, providerById } = await import("@/platform/store/provider");
const membership = await import("@/platform/membership/service");
const { authorityOf } = await import("@/platform/authority/core");
const { saveSettings } = await import("@/platform/authority/settings");
const { assertWorldUsage } = await import("@/features/worlds/world-usage-service");
const { createWorld } = await import("@/features/worlds/world-service"), { changeWorldLifecycle } = await import("@/features/worlds/world-collaboration-service");
const { offerProblem, priceOrder, readMoney, addPeriod } = await import("@/platform/store/money");

const rows = async <T = Record<string, unknown>,>(text: string, values: unknown[] = []) => (await pool.query(text, values)).rows as T[];
const one = async <T = Record<string, unknown>,>(text: string, values: unknown[] = []) => (await rows<T>(text, values))[0];
async function person(id: string, ...roles: string[]) {
  await rows(`insert into "user" (id, name, email, username, display_username) values ($1,$1,$2,$1,$1)`, [id, id + "@example.test"]);
  for (const role of roles) await rows("insert into user_role (user_id, role) values ($1,$2)", [id, role]);
}
const member = async (id: string): Promise<Member> => ({ id, name: id, username: id, email: id, ...await authorityOf(db, id) });
const pay = async (orderId: string, type: "payment.succeeded" | "payment.failed" | "payment.canceled" = "payment.succeeded", change: Record<string, unknown> = {}) => {
  const order = await one<{ provider_reference: string; total_cents: number; currency: string }>("select * from store_order where id=$1", [orderId]);
  const { body, headers } = sandboxNotification({ type, reference: order.provider_reference, amountCents: order.total_cents, currency: order.currency, ...change });
  return orders.receiveNotification("sandbox", body, headers);
};
async function buy(userId: string, products: string[], code = "") {
  for (const id of products) await orders.addToCart(userId, id);
  const cart = await orders.readCart(userId, code), url = await orders.checkout(userId, randomUUID(), code, cart.totalCents);
  return url.startsWith("/shop/pay/") ? url.slice("/shop/pay/".length) : (await one<{ id: string }>("select id from store_order where number=$1", [url.split("/").pop()])).id;
}
const bodyOf = (text: string) => new Response(text).body!;
async function make(seller: string, title: string, cents: number | null, contents: Deliverable[] | "file", official = false) {
  const id = await catalog.createProduct(seller, { title, categoryId: category, official });
  const listing = (await catalog.readProduct({ id }))!.open!.listing;
  await catalog.saveListing(seller, id, { ...listing, summary: title + " for your table" });
  await catalog.savePrice(seller, id, cents);
  if (contents === "file") await catalog.receiveFile(seller, id, "Guide.pdf", "content", bodyOf("made-up file for " + title));
  else for (const item of contents) await catalog.changeContents(seller, id, { add: [item] });
  return id;
}
const publish = async (seller: string, id: string) => {
  await catalog.submitProduct(seller, id);
  const { open } = (await catalog.readProduct({ id }))!;
  if (open) await catalog.decideProduct("owner", open.id, true, "");
};
const owns = async (userId: string, productId: string) => !!(await one("select 1 from entitlement where user_id=$1 and product_id=$2 and revoked_at is null", [userId, productId]));
let category = "", guide = "", creatorGuide = "";

before(async () => {
  await person("owner", "admin", "god", "player"); await person("creator", "god"); await person("buyer", "player"); await person("friend", "player"); await person("helper", "player");
  await rows("insert into website_owner (singleton, user_id) values (true,'owner')");
  category = (await one<{ id: string }>("select id from product_category where active order by position limit 1")).id;
  await membership.grantMembership("owner", "creator", "creator", "Testing publishing", null);
});
after(async () => { await pool.end(); rmSync(process.env.SERRIAN_STORE_ROOT!, { recursive: true, force: true }); });

test("prices, codes and renewal dates", () => {
  assert.deepEqual(["", "4.99", "$1,250", "5", "4.999", "-1", "free"].map(readMoney), [null, 499, 125000, 500, undefined, undefined, undefined]);
  assert.equal(addPeriod(new Date("2027-01-31T12:00:00Z"), "month").toISOString(), "2027-02-28T12:00:00.000Z");
  assert.equal(addPeriod(new Date("2028-02-29T12:00:00Z"), "year").toISOString(), "2029-02-28T12:00:00.000Z");
  const now = new Date(), offer = (id: string, percent: number, more = {}) => ({ id, name: id, code: null, percent, productId: null, startsAt: new Date(0), endsAt: null, maximumUses: null, uses: 0, active: true, ...more });
  const items = [{ productId: "a", priceCents: 1000 }, { productId: "b", priceCents: 333 }];
  const best = priceOrder(items, [offer("sale", 10), offer("one", 50, { productId: "a" }), offer("code", 20, { code: "TIDE" })], "tide", now);
  assert.equal(best.offer?.id, "one", "the biggest saving applies"); assert.equal(best.discountCents, 500, "discounts never stack"); assert.equal(best.problem, null);
  assert.equal(priceOrder(items, [offer("sale", 10)], "", now).lines[1].discountCents, 33);
  assert.match(priceOrder(items, [], "NOPE", now).problem!, /recognized/);
  assert.match(offerProblem(offer("used", 5, { maximumUses: 2, uses: 2 }), now)!, /used up/);
});

test("an official product is published, bought once and delivered once", async () => {
  await assert.rejects(catalog.createProduct("creator", { title: "Nope", categoryId: category, official: true }), /can’t create official/);
  await assert.rejects(catalog.createProduct("buyer", { title: "Nope", categoryId: category, official: false }), /Creator membership/);
  guide = await make("owner", "Harbor Guide", null, "file", true);
  await assert.rejects(catalog.submitProduct("owner", guide), /Set a price/);
  await catalog.savePrice("owner", guide, 1200); await publish("owner", guide);
  assert.equal((await catalog.browse({ search: "harbor" })).total, 1);

  await orders.addToCart("buyer", guide);
  await assert.rejects(orders.checkout("buyer", randomUUID(), "", 1), /changed/);
  const request = randomUUID(), [first, second] = [await orders.checkout("buyer", request, "", 1200), await orders.checkout("buyer", request, "", 1200)];
  assert.equal(first, second, "pressing the button twice makes one order");
  const id = first.split("/").pop()!, file = (await one<{ id: string }>("select id from product_file where product_id=$1", [guide])).id;
  assert.equal(await catalog.fileFor(await member("buyer"), file), null, "nothing is delivered before payment");
  assert.deepEqual(await pay(id, "payment.succeeded", { amountCents: 1 }), ["amount-mismatch"]); assert.equal(await owns("buyer", guide), false);
  assert.deepEqual(await pay(id, "payment.succeeded", { currency: "CAD" }), ["amount-mismatch"]);
  assert.deepEqual(await pay(id, "payment.succeeded", { id: "evt-1" }), ["paid"]);
  assert.deepEqual(await pay(id, "payment.succeeded", { id: "evt-1" }), ["duplicate"]);
  assert.deepEqual(await pay(id), ["already-paid"]); assert.deepEqual(await pay(id, "payment.failed"), ["ignored"]);
  assert.equal((await one<{ n: number }>("select count(*)::int n from entitlement where user_id='buyer'")).n, 1);
  assert.ok(await catalog.fileFor(await member("buyer"), file)); assert.equal(await catalog.fileFor(await member("friend"), file), null); assert.equal(await catalog.fileFor(null, file), null);
  assert.equal(await orders.cartCount("buyer"), 0); await assert.rejects(orders.addToCart("buyer", guide), /already own/);
  assert.equal((await catalog.readLibrary("buyer"))[0].contents[0].name, "Guide.pdf");
});

test("two copies of the same notification at the same moment deliver once", async () => {
  const id = await buy("friend", [guide]);
  const results = (await Promise.all([pay(id, "payment.succeeded", { id: "race" }), pay(id, "payment.succeeded", { id: "race" }), pay(id, "payment.succeeded", { id: "race-2" })])).flat().sort();
  assert.deepEqual(results, ["already-paid", "duplicate", "paid"]);
  assert.equal((await one<{ n: number }>("select count(*)::int n from entitlement where user_id='friend' and product_id=$1", [guide])).n, 1);
});

test("forged and unreadable notifications change nothing", async () => {
  const { body } = sandboxNotification({ type: "payment.succeeded", reference: "x" }), before = (await one<{ n: number }>("select count(*)::int n from payment_event")).n;
  await assert.rejects(orders.receiveNotification("sandbox", body, new Headers()), /not genuine/);
  await assert.rejects(orders.receiveNotification("sandbox", body, new Headers({ "x-serrian-signature": "ab".repeat(32) })), /not genuine/);
  await assert.rejects(orders.receiveNotification("elsewhere", body, new Headers()), /isn’t in use/);
  assert.equal((await one<{ n: number }>("select count(*)::int n from payment_event")).n, before);
});

test("failed and canceled payments deliver nothing, and a late payment is honored", async () => {
  const extra = await make("owner", "Tide Tables", 500, "file", true); await publish("owner", extra);
  const failed = await buy("buyer", [extra]); assert.deepEqual(await pay(failed, "payment.failed"), ["failed"]); assert.equal(await owns("buyer", extra), false);
  assert.equal(await orders.cartCount("buyer"), 1, "the cart is still there to try again");
  const canceled = await buy("buyer", [extra]); await orders.cancelOrder("buyer", canceled);
  await assert.rejects(orders.cancelOrder("friend", canceled), /can’t be canceled/);
  assert.deepEqual(await pay(canceled), ["paid"]); assert.equal(await owns("buyer", extra), true);
});

test("creator products need review and a commission, and earnings add up", async () => {
  creatorGuide = await make("creator", "Reef Runners", 1000, "file");
  assert.match(await catalog.submitProduct("creator", creatorGuide), /review/);
  const { open } = (await catalog.readProduct({ id: creatorGuide }))!;
  await assert.rejects(catalog.saveListing("creator", creatorGuide, open!.listing), /being reviewed/);
  await assert.rejects(catalog.decideProduct("creator", open!.id, true, ""), /permission/);
  await assert.rejects(catalog.decideProduct("owner", open!.id, true, ""), /commission/);
  await db.transaction(tx => saveSettings(tx, "owner", { "store.commissionBps": 1250 }));
  await catalog.decideProduct("owner", open!.id, true, "");
  await assert.rejects(orders.addToCart("creator", creatorGuide), /your own/);
  await pay(await buy("buyer", [creatorGuide]));
  assert.equal((await catalog.earnings("creator")).balance, 875);
  await db.transaction(tx => saveSettings(tx, "owner", { "store.commissionBps": 5000 }));
  await assert.rejects(catalog.recordPayout("owner", "creator", 876, "Bank transfer"), /balance/);
  await catalog.recordPayout("owner", "creator", 75, "Bank transfer"); assert.equal((await catalog.earnings("creator")).balance, 800);
});

test("an approved update reaches everyone who already owns the product", async () => {
  await catalog.receiveFile("creator", creatorGuide, "Bonus.txt", "content", bodyOf("a second file"));
  assert.equal((await catalog.readLibrary("buyer")).find(row => row.product.id === creatorGuide)!.contents.length, 1, "unreviewed work stays private");
  await publish("creator", creatorGuide);
  assert.deepEqual((await catalog.readLibrary("buyer")).find(row => row.product.id === creatorGuide)!.contents.map(entry => entry.name), ["Guide.pdf", "Bonus.txt"]);
});

test("refunds keep the original commission and never drift by a cent", async () => {
  const { line } = (await orders.readOrder({ id: (await one<{ order_id: string }>("select order_id from order_line where product_id=$1", [creatorGuide])).order_id }))!.lines[0];
  await assert.rejects(orders.requestRefund("friend", line.id, "Not mine"), /can’t be refunded/);
  for (const cents of [333, 333]) {
    await orders.requestRefund("buyer", line.id, "Changed my mind"); await assert.rejects(orders.requestRefund("buyer", line.id, "Again"), /already asked/);
    const [request] = await catalog.openRefunds();
    await assert.rejects(orders.decideRefund("helper", request.refund.id, { approve: true, amountCents: cents, removeAccess: false, note: "ok" }), /permission/);
    await assert.rejects(orders.decideRefund("owner", request.refund.id, { approve: true, amountCents: 1001, removeAccess: false, note: "ok" }), /up to/);
    await orders.decideRefund("owner", request.refund.id, { approve: true, amountCents: cents, removeAccess: false, note: "Sorry" });
    await assert.rejects(orders.decideRefund("owner", request.refund.id, { approve: true, amountCents: 1, removeAccess: false, note: "twice" }), /already decided/);
  }
  assert.equal(await owns("buyer", creatorGuide), true, "a partial refund that keeps access keeps access");
  await orders.requestRefund("buyer", line.id, "The rest"); const [last] = await catalog.openRefunds();
  await orders.decideRefund("owner", last.refund.id, { approve: true, amountCents: 334, removeAccess: true, note: "Done" });
  assert.equal(await owns("buyer", creatorGuide), false);
  assert.equal((await orders.readOrder({ id: line.orderId }))!.order.status, "refunded");
  assert.equal((await catalog.earnings("creator")).balance, -75, "only the payout is left");
  await orders.requestRefund("buyer", line.id, "More").then(() => assert.fail(), error => assert.match(error.message, /can’t be refunded/));
});

test("a promotion with a use limit can’t be used past it", async () => {
  await catalog.savePromotion("owner", null, { name: "Launch", code: "LAUNCH", percent: 100, productId: guide, startsAt: new Date(0), endsAt: null, maximumUses: 1, active: true });
  await orders.addToCart("helper", guide); await orders.addToCart("creator", guide);
  assert.match(await orders.checkout("helper", randomUUID(), "launch", 0), /orders/); assert.equal(await owns("helper", guide), true, "a free order is delivered at once");
  await assert.rejects(orders.checkout("creator", randomUUID(), "launch", 0), /used up/);
  await assert.rejects(catalog.savePromotion("helper", null, { name: "Mine", code: null, percent: 100, productId: null, startsAt: new Date(0), endsAt: null, maximumUses: null, active: true }), /permission/);
});

let worldId = "";
test("a World is sold inside a set, works in Campaigns, and personal permission survives a refund", async () => {
  worldId = await createWorld("creator", { name: "The Drowned Coast", description: "", introduction: "", historicalOverview: "", tone: "primary", tagIds: [] });
  const single = await make("creator", "Drowned Coast", 900, []);
  await assert.rejects(catalog.changeContents("creator", single, { add: [{ type: "world", worldId }] }), /Publish a release/);
  const timeline = await one<{ id: string }>("select id from world_timeline where world_id=$1 and is_primary", [worldId]), hash = createHash("sha256").update("x").digest("hex");
  await rows(`insert into world_source_release (id, world_id, timeline_id, owner_id, actor_id, request_id, input_hash, name, description, timeline_name, scope, published, content_hash, record_count, bytes, counts)
    values ($1,$2,$3,'creator','creator',$4,$5,'The Drowned Coast','','Main','ordinary',true,$5,0,0,'{}')`, [randomUUID(), worldId, timeline.id, randomUUID(), hash]);
  const stolen = await make("owner", "Not Mine", 100, [], true); await assert.rejects(catalog.changeContents("owner", stolen, { add: [{ type: "world", worldId }] }), /World you own/);
  await catalog.changeContents("creator", single, { add: [{ type: "world", worldId }] }); await publish("creator", single);
  const set = await make("creator", "Coast Collection", 1500, [{ type: "product", productId: single }, { type: "product", productId: creatorGuide }]); await publish("creator", set);
  await assert.rejects(assertWorldUsage(db, "friend", worldId), /not authorized/);
  const id = await buy("friend", [set]); await pay(id);
  assert.equal((await assertWorldUsage(db, "friend", worldId)).source, "manual-owner"); assert.ok((await one("select 1 from user_role where user_id='friend' and role='god'")));
  assert.deepEqual([await owns("friend", single), await owns("friend", creatorGuide)], [true, true]);
  assert.ok((await catalog.readLibrary("friend")).every(row => row.contents.every(entry => entry.ready)));
  const { lines } = (await orders.readOrder({ id }))!; await orders.requestRefund("friend", lines[0].line.id, "Bought by mistake");
  const [request] = await catalog.openRefunds(); await orders.decideRefund("owner", request.refund.id, { approve: true, amountCents: 1500, removeAccess: true, note: "Refunded" });
  await assert.rejects(assertWorldUsage(db, "friend", worldId), /not authorized/); assert.deepEqual([await owns("friend", single), await owns("friend", creatorGuide)], [false, false]);
  // The creator later shares it personally. The Shop must not take that back.
  const grant = await one<{ id: string }>("update world_usage_grant set state='active', revision=revision+1 where world_id=$1 and recipient_id='friend' returning id", [worldId]);
  await rows(`insert into world_usage_change (id, world_id, grant_id, actor_id, request_id, input_hash, note, before_state, after_state, created_at) select $1,$2,$3,'creator',$4,$5,'A gift for a friend',null,'{}',now()+interval '1 second'`, [randomUUID(), worldId, grant.id, randomUUID(), hash]);
  await orders.grantProduct("owner", "friend", single, "Contest prize"); await rows("update entitlement set revoked_at=now(), revoked_reason='test' where user_id='friend' and product_id=$1", [single]);
  assert.equal((await assertWorldUsage(db, "friend", worldId)).source, "manual-owner");
});

test("a suspended or retired product can’t be bought, and owners keep it", async () => {
  await catalog.suspendProduct("owner", guide, true, "Checking a report"); await assert.rejects(orders.addToCart("creator", guide), /isn’t available/);
  assert.equal(await owns("buyer", guide), true); const file = (await one<{ id: string }>("select id from product_file where product_id=$1", [guide])).id; assert.ok(await catalog.fileFor(await member("buyer"), file));
  assert.equal((await orders.readCart("creator")).items.length, 0, "it can’t be charged from an old cart"); await catalog.suspendProduct("owner", guide, false, "All clear");
});

test("a membership renews, changes plan at renewal, survives a failed payment and ends", async () => {
  await assert.rejects(orders.subscribe("buyer", randomUUID(), { kind: "plan", planId: "creator", quantity: 1, interval: "month" }, 1500), /isn’t available|price/);
  for (const id of ["god", "creator"]) { const plan = (await membership.listPlans()).find(entry => entry.id === id)!; await membership.savePlan("owner", id, { ...plan, subscribable: true, active: true, monthlyCents: id === "god" ? 700 : 1500, annualCents: null }); }
  const url = await orders.subscribe("buyer", randomUUID(), { kind: "plan", planId: "god", quantity: 1, interval: "month" }, 700), id = url.split("/").pop()!, reference = "sub-" + id;
  assert.equal((await membership.membershipOf("buyer")).plan.id, "player");
  await pay(id, "payment.succeeded", { subscriptionReference: reference }); assert.equal((await membership.membershipOf("buyer")).plan.id, "god");
  await assert.rejects(orders.subscribe("buyer", randomUUID(), { kind: "plan", planId: "creator", quantity: 1, interval: "month" }, 1500), /already have/);
  const send = async (type: "subscription.renewed" | "subscription.payment-failed" | "subscription.ended", more = {}) => { const { body, headers } = sandboxNotification({ type, reference, ...more }); return orders.receiveNotification("sandbox", body, headers); };
  const sub = () => one<{ id: string; period_end: Date; status: string; plan_id: string }>("select * from subscription where provider_reference=$1", [reference]), start = await sub();
  assert.deepEqual(await send("subscription.renewed", { amountCents: 1, currency: "USD" }), ["amount-mismatch"]); assert.deepEqual((await sub()).period_end, start.period_end);
  assert.deepEqual(await send("subscription.payment-failed"), ["past-due"]); assert.equal((await membership.membershipOf("buyer")).plan.id, "god", "access lasts to the end of the paid period");
  await assert.rejects(orders.changePlan("friend", start.id, "creator", "month"), /already ended/);
  await orders.changePlan("buyer", start.id, "creator", "month"); assert.equal((await membership.membershipOf("buyer")).plan.id, "god", "nothing changes before renewal");
  assert.deepEqual(await send("subscription.renewed", { id: "renew-1", amountCents: 1500, currency: "USD" }), ["renewed"]); assert.deepEqual(await send("subscription.renewed", { id: "renew-1", amountCents: 1500, currency: "USD" }), ["duplicate"]);
  const renewed = await sub(); assert.equal(renewed.period_end.getTime(), addPeriod(start.period_end, "month").getTime());
  assert.equal((await membership.membershipOf("buyer")).plan.id, "god"); assert.equal((await membership.membershipOf("buyer", db, new Date(start.period_end.getTime() + 60_000))).plan.id, "creator");
  await send("subscription.ended"); assert.equal((await membership.membershipOf("buyer", db, new Date(renewed.period_end.getTime() - 60_000))).plan.id, "creator");
  assert.equal((await membership.membershipOf("buyer", db, new Date(renewed.period_end.getTime() + 60_000))).plan.id, "player"); assert.equal(await owns("buyer", guide), true, "purchases outlive memberships");
});

test("refunding a membership can end it at once", async () => {
  const url = await orders.subscribe("helper", randomUUID(), { kind: "plan", planId: "god", quantity: 1, interval: "month" }, 700), id = url.split("/").pop()!;
  await pay(id, "payment.succeeded", { subscriptionReference: "sub-" + id }); const { lines } = (await orders.readOrder({ id }))!;
  await orders.requestRefund("helper", lines[0].line.id, "Wrong plan"); const [request] = await catalog.openRefunds();
  await orders.decideRefund("owner", request.refund.id, { approve: true, amountCents: 700, removeAccess: true, note: "Refunded" }); assert.equal((await membership.membershipOf("helper")).plan.id, "player");
});

test("hosting limits stop only new work, and extra hosting makes room", async () => {
  await db.transaction(tx => saveSettings(tx, "owner", { "hosting.enforceLimits": true }));
  const { limits } = await membership.membershipOf("friend"), draft = (name: string) => ({ name, description: "", introduction: "", historicalOverview: "", tone: "primary", tagIds: [] });
  assert.equal(limits.worlds, 0); await assert.rejects(createWorld("friend", draft("No Room")), /no room/);
  await membership.grantAllowance("owner", "friend", "worlds", 1, "A thank you", null); await createWorld("friend", draft("Room Now")); await assert.rejects(createWorld("friend", draft("Too Many")), /no room/);
  await assert.rejects(membership.grantAllowance("friend", "friend", "worlds", 5, "Please", null), /permission/);
  // Putting one away makes room, and bringing it back needs room again.
  const [{ id: first }] = await rows<{ id: string }>("select id from world where owner_id='friend' and name='Room Now'"), revision = async (id: string) => (await one<{ revision: number }>("select revision from world where id=$1", [id])).revision;
  await changeWorldLifecycle("friend", first, "archive", await revision(first)); const second = await createWorld("friend", draft("In Its Place"));
  await assert.rejects(changeWorldLifecycle("friend", first, "restore", 2), /no room/);
  await changeWorldLifecycle("friend", second, "archive", await revision(second)); await changeWorldLifecycle("friend", first, "restore", await revision(first));
  await db.transaction(tx => saveSettings(tx, "owner", { "hosting.enforceLimits": false })); await changeWorldLifecycle("friend", second, "restore", await revision(second));
});

test("storage is one pool that follows the plan, and official files never count", async () => {
  await person("seller", "god"); await membership.grantMembership("owner", "seller", "creator", "Testing storage", null);
  const mediaType = async (name: string) => (await one<{ media_type: string }>("select media_type from product_file where name=$1", [name])).media_type;
  const used = async () => (await membership.usageOf("seller")).storage, text = "the same map twice", id = await catalog.createProduct("seller", { title: "Storage Test", categoryId: category, official: false });
  await catalog.receiveFile("seller", id, "One.pdf", "content", bodyOf(text)); assert.equal(await used(), text.length);
  await catalog.receiveFile("seller", id, "Two.pdf", "content", bodyOf(text)); assert.equal(await used(), text.length, "one file, stored once");
  await catalog.receiveFile("seller", id, "Workbook.xlsx", "content", bodyOf(text)); assert.match(await mediaType("Workbook.xlsx"), /spreadsheetml/); await assert.rejects(catalog.receiveFile("seller", id, "Old.xls", "content", bodyOf(text)), /can’t be sold here/);
  await rows("update product set official=true where id=$1", [id]); assert.equal(await used(), 0); await rows("update product set official=false where id=$1", [id]);
  // Limits for Campaigns and Worlds are off here. Storage still follows the plan.
  await rows("update membership_plan set storage_bytes=30 where id='creator'");
  await assert.rejects(catalog.receiveFile("seller", id, "Big.pdf", "content", bodyOf("something that no longer fits")), /no room for this\. Add more storage/);
  await membership.grantAllowance("owner", "seller", "storage", 5_000_000_000, "Five more", null); await catalog.receiveFile("seller", id, "Big.pdf", "content", bodyOf("something that no longer fits"));
  await rows("update membership_plan set storage_bytes=25000000000 where id='creator'");
});

test("the free plan keeps its Campaign, and Ascendant is never for sale", async () => {
  const plans = await membership.listPlans(), plan = (id: string) => plans.find(entry => entry.id === id)!;
  await assert.rejects(membership.savePlan("owner", "player", { ...plan("player"), campaigns: 0 }), /always includes a Campaign/);
  await membership.savePlan("owner", "ascendant", { ...plan("ascendant"), subscribable: true, monthlyCents: 1 });
  const after = (await membership.listPlans()).find(entry => entry.id === "ascendant")!; assert.deepEqual([after.subscribable, after.monthlyCents], [false, null]);
  await membership.savePlan("owner", "god", { ...plan("god"), active: false }); await assert.rejects(membership.grantMembership("owner", "friend", "god", "Not offered", null), /isn’t in use/); await membership.savePlan("owner", "god", plan("god"));
});

test("the closed Shop takes no orders, and the provider can be absent", async () => {
  await db.transaction(tx => saveSettings(tx, "owner", { "store.open": false })); await orders.addToCart("creator", guide);
  await assert.rejects(orders.checkout("creator", randomUUID(), "", 1200), /closed/); await db.transaction(tx => saveSettings(tx, "owner", { "store.open": true }));
  delete process.env.SERRIAN_PAYMENTS; assert.equal(providerById("sandbox"), null);
  await assert.rejects(orders.checkout("creator", randomUUID(), "", 1200), /aren’t set up/); process.env.SERRIAN_PAYMENTS = "sandbox";
});

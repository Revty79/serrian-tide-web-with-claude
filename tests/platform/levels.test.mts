// Player, G.O.D., Creator and Ascendant: who can give them, what they open, and what happens when they end.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createTestDatabase } from "../../tools/test-database.mjs";

process.env.DATABASE_URL = await createTestDatabase("levels");
const { db, pool } = await import("@/db");
const membership = await import("@/platform/membership/service");
const { findAccounts, saveStaffRole, assignStaffRole } = await import("@/platform/authority/accounts");
const { authorityOf } = await import("@/platform/authority/core");
const { canPublish } = await import("@/platform/store/catalog");
const { saveSettings } = await import("@/platform/authority/settings");
const { cardsOf } = await import("@/platform/community/profile");
const { setUserRoleInTransaction } = await import("@/features/authorization/user-role-service");

const run = async (text: string, values: unknown[] = []) => (await pool.query(text, values)).rows;
async function person(id: string, ...roles: string[]) {
  await run(`insert into "user" (id, name, email, username, display_username) values ($1,$1,$2,$1,$1)`, [id, id + "@example.test"]);
  for (const role of roles) await run("insert into user_role (user_id, role) values ($1,$2)", [id, role]);
}
const levelOf = async (id: string) => (await membership.membershipOf(id)).plan.id;
const roles = async (id: string) => (await run("select role::text from user_role where user_id=$1 order by role::text", [id])).map(row => row.role).join(" ");
const listed = async (id: string) => (await findAccounts({ search: id })).people.find(entry => entry.id === id)!.level;
const sells = async (id: string) => canPublish({ id, name: id, username: id, email: id, ...await authorityOf(db, id) });
const enforce = (on: boolean) => db.transaction(tx => saveSettings(tx, "owner", { "hosting.enforceLimits": on }));

before(async () => {
  await person("owner", "admin", "god", "player"); await person("admin", "admin", "player"); await person("dana", "god", "player"); await person("joe", "player"); await person("helper", "player"); await person("payer", "player");
  await run("insert into website_owner (singleton, user_id) values (true, 'owner')");
});
after(() => pool.end());

test("G.O.D. access given by hand is the G.O.D. level, with its room", async () => {
  const dana = await membership.membershipOf("dana");
  assert.equal(dana.plan.id, "god"); assert.deepEqual([dana.limits.campaigns, dana.limits.worlds], [dana.plan.campaigns, dana.plan.worlds]);
  assert.equal(await levelOf("joe"), "player"); assert.equal(await listed("dana"), "god"); assert.equal(await listed("joe"), "player");
  assert.equal((await cardsOf(["dana", "joe"])).get("dana")!.badge, "G.O.D."); assert.equal((await cardsOf(["dana", "joe"])).get("joe")!.badge, null);
});

test("the Website Owner has the highest level and no limits", async () => {
  const owner = await membership.membershipOf("owner");
  assert.equal(owner.plan.id, "ascendant"); assert.deepEqual(owner.limits, { campaigns: null, worlds: null, storage: null }); assert.equal(await sells("owner"), true); assert.equal(await listed("owner"), "ascendant");
  await assert.rejects(membership.setLevel("admin", "owner", "player"), /always has the highest/);
});

test("every level can be set, and each opens what it should", async () => {
  assert.equal(await membership.setLevel("owner", "joe", "creator"), "Creator"); assert.equal(await levelOf("joe"), "creator"); assert.equal(await listed("joe"), "creator");
  assert.equal(await roles("joe"), "god player"); assert.equal(await sells("joe"), true);
  await membership.setLevel("owner", "joe", "ascendant"); assert.equal(await levelOf("joe"), "ascendant"); assert.equal(await sells("joe"), true); assert.equal((await membership.membershipOf("joe")).limits.campaigns, null);
  await membership.setLevel("owner", "joe", "god"); assert.equal(await levelOf("joe"), "god"); assert.equal(await sells("joe"), false); assert.equal(await roles("joe"), "god player");
  await membership.setLevel("owner", "joe", "player"); assert.equal(await levelOf("joe"), "player"); assert.equal(await roles("joe"), "player");
  await membership.setLevel("owner", "joe", "none"); assert.equal(await roles("joe"), ""); assert.deepEqual((await findAccounts({ role: "none" })).people.map(entry => entry.id), ["joe"]);
  await membership.setLevel("owner", "joe", "player"); assert.equal(await roles("joe"), "player");
  assert.equal((await run("select 1 from membership_term where user_id='joe' and closed_at is null")).length, 0, "earlier levels are closed, and kept as history");
  assert.equal((await run("select 1 from admin_event where action='membership.level-set' and target_id='joe'")).length, 6);
  await assert.rejects(membership.setLevel("owner", "joe", "emperor"), /Choose a level/);
});

test("a G.O.D. raised to Creator is a G.O.D. again when that ends", async () => {
  await membership.setLevel("owner", "dana", "creator"); const [term] = await run("select id from membership_term where user_id='dana' and closed_at is null");
  await membership.endMembership("owner", term.id, "Trial over"); assert.equal(await levelOf("dana"), "god");
});

test("only the right staff can set each level", async () => {
  const role = await saveStaffRole("owner", null, { name: "Doorkeeper", description: "", permissions: ["users.read", "users.roles"] }); await assignStaffRole("owner", "helper", role, true);
  await membership.setLevel("helper", "joe", "god"); assert.equal(await levelOf("joe"), "god");
  await assert.rejects(membership.setLevel("helper", "joe", "creator"), /can’t give or take away memberships/);
  await assert.rejects(membership.setLevel("admin", "joe", "ascendant"), /Only the Website Owner/);
  await assert.rejects(membership.setLevel("helper", "admin", "none"), /an administrator’s level/); await membership.setLevel("admin", "admin", "god");
  await membership.setLevel("owner", "joe", "ascendant"); await assert.rejects(membership.setLevel("admin", "joe", "player"), /Only the Website Owner/); await assert.rejects(membership.setLevel("dana", "joe", "player"), /permission/);
  await membership.setLevel("owner", "joe", "player");
});

test("a paid level stays until it ends, and the tools stay open afterward", async () => {
  const [paid] = await run(`insert into subscription (user_id, kind, plan_id, interval, price_cents, currency, period_start, period_end, provider, provider_reference) values ('payer','plan','creator','month',999,'USD',now(),now()+interval '30 days','sandbox','s-1') returning id`);
  await run(`insert into membership_term (user_id, plan_id, source, subscription_id, ends_at, reason) values ('payer','creator','subscription',$1,now()+interval '30 days','Order 1')`, [paid.id]); await run("insert into user_role (user_id, role, included) values ('payer','god',true)");
  assert.equal(await membership.setLevel("owner", "payer", "player"), "Creator"); assert.equal(await levelOf("payer"), "creator"); assert.equal(await roles("payer"), "god player"); assert.equal((await findAccounts({ search: "payer" })).people[0].paid, "Creator");
  await assert.rejects(membership.setLevel("owner", "payer", "none"), /pays for a membership/);
  assert.equal(await membership.setLevel("owner", "payer", "ascendant"), "Ascendant"); await membership.setLevel("owner", "payer", "player");
  const later = new Date(Date.now() + 31 * 86_400_000), after = await membership.membershipOf("payer", db, later);
  assert.equal(after.plan.id, "player", "the room goes back to the free plan"); assert.equal(after.publishing, false); assert.equal(await roles("payer"), "god player", "they can still open what they made");
});

test("a gift can be taken back after its giver left, and what is left of a paid period can't", async () => {
  await person("gifted", "player");
  const term = (reason: string) => run("insert into membership_term (user_id, plan_id, source, ends_at, reason) values ('gifted','creator','complimentary',now()+interval '9 days',$1)", [reason]);
  await term("Prize"); assert.equal(await levelOf("gifted"), "creator"); assert.equal(await membership.setLevel("owner", "gifted", "player"), "Player");
  await term("Paid period before a plan change"); assert.equal(await membership.setLevel("owner", "gifted", "player"), "Creator");
});

test("a free Player can run the Campaign in their plan once memberships start", async () => {
  await enforce(false); await assert.rejects(membership.openTools("joe"), /haven’t started/);
  await enforce(true); await membership.openTools("joe"); await membership.openTools("joe");
  assert.equal(await roles("joe"), "god player"); assert.equal(await levelOf("joe"), "player"); assert.equal(await listed("joe"), "player");
  await db.transaction(tx => membership.requireRoom(tx, "joe", "campaigns")); await assert.rejects(db.transaction(tx => membership.requireRoom(tx, "joe", "campaigns", 2)), /no room/); await assert.rejects(db.transaction(tx => membership.requireRoom(tx, "joe", "worlds")), /no room/);
  await db.transaction(tx => membership.requireRoom(tx, "owner", "campaigns", 500));
  // Staff making it official turns opened tools into the G.O.D. level.
  await db.transaction(tx => setUserRoleInTransaction(tx, "owner", { targetUserId: "joe", requestedRole: "god", enabled: "true" })); assert.equal(await levelOf("joe"), "god"); await enforce(false);
});

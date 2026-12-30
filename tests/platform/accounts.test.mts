// Deleting an account must respect what this project added: Shop history stops it, personal links go with it.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { loadEnvironment } from "../../tools/lib/database.mjs";
import { createTestDatabase } from "../../tools/test-database.mjs";

process.env.DATABASE_URL = await createTestDatabase("accounts", loadEnvironment());
const { pool } = await import("@/db");
const { previewAdminAccountDeletion, permanentlyDeleteAdminAccount } = await import("@/features/lifecycle/admin-account-lifecycle-service");
const people = ["admin", "friend", "leaver", "buyer", "owner"];
const remove = (id: string) => permanentlyDeleteAdminAccount("admin", { targetUserId: id, confirmationText: confirmation.get(id), reason: "Asked to leave" });
const confirmation = new Map<string, string>();

before(async () => {
  for (const id of people) await pool.query(`insert into "user" (id, name, email, username, display_username) values ($1,$1,$2,$1,$1)`, [id, id + "@example.test"]);
  await pool.query("insert into user_role (user_id, role) values ('admin','admin'), ('owner','admin')");
  await pool.query("insert into platform.website_owner (user_id) values ('owner')");
  await pool.query("insert into platform.friendship (first_id, second_id, requested_by) values ('friend','leaver','friend')");
  await pool.query("insert into platform.member_block (user_id, blocked_id) values ('leaver','buyer')");
  await pool.query("insert into platform.admin_event (actor_id, target_id, action, reason) values ('admin','leaver','account.note','Kept history')");
  await pool.query(`insert into platform.store_order (user_id, request_id, currency, subtotal_cents, total_cents, provider) values ('buyer', gen_random_uuid(), 'USD', 500, 500, 'sandbox')`);
  for (const id of people.slice(1)) confirmation.set(id, (await previewAdminAccountDeletion("admin", id)).expectedConfirmation);
});
after(() => pool.end());

test("an account with only personal links is removed, and the history keeps its record", async () => {
  const preview = await previewAdminAccountDeletion("admin", "leaver");
  assert.equal(preview.canDelete, true);
  assert.deepEqual(preview.cleanup.map(item => item.label).sort(), ["Administrative history (kept without their name)", "Blocked members", "Friends"]);
  await remove("leaver");
  assert.equal((await pool.query("select 1 from platform.friendship")).rowCount, 0);
  assert.deepEqual((await pool.query("select target_id, reason from platform.admin_event where action='account.note'")).rows, [{ target_id: null, reason: "Kept history" }]);
  assert.equal((await pool.query(`select 1 from "user" where id in ('friend','buyer')`)).rowCount, 2);
});
test("an account with an order is kept, with a plain reason", async () => {
  assert.deepEqual((await previewAdminAccountDeletion("admin", "buyer")).blockers.map(item => [item.label, item.count]), [["Orders", 1]]);
  await assert.rejects(remove("buyer"), /blocked by retained content or history: Orders \(1\)/);
  assert.equal((await pool.query(`select 1 from "user" where id='buyer'`)).rowCount, 1);
});
test("the Website Owner can't be deleted", async () => {
  await assert.rejects(remove("owner"), /Website ownership \(1\)/);
});

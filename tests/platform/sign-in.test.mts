// Signing up, signing in and a saved recovery code, through the login library the site really uses.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { loadEnvironment } from "../../tools/lib/database.mjs";
import { createTestDatabase } from "../../tools/test-database.mjs";

process.env.DATABASE_URL = await createTestDatabase("sign_in", loadEnvironment());
process.env.BETTER_AUTH_SECRET ??= "synthetic-test-key-only-0123456789abcdef0123";
process.env.BETTER_AUTH_URL = "http://localhost:3210";
const { pool } = await import("@/db");
const { auth } = await import("@/lib/auth");
const { replacePasswordRecoveryCodes, countPasswordRecoveryCodes } = await import("@/features/authorization/password-recovery-service");
const rows = async (text: string, values: unknown[] = []) => (await pool.query(text, values)).rows;
const signIn = (password: string) => auth.api.signInUsername({ body: { username: "marisol", password } });
after(() => pool.end());

test("a new account gets its login record, the player role, and can sign in by username or email", async () => {
  const { user } = await auth.api.signUpEmail({ body: { name: "Marisol", email: "marisol@example.test", password: "First-password-1", username: "marisol" } });
  assert.deepEqual(await rows("select issuer, provider_id, user_id from account"), [{ issuer: "local:credential", provider_id: "credential", user_id: user.id }]);
  assert.deepEqual(await rows("select role from user_role where user_id=$1", [user.id]), [{ role: "player" }]);
  assert.equal((await signIn("First-password-1"))!.user.id, user.id);
  assert.equal((await auth.api.signInEmail({ body: { email: "marisol@example.test", password: "First-password-1" } })).user.id, user.id);
  await assert.rejects(signIn("Wrong-password-1"));
  await assert.rejects(auth.api.signUpEmail({ body: { name: "Another", email: "another@example.test", password: "First-password-1", username: "marisol" } }));
});

test("a saved code sets a new password once and signs out every device", async () => {
  const [{ id, user_id }] = await rows("select id, user_id from session order by created_at desc limit 1");
  const [code] = await replacePasswordRecoveryCodes(user_id, id, "First-password-1");
  const { token } = await auth.api.recoverPassword({ body: { code } });
  await auth.api.resetPassword({ body: { token, newPassword: "Second-password-2" } });
  assert.equal((await rows("select count(*)::int n from session"))[0].n, 0); assert.equal(await countPasswordRecoveryCodes(user_id), 0);
  await assert.rejects(signIn("First-password-1")); assert.equal((await signIn("Second-password-2"))!.user.id, user_id);
  await assert.rejects(auth.api.recoverPassword({ body: { code } }), /already been used/);
});

test("a suspended account can't start a session", async () => {
  await rows("update member_profile set status='suspended'");
  await assert.rejects(signIn("Second-password-2"), /suspended/);
});

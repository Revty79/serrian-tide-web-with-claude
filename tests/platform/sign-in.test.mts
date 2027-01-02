// Signing up, signing in, a saved recovery code, and links by email or from an administrator, through the login library the site really uses.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { loadEnvironment } from "../../tools/lib/database.mjs";
import { createTestDatabase } from "../../tools/test-database.mjs";

process.env.DATABASE_URL = await createTestDatabase("sign_in", loadEnvironment());
process.env.BETTER_AUTH_SECRET ??= "synthetic-test-key-only-0123456789abcdef0123";
process.env.BETTER_AUTH_URL = "http://localhost:3210";
process.env.RESEND_API_KEY = "synthetic-key"; process.env.SERRIAN_EMAIL_FROM = "Serrian Tide <noreply@example.test>";
// What would go to Resend stays here.
const mails: { to: string[]; from: string; subject: string; text: string; html: string }[] = [];
globalThis.fetch = (async (url: string, init: RequestInit) => {
  assert.equal(url, "https://api.resend.com/emails"); assert.equal(new Headers(init.headers).get("authorization"), "Bearer synthetic-key");
  mails.push(JSON.parse(String(init.body))); return Response.json({ id: "synthetic" });
}) as typeof fetch;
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

/** Asks the way a browser does, so the limits count too. */
const ask = async (email: string, visitor = "203.0.113.5") => {
  const answer = await auth.handler(new Request("http://localhost:3210/api/auth/request-password-reset", { method: "POST", body: JSON.stringify({ email }),
    headers: { "content-type": "application/json", origin: "http://localhost:3210", "x-forwarded-for": visitor, "x-forwarded-host": "somewhere-else.test" } }));
  return { status: answer.status, body: await answer.json() };
};
const arrived = async (count: number) => { for (let n = 0; n < 50 && mails.length < count; n++) await new Promise(done => setTimeout(done, 20)); assert.equal(mails.length, count); return mails.at(-1)!; };
const tokenIn = (mail: { text: string }) => { const [, address] = mail.text.match(/(http\S+)/)!, link = new URL(address); assert.equal(link.origin + link.pathname, "http://localhost:3210/reset-password"); return link.searchParams.get("token")!; };

test("a link by email gets the same answer with or without an account, works once, and signs out every device", async () => {
  const known = await ask("Marisol@example.test"), unknown = await ask("nobody@example.test");
  assert.equal(known.status, 200); assert.deepEqual(known, unknown);
  const mail = await arrived(1), token = tokenIn(mail);
  assert.deepEqual([mail.to, mail.from], [["marisol@example.test"], "Serrian Tide <noreply@example.test>"]); assert.ok(mail.html.includes(token));
  const [kept] = await rows("select identifier, expires_at > now() + interval '59 minutes' and expires_at <= now() + interval '60 minutes' as an_hour from verification");
  assert.ok(kept.an_hour); assert.ok(!kept.identifier.includes(token), "the database never holds the link");
  // An older code and an older link stop with the reset, and so does every sign-in.
  const [{ id, user_id }] = await rows("select id, user_id from session order by created_at desc limit 1"); await replacePasswordRecoveryCodes(user_id, id, "Second-password-2");
  await assert.rejects(auth.api.resetPassword({ body: { token, newPassword: "Third-password-3" } }), /invalid token/i);
  await ask("marisol@example.test"); await ask("marisol@example.test"); const [first, second] = [tokenIn(await arrived(3)), tokenIn(mails[1])];
  await auth.api.resetPassword({ body: { token: first, newPassword: "Third-password-3" } });
  for (const old of [first, second]) await assert.rejects(auth.api.resetPassword({ body: { token: old, newPassword: "Fourth-password-4" } }), /invalid token/i);
  assert.deepEqual(await rows("select (select count(*)::int from session) as sessions, (select count(*)::int from verification) as links"), [{ sessions: 0, links: 0 }]); assert.equal(await countPasswordRecoveryCodes(user_id), 0);
  await assert.rejects(signIn("Second-password-2")); assert.equal((await signIn("Third-password-3"))!.user.id, user_id);
});

test("a link ends after its hour, and asking again and again sends no more mail", async () => {
  mails.length = 0; await ask("marisol@example.test", "203.0.113.6"); const token = tokenIn(await arrived(1));
  await rows("update verification set expires_at = now() - interval '1 second'");
  await assert.rejects(auth.api.resetPassword({ body: { token, newPassword: "Fourth-password-4" } }), /invalid token/i);
  await rows("delete from verification"); mails.length = 0;
  // Three mails an hour for one account, whoever asks.
  for (let n = 1; n <= 5; n++) assert.equal((await ask("marisol@example.test", "203.0.113." + (10 + n))).status, 200);
  await new Promise(done => setTimeout(done, 300)); assert.equal(mails.length, 3); assert.equal((await rows("select count(*)::int n from verification"))[0].n, 3);
  // Five questions in a quarter of an hour for one visitor, whoever they ask about.
  const answers = []; for (let n = 1; n <= 6; n++) answers.push((await ask(`guess-${n}@example.test`, "203.0.113.20")).status);
  assert.deepEqual(answers, [200, 200, 200, 200, 200, 429]);
});

test("the site offers email only when it has both the key and the sender", async () => {
  const { sendsEmail } = await import("@/platform/email"), { RESEND_API_KEY: key, SERRIAN_EMAIL_FROM: from } = process.env; assert.ok(sendsEmail());
  process.env.RESEND_API_KEY = " "; assert.ok(!sendsEmail()); process.env.RESEND_API_KEY = key; process.env.SERRIAN_EMAIL_FROM = ""; assert.ok(!sendsEmail()); process.env.SERRIAN_EMAIL_FROM = from;
});

test("an administrator makes a link for a member, and only the Website Owner does it for staff", async () => {
  const { makePasswordLink } = await import("@/platform/authority/accounts"), ids: Record<string, string> = {};
  for (const name of ["crown", "warden", "second", "helper"]) ids[name] = (await auth.api.signUpEmail({ body: { name, email: name + "@example.test", password: "First-password-1", username: name } })).user.id;
  const { user: { id: member } } = (await signIn("Third-password-3"))!;
  for (const name of ["crown", "warden", "second"]) await rows("insert into user_role (user_id, role) values ($1, 'admin')", [ids[name]]);
  await rows("insert into website_owner (user_id) values ($1)", [ids.crown]);
  const [role] = await rows("insert into staff_role (name, description, permissions) values ('Desk', '', '{admin.enter,users.read,users.status}') returning id"); await rows("insert into staff_assignment (user_id, role_id) values ($1, $2)", [ids.helper, role.id]);
  const why = "Lost their mailbox"; mails.length = 0;
  await assert.rejects(makePasswordLink(ids.helper, member, why), /permission/); await assert.rejects(makePasswordLink(member, ids.warden, why), /permission/);
  await assert.rejects(makePasswordLink(ids.warden, member, " "), /reason/); await assert.rejects(makePasswordLink(ids.warden, ids.warden, why), /your own password/);
  for (const staff of [ids.second, ids.helper]) await assert.rejects(makePasswordLink(ids.warden, staff, why), /Only the Website Owner/);
  await assert.rejects(makePasswordLink(ids.warden, ids.crown, why), /Nobody/); assert.ok(await makePasswordLink(ids.crown, ids.second, why));
  const older = await makePasswordLink(ids.warden, member, why), link = await makePasswordLink(ids.warden, member, why), token = new URL(link).searchParams.get("token")!;
  // The account hears about it at its own address, without the link.
  const told = (await arrived(3)).text; assert.ok(told.includes("an administrator made a link") && !told.includes("token="));
  assert.deepEqual(await rows("select action, actor_id, reason, previous, resulting from admin_event where target_id=$1", [member]), Array(2).fill({ action: "account.password-link", actor_id: ids.warden, reason: why, previous: null, resulting: null }));
  await assert.rejects(auth.api.resetPassword({ body: { token: new URL(older).searchParams.get("token")!, newPassword: "Fourth-password-4" } }), /invalid token/i);
  await auth.api.resetPassword({ body: { token, newPassword: "Fourth-password-4" } }); await assert.rejects(signIn("Third-password-3")); assert.equal((await signIn("Fourth-password-4"))!.user.id, member);
});

test("a suspended account can't start a session", async () => {
  await rows("update member_profile set status='suspended'");
  await assert.rejects(signIn("Fourth-password-4"), /suspended/);
});

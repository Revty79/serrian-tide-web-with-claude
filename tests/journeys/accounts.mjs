import { randomBytes } from "node:crypto";
import { loadEnvironment, openWritable, TEST_PREFIX, withDatabase } from "../../tools/lib/database.mjs";

export const testPool = () => openWritable(
  withDatabase(loadEnvironment(), TEST_PREFIX + (process.env.SERRIAN_TEST_DATABASE ?? "journey")), { testOnly: true });

/** Register through the real form, exactly as a new visitor would. */
export async function register(page, name) {
  const username = (name + randomBytes(3).toString("hex")).toLowerCase();
  const account = { name, username, email: username + "@example.test", password: "Synthetic-" + randomBytes(6).toString("hex") };
  await page.goto("/register");
  await page.waitForLoadState("networkidle");
  for (const field of ["name", "username", "email", "password"]) await page.fill("#" + field, account[field]);
  await page.fill("#confirmPassword", account.password);
  const submit = async () => (await Promise.all([page.waitForResponse(/\/api\/auth\/sign-up/), page.locator("form[method=post] button[type=submit]").click()]))[0];
  // Sign-ups are limited to a few at a time from one address. Wait, then try again as a person would.
  // Only that refusal is expected, and only here: the same answer anywhere later still counts as a fault.
  const before = page.problems.length;
  if ((await submit()).status() === 429) { await page.waitForTimeout(11_000); await submit(); }
  await page.waitForURL(url => !/register|login/.test(url.pathname), { timeout: 60000 });
  page.problems.splice(before, Infinity, ...page.problems.slice(before).filter(text => !/status of 429/.test(text)));
  return account;
}

export async function signIn(page, username, password) {
  await page.goto("/login");
  await page.fill("#username", username); await page.fill("#password", password);
  await page.locator("form[method=post] button[type=submit]").click();
  await page.waitForURL(/\/access/);
}

export async function grantRoles(pool, username, roles) {
  for (const role of roles) {
    await pool.query(`insert into user_role (user_id, role) select id, $2 from "user" where username = $1 on conflict do nothing`, [username, role]);
  }
}

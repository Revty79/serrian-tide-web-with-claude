// A member looks after their own account: name, portrait, motion, password and other devices. A friend sees the result. A forgotten password comes back by email.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import sharp from "sharp";
import { register, testPool } from "./accounts.mjs";
import { launch, shot, visitor } from "./browser.mjs";

const browser = await launch(), pool = await testPool(), problems = [];
const person = async () => { const found = await visitor(browser); problems.push(found.problems); return found.page; };
const signIn = async (page, account, password) => {
  await page.goto("/login"); await page.getByLabel("Username or Email").fill(account.username); await page.locator("#password").fill(password);
  await page.getByRole("button", { name: "Enter", exact: true }).click();
};
try {
  const home = await person(), account = await register(home, "Isolde");
  const away = await person(); await signIn(away, account, account.password); await away.waitForURL(/\/access/);

  await home.goto("/profile"); await home.getByRole("link", { name: "Open Account Settings" }).click();
  await home.getByRole("heading", { name: "Account Settings", level: 1 }).waitFor();
  await home.getByText("You’re signed in on 2 devices or browsers.").waitFor();
  await home.getByLabel(/^Display Name/).fill("Isolde of the Lantern");
  await home.getByLabel("Bio").fill("Plays rangers. Free on Sundays.");
  await home.getByRole("button", { name: "Save profile" }).click();
  await home.getByText("Your profile is saved.").waitFor();

  await home.getByLabel("Choose a picture").setInputFiles({ name: "me.png", mimeType: "image/png", buffer: await sharp("public/icon.png").png().toBuffer().catch(() => sharp({ create: { width: 640, height: 480, channels: 3, background: { r: 90, g: 60, b: 130 } } }).png().toBuffer()) });
  await home.getByText("me.png was added.").waitFor();
  await home.getByRole("button", { name: "Remove portrait" }).waitFor();
  await home.getByLabel("Choose a picture").setInputFiles({ name: "not.png", mimeType: "image/png", buffer: Buffer.from("hello") });
  await home.getByText("That picture couldn’t be read.", { exact: false }).waitFor();

  await home.getByLabel(/Less motion everywhere/).check(); await home.getByRole("button", { name: "Save motion" }).click();
  await home.locator("html[data-motion=less]").waitFor();
  await shot(home, "account-settings", { fullPage: true });
  await home.goto("/access");
  assert.equal(await home.evaluate(() => document.getAnimations().filter(one => one.playState === "running").length), 0);

  await home.goto("/profile/settings");
  const next = "Synthetic-changed-1";
  const change = async (current, again) => { await home.getByLabel("Current password", { exact: true }).fill(current); await home.getByLabel("New password", { exact: true }).fill(next); await home.getByLabel("New password again", { exact: true }).fill(again); await home.getByRole("button", { name: "Change password" }).click(); };
  await change(account.password, "Something-else-1"); await home.getByText("The two new passwords are different.").waitFor();
  await change("Wrong-password-1", next); await home.getByText("Your current password isn’t right.").waitFor();
  await change(account.password, next); await home.getByText("Your password is changed.").waitFor();
  await home.getByText("You’re only signed in here.").waitFor();
  await away.goto("/access"); await away.waitForURL(/\/login/);
  await signIn(away, account, account.password); await away.getByRole("alert").first().waitFor();
  assert.match(away.url(), /\/login/);
  await signIn(away, account, next); await away.waitForURL(/\/access/);
  await away.locator("html[data-motion=less]").waitFor();

  const friend = await person(); await register(friend, "Perrin");
  await friend.goto("/commons/people?find=" + account.username);
  await friend.getByRole("complementary", { name: "People and privacy" }).getByRole("button", { name: new RegExp(account.username) }).click(); await friend.getByText("Plays rangers. Free on Sundays.").waitFor();
  assert.equal((await friend.request.get(`/api/members/${(await pool.query(`select id from "user" where username=$1`, [account.username])).rows[0].id}/portrait`)).headers()["content-type"], "image/webp");
  await shot(friend, "account-friend-view");
  const guest = await person();
  assert.equal((await guest.request.get("/api/members/anyone/portrait")).status(), 401);
  // Whoever forgot their password gets a link by email. It signs out every device and works once.
  const address = (await pool.query(`select email from "user" where username=$1`, [account.username])).rows[0].email, mails = () => readFileSync(".local/test-storage/mail.jsonl", "utf8").trim().split("\n").map(line => JSON.parse(line));
  const ask = async email => { await guest.getByLabel("Email of your account", { exact: true }).fill(email); await guest.getByRole("button", { name: "Email me a link" }).click(); await guest.getByText("If an account uses this address, a link is on its way.").waitFor(); };
  await guest.goto("/login"); await guest.getByRole("link", { name: "Forgot your password?" }).click(); await guest.getByLabel("Recovery code", { exact: true }).waitFor();
  await ask("nobody-here@example.test"); await ask(address); await shot(guest, "forgot-password");
  const [mail, ...others] = mails().filter(({ to }) => [address, "nobody-here@example.test"].includes(to[0])); assert.deepEqual([mail.to, others.length], [[address], 0]); const link = mail.text.match(/http\S+/)[0];
  const choose = async password => { await guest.goto(link); await guest.getByLabel("New password", { exact: true }).fill(password); await guest.getByLabel("Confirm new password", { exact: true }).fill(password); await guest.getByRole("button", { name: "Reset password" }).click(); };
  await choose("Synthetic-changed-2"); await guest.getByText("Your password has been reset.").waitFor();
  // More than three sign-ins within ten seconds have to wait.
  await away.goto("/access"); await away.waitForURL(/\/login/); await away.waitForTimeout(11_000); await signIn(away, account, "Synthetic-changed-2"); await away.waitForURL(/\/access/);
  await choose("Synthetic-changed-3"); await guest.getByText("has already been used").waitFor();
  // Refusals this journey asks for: a wrong password, an unreadable picture and a used link.
  assert.deepEqual(problems.flat().filter(text => !/status of (400|401)/.test(text)), []);
  console.log("Account journey passed.");
} catch (error) { console.error(error, problems.flat()); process.exitCode = 1; } finally { await browser.close(); await pool.end(); }

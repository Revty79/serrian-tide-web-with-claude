// What members can change about themselves, and who sees it.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import sharp from "sharp";
import { loadEnvironment } from "../../tools/lib/database.mjs";
import { createTestDatabase } from "../../tools/test-database.mjs";

process.env.DATABASE_URL = await createTestDatabase("profile", loadEnvironment());
const { pool } = await import("@/db");
const profile = await import("@/platform/community/profile"), community = await import("@/platform/community/service");
const run = (text: string, values: unknown[] = []) => pool.query(text, values);

before(async () => {
  for (const id of ["ada", "ben", "cy"]) await run(`insert into "user" (id, name, email, username, display_username) values ($1,$1,$2,$1,$1)`, [id, id + "@example.test"]);
});
after(() => pool.end());

test("a name and bio are cleaned, limited and saved", async () => {
  await profile.saveProfile("ada", { name: "  Ada of the Reef ", bio: " Runs on Fridays. ", showBadge: true });
  assert.equal((await run(`select name from "user" where id='ada'`)).rows[0].name, "Ada of the Reef");
  assert.equal((await profile.profileOf("ada")).bio, "Runs on Fridays.");
  await assert.rejects(profile.saveProfile("ada", { name: "   ", bio: "", showBadge: true }), /Enter your name/);
  await assert.rejects(profile.saveProfile("ada", { name: "a\u202Eb", bio: "", showBadge: true }), /can’t be shown/);
  await assert.rejects(profile.saveProfile("ada", { name: "Ada", bio: "x".repeat(501), showBadge: true }), /500 characters/);
  assert.equal((await profile.profileOf("ada")).bio, "Runs on Fridays.");
});

test("a portrait is redrawn small, replaced and removed", async () => {
  const large = await sharp({ create: { width: 1200, height: 700, channels: 3, background: "#456" } }).withExif({ IFD0: { Copyright: "private note" } }).jpeg().toBuffer();
  await profile.savePortrait("ada", large);
  const image = (await profile.readPortrait("ada", "ada"))!, facts = await sharp(image).metadata();
  assert.deepEqual([facts.format, facts.width, facts.height, facts.exif], ["webp", 320, 320, undefined]);
  await assert.rejects(profile.savePortrait("ada", Buffer.from("<svg onload=alert(1)>")), /couldn’t be read/);
  await assert.rejects(profile.savePortrait("ada", Buffer.alloc(0)), /smaller than 8 MB/);
  assert.ok(await profile.readPortrait("ben", "ada"));
  await community.blockMember("ada", "ben");
  assert.equal(await profile.readPortrait("ben", "ada"), null);
  assert.equal(await profile.readPortrait("ada", "ben"), null);
  await profile.removePortrait("ada");
  assert.equal(await profile.readPortrait("cy", "ada"), null);
});

test("a badge shows the highest current membership, unless it is hidden", async () => {
  await run(`insert into platform.membership_term (user_id, plan_id, source, reason) values ('cy','god','lifetime','Test'),('cy','creator','lifetime','Test')`);
  assert.equal((await profile.cardsOf(["cy", "ada"])).get("cy")!.badge, "Creator");
  assert.equal((await profile.cardsOf(["cy", "ada"])).get("ada")!.badge, null);
  await profile.saveProfile("cy", { name: "Cy", bio: "", showBadge: false });
  assert.equal((await profile.cardsOf(["cy"])).get("cy")!.badge, null);
});

test("motion choices are kept, and signing out other devices spares this one", async () => {
  assert.equal(await profile.motionOf("ben"), "device");
  for (const choice of ["still", "less", "device"]) { await profile.saveMotion("ben", choice); assert.equal(await profile.motionOf("ben"), choice); }
  await assert.rejects(profile.saveMotion("ben", "fast"), /how much the site moves/);
  for (const id of ["here", "phone", "tablet"]) await run(`insert into session (id, token, user_id, expires_at, updated_at) values ($1,$1,'ben',now()+interval '1 day',now())`, [id]);
  assert.equal((await profile.profileOf("ben")).devices, 3);
  assert.equal(await profile.signOutOthers("ben", "here"), 2);
  assert.deepEqual((await run(`select id from session where user_id='ben'`)).rows.map(row => row.id), ["here"]);
});

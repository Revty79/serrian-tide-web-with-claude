// Bringing only some of the original's records: what comes along, who owns it, and what stays out for good.
import assert from "node:assert/strict";
import path from "node:path";
import { copyFileSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { after, before, test } from "node:test";
import { TEST_PREFIX, databaseExists, dropTestDatabase, loadEnvironment, openWritable, root, withMaintenance } from "../../tools/lib/database.mjs";
import { createTestDatabase } from "../../tools/test-database.mjs";
import { makeOriginal } from "../fixtures/original-site.mjs";

const real = loadEnvironment();
const originUrl = await createTestDatabase("xfer_origin", real), siteUrl = await createTestDatabase("xfer_site", real);
process.env.DATABASE_URL = siteUrl; // The engine now treats the disposable site as the website.
process.env.SERRIAN_TRANSFER_ROOT = ".local/test-storage/choosing"; // Its own import folder, never the one someone uses.
const engine = await import("../../tools/lib/transfer.mjs"), { listChoices, markPresent, reviewChoices } = await import("../../tools/lib/choose.mjs");
const file = path.join(root, ".local/test-storage/chosen.dump");
const password = text => "0123456789abcdef0123456789abcdef:" + text.repeat(64);

const query = async (url, text, values) => { const pool = await openWritable(url, { testOnly: true }); try { return (await pool.query(text, values)).rows; } finally { await pool.end(); } };
const names = async (url, table) => (await query(url, `select name from ${table} order by name`)).map(row => row.name);
const inside = async (url, work) => { const pool = await openWritable(url, { testOnly: true }), client = await pool.connect(); try { return await work(client); } finally { client.release(); await pool.end(); } };
const capture = async () => { await engine.backupDatabase(originUrl, file); return engine.prepareSource({ file }); };
async function person(url, id, username, secret, role) {
  await query(url, `insert into "user" (id, name, email, username, display_username) values ($1,$2,$3,$4,$2)`, [id, username, username.toLowerCase() + "@example.test", username.toLowerCase()]);
  await query(url, "insert into account (id, issuer, account_id, provider_id, user_id, password, updated_at) values ($1,'local:credential',$1,'credential',$1,$2,now())", [id, password(secret)]);
  await query(url, "insert into user_role (user_id, role) values ($1,$2)", [id, role]);
}
let keys;
const key = (area, name) => keys.find(entry => entry.id === area).records.find(record => record.name === name).key;

before(async () => {
  await inside(originUrl, makeOriginal);
  await person(originUrl, "origin-owner", "Brannan", "ab", "god");
  await person(originUrl, "origin-player", "Kaden", "ab", "god");
  await query(originUrl, "insert into skill (name, created_by_user_id) values ('Tidecalling','origin-player'),('Unneeded','origin-owner')");
  await query(originUrl, "insert into races (name, created_by_user_id) values ('Harborfolk','origin-player'),('Hillfolk','origin-player')");
  await query(originUrl, "insert into race_skill_links (race_id, skill_id, link_type) select r.id, s.id, 'related' from races r, skill s where r.name='Harborfolk' and s.name='Tidecalling'");
  await query(originUrl, `insert into campaign (name, attribute_points, skill_points, max_starting_skill, points_to_unlock_next_tier, max_points_in_skill, starting_credit_amount, currency_system, fate_point_method, created_by_user_id)
    values ('Long Voyage',1,1,1,1,1,1,(enum_range(null::campaign_currency_system))[1],(enum_range(null::campaign_fate_point_method))[1],'origin-player')`);
  await query(originUrl, "insert into campaign_allowed_race (campaign_id, race_id) select c.id, r.id from campaign c, races r where r.name='Hillfolk'");

  // The same person already has an account here, with another password. A second account exists only here.
  await person(siteUrl, "site-owner", "Brannan", "cd", "admin");
  await person(siteUrl, "site-player", "Rachael", "cd", "player");
  await query(siteUrl, "insert into website_owner (user_id) values ('site-owner')");
  await query(siteUrl, "insert into session (id, expires_at, token, updated_at, user_id) values ('open', now()+interval '1 day','open-token',now(),'site-owner')");
  await query(siteUrl, "insert into skill (name, created_by_user_id) values ('Made Here First','site-owner')");
});
after(async () => {
  const all = await withMaintenance(real, async client => (await client.query("select datname from pg_database where datname like $1", [TEST_PREFIX.replaceAll("_", "\\_") + "%"])).rows.map(row => row.datname));
  for (const name of all) if (/_test_(xfer|t_(source|spare|previous|undone|restored))(_|$)/.test(name)) await dropTestDatabase(real, name);
  rmSync(file, { force: true }); rmSync(path.join(root, ".local/test-storage/choosing"), { recursive: true, force: true });
});

test("a review shows what a choice needs without changing anything", async () => {
  const source = await capture();
  await inside(source.url, async client => {
    keys = await listChoices(client);
    const review = Object.fromEntries((await reviewChoices(client, { races: [key("races", "Harborfolk")] })).map(area => [area.id, area]));
    assert.equal(review.races.chosen, 1);
    assert.ok(review.skill.examples.some(example => example.name === "Tidecalling" && example.because === "Harborfolk"));
    assert.equal(review.campaign.along + review.campaign.chosen, 0);
    assert.equal((await client.query("select count(*)::int as n from campaign")).rows[0].n, 1);
  });
  assert.equal((await engine.preparedCopy(file))?.url, source.url, "the checked copy can be used again");
});

test("the first choice starts the site from those records and keeps its accounts, access and sign-ins", async () => {
  const picks = { races: [key("races", "Harborfolk")] };
  await assert.rejects(engine.bringChosen(await capture(), {}, {}), /Choose something/);
  await assert.rejects(engine.bringChosen(await capture(), picks, { actor: "site-owner", log() {} }), /1 library records/);
  assert.ok((await names(siteUrl, "skill")).includes("Made Here First"), "a refused transfer leaves the site alone");
  const report = await engine.bringChosen(await capture(), picks, { actor: "site-owner", leaveBehind: true, log() {} });
  assert.deepEqual(await names(siteUrl, "races"), ["Harborfolk"]);
  const skills = await names(siteUrl, "skill");
  assert.ok(skills.includes("Tidecalling") && !skills.includes("Unneeded") && !skills.includes("Made Here First"), skills.join());
  assert.deepEqual(await names(siteUrl, "campaign"), []);
  assert.deepEqual(await query(siteUrl, `select id, username from "user" order by id`), [{ id: "origin-owner", username: "brannan" }, { id: "site-player", username: "rachael" }]);
  assert.equal((await query(siteUrl, "select password from account where user_id='origin-owner'"))[0].password, password("cd"), "this site's password keeps working");
  assert.deepEqual((await query(siteUrl, "select role::text from user_role where user_id='origin-owner' order by 1")).map(row => row.role), ["admin", "god"]);
  assert.equal((await query(siteUrl, "select user_id from website_owner"))[0].user_id, "origin-owner");
  assert.deepEqual(await query(siteUrl, "select id, user_id from session"), [{ id: "open", user_id: "origin-owner" }]);
  assert.equal((await query(siteUrl, "select created_by_user_id as id from races"))[0].id, "origin-owner", "a library record never belongs to someone who isn't here");
  assert.equal(report.leftOut.Races, keys.find(area => area.id === "races").records.length - 1);
  assert.equal(await engine.preparedCopy(file), null, "a copy with records taken out is never chosen from again");
});

test("bringing in changes leaves out what someone left out", async () => {
  const report = await engine.updateFrom(await capture(), { actor: "origin-owner" });
  assert.deepEqual([report.added, report.changed, report.conflicts], [0, 0, 0]);
  await query(originUrl, "insert into skill (name, created_by_user_id) values ('Written Later','origin-owner')");
  await engine.updateFrom(await capture(), { actor: "origin-owner" });
  const skills = await names(siteUrl, "skill");
  assert.ok(skills.includes("Written Later") && !skills.includes("Unneeded"), "new work arrives, left-out work doesn't");
});

let later;
test("a later choice adds a Campaign with its people and keeps edits made here", async () => {
  await query(siteUrl, "update races set physical_description='Edited here' where name='Harborfolk'");
  const source = await capture(), areas = await inside(source.url, listChoices), pool = await openWritable(siteUrl, { testOnly: true });
  try { await markPresent(pool, areas); } finally { await pool.end(); }
  const marks = Object.fromEntries(areas.find(area => area.id === "races").records.map(record => [record.name, !!record.here]));
  assert.ok(marks.Harborfolk && !marks.Hillfolk);
  later = await engine.bringChosen(source, { campaign: [key("campaign", "Long Voyage")], races: [key("races", "Harborfolk")] }, { actor: "origin-owner", log() {} });
  assert.deepEqual(await names(siteUrl, "campaign"), ["Long Voyage"]);
  assert.deepEqual(await names(siteUrl, "races"), ["Harborfolk", "Hillfolk"]);
  assert.equal((await query(siteUrl, "select physical_description as text from races where name='Harborfolk'"))[0].text, "Edited here");
  assert.deepEqual((await query(siteUrl, `select username from "user" order by 1`)).map(row => row.username), ["brannan", "kaden", "rachael"]);
  assert.equal((await query(siteUrl, "select password from account where user_id='origin-player'"))[0].password, password("ab"), "people who come along keep their own password");
  assert.ok(!(await names(siteUrl, "skill")).includes("Unneeded"));
});

test("undo takes back only the latest choice, then the first", async () => {
  await engine.undo(later.id);
  assert.deepEqual(await names(siteUrl, "campaign"), []);
  assert.deepEqual(await names(siteUrl, "races"), ["Harborfolk"]);
  for (let left = 5; left--;) {
    const [run] = await query(siteUrl, "select id from transfer_run where status='completed' order by started_at desc limit 1");
    if (!run) break;
    await engine.undo(run.id);
  }
  assert.ok((await names(siteUrl, "skill")).includes("Made Here First"), "everything from before the first transfer is back");
  assert.equal((await query(siteUrl, "select user_id from website_owner"))[0].user_id, "site-owner");
});

test("removing a backup takes along what was read from it, and nothing else", async () => {
  // Owner's words: "we need a way to gete rid of a backup if we want to the ones we load into the migraton ceenter".
  await capture(); mkdirSync(engine.importFolder, { recursive: true }); mkdirSync(path.dirname(engine.checkFile), { recursive: true });
  const [first, second] = ["first.dump", "second.dump"].map(name => path.join(engine.importFolder, name)), before = await names(siteUrl, "skill");
  copyFileSync(file, first); writeFileSync(second, "PGDMP another"); writeFileSync(engine.checkFile, JSON.stringify({ source: "first.dump" }));
  const copy = await engine.preparedCopy(first); assert.ok(copy);
  await engine.removeBackup("second.dump");
  assert.deepEqual([existsSync(second), existsSync(first), existsSync(engine.checkFile), await databaseExists(real, copy.name)], [false, true, true, true]);
  await assert.rejects(engine.removeBackup("second.dump"), /isn’t here any more/);
  await engine.removeBackup("first.dump");
  assert.deepEqual([existsSync(first), existsSync(engine.checkFile), await databaseExists(real, copy.name)], [false, false, false]);
  await engine.removeBackup("../chosen.dump").then(() => assert.fail(), error => assert.match(error.message, /isn’t here any more/)); assert.ok(existsSync(file)); // Only ever a file of that folder.
  assert.deepEqual(await names(siteUrl, "skill"), before);
});

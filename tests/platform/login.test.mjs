// The site's own database login is usually an ordinary one, not the login that is in charge of PostgreSQL.
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { after, before, test } from "node:test";
import pg from "pg";
import { TEST_PREFIX, createDatabase, databaseExists, dropTestDatabase, loadEnvironment, withDatabase, withMaintenance } from "../../tools/lib/database.mjs";
import { swapIntoPlace } from "../../tools/lib/transfer.mjs";

const chief = loadEnvironment(), role = "serrian_test_ordinary", password = randomBytes(18).toString("hex");
const [live, incoming, previous] = ["login_live", "login_incoming", "login_previous"].map(name => TEST_PREFIX + name);
const ordinary = new URL(chief); ordinary.username = role; ordinary.password = password;
const inCharge = await withMaintenance(chief, async client => (await client.query("select rolsuper from pg_roles where rolname=current_user")).rows[0].rolsuper);
const options = { skip: !inCharge && "Making a second login needs the one in charge of PostgreSQL." };
const connect = async (url, name, program) => { const client = new pg.Client({ connectionString: withDatabase(url, name), application_name: program }); client.on("error", () => {}); await client.connect(); return client; };
async function clear() {
  if (!inCharge) return;
  for (const name of [live, incoming, previous]) await dropTestDatabase(chief, name);
  await withMaintenance(chief, client => client.query(`drop role if exists ${role}`));
}
before(async () => { await clear(); if (inCharge) await withMaintenance(chief, client => client.query(`create role ${role} login password '${password}'`)); });
after(clear);

test("a login that may not create databases is told which switch to turn on", options, async () => {
  await assert.rejects(createDatabase(ordinary.toString(), live), error => error.message.includes(`right-click ${role}`) && /Create databases\?/.test(error.message) && /Nothing was changed/.test(error.message));
  await withMaintenance(chief, client => client.query(`alter role ${role} createdb`));
  for (const name of [live, incoming]) await createDatabase(ordinary.toString(), name);
});

test("an ordinary login switches databases, and names the program that is in the way", options, async () => {
  const pgAdmin = await connect(chief, live, "pgAdmin 4"), own = await connect(ordinary.toString(), live, "the site");
  const swap = () => withMaintenance(ordinary.toString(), client => swapIntoPlace(client, live, incoming, previous));
  await assert.rejects(swap(), /pgAdmin 4 is connected to .*login_live.*Disconnect from database/);
  assert.equal(await databaseExists(chief, incoming), true, "nothing moved");
  assert.equal((await own.query("select 1 as ok")).rows[0].ok, 1, "the site keeps its own connection");
  await pgAdmin.end();
  await swap();
  assert.deepEqual([await databaseExists(chief, live), await databaseExists(chief, incoming), await databaseExists(chief, previous)], [true, false, true]);
  await own.end().catch(() => {});
  await dropTestDatabase(ordinary.toString(), previous);
  assert.equal(await databaseExists(chief, previous), false);
});

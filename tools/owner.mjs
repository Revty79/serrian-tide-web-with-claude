// npm run owner -- <username>   Choose the Website Owner, who can then open every part of the site. Needs access to the server, so it
// works when nobody can sign in as an administrator, and when several accounts are administrators.
import { loadEnvironment, openWritable } from "./lib/database.mjs";

const username = process.argv[2]?.replace(/^@/, "").toLowerCase();
if (!username) { console.error("Usage: npm run owner -- <username>"); process.exit(1); }
const pool = await openWritable(loadEnvironment()), client = await pool.connect();
try {
  await client.query("begin");
  await client.query("select pg_advisory_xact_lock(19372026, 1)");
  const { rows: [person] } = await client.query(`select id, name from public."user" where username = $1`, [username]);
  if (!person) throw new Error(`No account is named ${username}. Register it on the website first.`);
  const { rows: [before] } = await client.query("select user_id from platform.website_owner");
  await client.query("insert into public.user_role (user_id, role) select $1, role from unnest(array['player','god','admin']::public.serrian_role[]) role on conflict do nothing", [person.id]);
  await client.query("insert into platform.website_owner (singleton, user_id) values (true,$1) on conflict (singleton) do update set user_id=excluded.user_id, assigned_at=now()", [person.id]);
  await client.query("insert into platform.admin_event (target_id, action, subject, reason, previous) values ($1,'owner.set-on-server',$2,'Set with npm run owner',$3)", [person.id, person.name, before ? JSON.stringify(before) : null]);
  await client.query("commit");
  console.log(`${person.name} (${username}) is now the Website Owner, with Player, G.O.D. and administrator access.`);
} catch (error) {
  await client.query("rollback");
  console.error(error.message);
  process.exitCode = 1;
} finally { client.release(); await pool.end(); }

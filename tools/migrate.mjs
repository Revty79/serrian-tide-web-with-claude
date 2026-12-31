// npm run db:migrate   Bring the site's database up to this release
// npm run db:check     Say what that would do, and change nothing
import { databaseNameOf, loadEnvironment, openWritable, withMaintenance, workName } from "./lib/database.mjs";
import { inspectDatabase, updateDatabase } from "./lib/migrations.mjs";
import { startOwnPostgres } from "./lib/own-postgres.mjs";
import { rebuildInto } from "./lib/rebuild.mjs";
import { exclusively, stamp, swapIntoPlace } from "./lib/transfer.mjs";

const base = loadEnvironment(), name = databaseNameOf(base);

/** Until December 2026 this site's database had two parts. Fill a new one from it, then trade places. */
async function joinParts() {
  const fresh = workName(base, "joined", stamp(17)), previous = workName(base, "previous", stamp(17));
  const readOnly = (database, on) => withMaintenance(base, client => client.query(`alter database "${database}" ${on ? "set default_transaction_read_only = on" : "reset default_transaction_read_only"}`));
  let current = name;
  await exclusively(base, async maintenance => {
    // Nobody may save anything between the copy and the switch.
    await readOnly(name, true);
    try {
      await maintenance.query("select pg_terminate_backend(pid) from pg_stat_activity where datname=$1", [name]);
      const done = await rebuildInto(base, fresh, base);
      await swapIntoPlace(maintenance, name, fresh, previous);
      current = previous;
      console.log(`${done.records.toLocaleString("en-US")} records moved into one database and checked one by one.`);
      for (const { table, column, records } of done.left) console.log(`  No longer used: ${records} in ${table}${column ? "." + column : ""}`);
      console.log(`The database from before is kept as ${previous}.`);
    } finally { await readOnly(current, false); }
  });
}

try {
  await startOwnPostgres(base);
  const pool = await openWritable(base);
  let state;
  try {
    state = await inspectDatabase(pool);
    console.log(`Database: ${name}, ${state.twoParts ? "in its older two-part layout" : `${state.applied} of ${state.total} changes`}`);
    if (state.problems.length && !state.twoParts) throw new Error(state.problems.join("\n") + "\nNothing was changed.");
    for (const tag of state.twoParts ? [] : state.pending) console.log("  waiting: " + tag);
    if (process.argv.includes("--check")) { if (state.twoParts || state.pending.length) console.log("Run npm run backup, then npm run db:migrate."); state = null; }
    else if (!state.twoParts && state.pending.length) { await updateDatabase(pool); console.log("The changes are in."); }
    else if (!state.twoParts) console.log("Everything is up to date.");
  } finally { await pool.end(); }
  if (state?.twoParts) await joinParts();
} catch (error) {
  console.error(error.message);
  if (error.cause) console.error("Reason: " + error.cause.message);
  process.exitCode = 1;
}

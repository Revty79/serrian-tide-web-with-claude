// npm run db:migrate            apply pending migrations to serrian_tide_claude
// npm run db:migrate -- --check show what would be applied and change nothing
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import path from "node:path";
import { loadEnvironment, openWritable, root } from "./lib/database.mjs";
import { compareLedger, readJournal, readLedger } from "./lib/ledger.mjs";

const check = process.argv.includes("--check");
const pool = await openWritable(loadEnvironment());
try {
  const { rows } = await pool.query("select current_database() as name");
  const comparison = compareLedger(readJournal(), await readLedger(pool));
  console.log(`Database: ${rows[0].name}`);
  console.log(`Applied: ${comparison.applied} of ${comparison.total}`);
  if (comparison.problems.length) {
    for (const problem of comparison.problems) console.error("  " + problem);
    throw new Error("The migration history does not match this release. Nothing was applied.");
  }
  if (!comparison.pending.length) console.log("No pending migrations.");
  else if (check) for (const tag of comparison.pending) console.log("  pending " + tag);
  else {
    const started = Date.now();
    await migrate(drizzle(pool), { migrationsFolder: path.join(root, "drizzle") });
    const after = compareLedger(readJournal(), await readLedger(pool));
    if (after.pending.length || after.problems.length) throw new Error("Migrations finished but the history is incomplete.");
    console.log(`Applied ${comparison.pending.length} migrations in ${((Date.now() - started) / 1000).toFixed(1)}s.`);
  }
} catch (error) {
  console.error(error.message);
  if (error.cause) console.error("Cause: " + error.cause.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}

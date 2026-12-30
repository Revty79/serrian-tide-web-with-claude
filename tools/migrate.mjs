// npm run db:migrate   apply pending migrations to serrian_tide_claude
// npm run db:check     show what would be applied and change nothing
import { loadEnvironment, openWritable } from "./lib/database.mjs";
import { applyTracks, inspectTracks } from "./lib/migrations.mjs";
import { startOwnPostgres } from "./lib/own-postgres.mjs";

await startOwnPostgres(loadEnvironment());
const pool = await openWritable(loadEnvironment());
try {
  const { rows } = await pool.query("select current_database() as name");
  console.log(`Database: ${rows[0].name}`);
  const before = await inspectTracks(pool);
  for (const track of before) {
    console.log(`${track.name}: ${track.applied} of ${track.total} applied`);
    for (const problem of track.problems) console.error("  problem: " + problem);
    if (track.pending.length <= 12) for (const tag of track.pending) console.log("  pending: " + tag);
    else console.log(`  pending: ${track.pending.length} migrations`);
  }
  if (before.some(track => track.problems.length)) throw new Error("The recorded history does not match this release. Nothing was applied.");
  const pending = before.reduce((sum, track) => sum + track.pending.length, 0);
  if (!pending) console.log("Everything is up to date.");
  else if (process.argv.includes("--check")) console.log(`${pending} pending. Run npm run db:migrate to apply them.`);
  else {
    const started = Date.now();
    await applyTracks(pool);
    console.log(`Applied ${pending} migrations in ${((Date.now() - started) / 1000).toFixed(1)}s.`);
  }
} catch (error) {
  console.error(error.message);
  if (error.cause) console.error("Cause: " + error.cause.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}

// npm run dev:test   A separate site on port 3210 with its own disposable
// database and build folder. Journeys run here, never against real accounts.
// Add --keep to reuse the database, and --production to run the last npm run build (much less memory).
import { spawn } from "node:child_process";
import path from "node:path";
import { databaseExists, loadEnvironment, root, TEST_PREFIX, withDatabase } from "./lib/database.mjs";
import { startOwnPostgres } from "./lib/own-postgres.mjs";
import { currentBuild } from "./lib/site.mjs";
import { createTestDatabase } from "./test-database.mjs";

const base = loadEnvironment();
await startOwnPostgres(base);
const suffix = process.env.SERRIAN_TEST_DATABASE ?? "journey";
const keep = process.argv.includes("--keep") && await databaseExists(base, TEST_PREFIX + suffix);
const url = keep ? withDatabase(base, TEST_PREFIX + suffix) : await createTestDatabase(suffix, base);
const port = process.env.SERRIAN_TEST_PORT ?? "3210";
const mode = process.argv.includes("--production") ? "start" : "dev", folder = mode === "start" ? currentBuild() : null;
if (mode === "start" && !folder) { console.error("Nothing is built yet. Run npm run build first."); process.exit(1); }
console.log(`Test site on http://localhost:${port}, database ${TEST_PREFIX + suffix}`);
const child = spawn(process.execPath,
  [path.join(root, "node_modules/next/dist/bin/next"), mode, "-p", port, "-H", "127.0.0.1"], {
    cwd: root, stdio: "inherit",
    env: {
      ...process.env, DATABASE_URL: url, PORT: port, NEXT_TELEMETRY_DISABLED: "1",
      BETTER_AUTH_URL: "http://localhost:" + port, BETTER_AUTH_TRUSTED_ORIGINS: "http://127.0.0.1:" + port,
      SERRIAN_TERRAIN_ROOT: path.join(root, ".local/test-storage/terrain"),
      SERRIAN_RASTER_ROOT: path.join(root, ".local/test-storage/raster"),
      SERRIAN_ASSET_ROOT: path.join(root, ".local/test-storage/assets"),
      SERRIAN_STORE_ROOT: path.join(root, ".local/test-storage/store"),
      SERRIAN_TRANSFER_ROOT: path.join(root, ".local/test-storage/transfer", suffix),
      SERRIAN_PAYMENTS: "sandbox",
      ...(folder ? { SERRIAN_NEXT_DIR: folder, SERRIAN_TEST_NEXT_DIST_DIR: "" } : { SERRIAN_TEST_NEXT_DIST_DIR: ".next-test" }),
    },
  });
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal));
child.on("exit", code => process.exit(code ?? 0));

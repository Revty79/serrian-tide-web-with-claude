// npm run dev / npm start. Always uses the same address so sign-in cookies,
// recovery links and bookmarks keep working. Default port 3200.
import { spawn } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import path from "node:path";
import { describeAddress, loadEnvironment, root } from "./lib/database.mjs";
import { startOwnPostgres } from "./lib/own-postgres.mjs";
import { currentBuild, endProcess, stateFile, watchForStop } from "./lib/site.mjs";

const mode = process.argv[2] === "start" ? "start" : "dev";
const databaseUrl = loadEnvironment();
const port = Number(process.env.PORT ?? 3200);
const host = process.env.HOST ?? "127.0.0.1";

const free = await new Promise(resolve => {
  const probe = createServer();
  probe.once("error", () => resolve(false));
  probe.listen(port, host, () => probe.close(() => resolve(true)));
});
if (!free) {
  console.error(`Port ${port} is already in use. If Serrian Tide is already running, open http://localhost:${port}.`);
  console.error("Otherwise set PORT in .env.local, and change BETTER_AUTH_URL to match.");
  process.exit(1);
}
const folder = mode === "start" ? currentBuild() : null;
if (mode === "start" && !folder) { console.error("Nothing is built yet. Run npm run build first."); process.exit(1); }
await startOwnPostgres(databaseUrl);
console.log(`Serrian Tide (${mode}) on http://localhost:${port}, database ${describeAddress(databaseUrl)}`);
const child = spawn(process.execPath,
  [path.join(root, "node_modules/next/dist/bin/next"), mode, "-p", String(port), "-H", host],
  { cwd: root, stdio: "inherit", windowsHide: true, env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1", ...(folder ? { SERRIAN_NEXT_DIR: folder } : {}) } });
const end = () => endProcess(child);
if (mode === "start") {
  // Lets npm run site -- stop, and updates, reach exactly this site.
  mkdirSync(path.dirname(stateFile), { recursive: true });
  writeFileSync(stateFile, JSON.stringify({ port, build: folder, startedAt: new Date().toISOString() }));
  watchForStop(end);
}
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, end);
child.on("exit", code => { if (mode === "start") rmSync(stateFile, { force: true }); process.exit(code ?? 0); });

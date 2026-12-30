// npm run dev / npm start. Always uses the same address so sign-in cookies,
// recovery links and bookmarks keep working. Default port 3200.
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import path from "node:path";
import { databaseNameOf, loadEnvironment, root } from "./lib/database.mjs";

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
console.log(`Serrian Tide (${mode}) on http://localhost:${port}, database ${databaseNameOf(databaseUrl)}`);
const child = spawn(process.execPath,
  [path.join(root, "node_modules/next/dist/bin/next"), mode, "-p", String(port), "-H", host],
  { cwd: root, stdio: "inherit", env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" } });
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal));
child.on("exit", code => process.exit(code ?? 0));

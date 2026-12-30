// A computer can keep a PostgreSQL just for this project in .local/pgdata, apart from every other one.
// It doesn't start with the computer, so the site starts it when it is needed.
import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { connect } from "node:net";
import path from "node:path";
import { postgresTool, root } from "./database.mjs";

const folder = path.join(root, ".local/pgdata"), LOCAL = ["127.0.0.1", "localhost", "::1", "[::1]"];
const answers = (host, port) => new Promise(resolve => {
  const socket = connect({ host, port, timeout: 3000 }, () => { socket.destroy(); resolve(true); });
  for (const event of ["error", "timeout"]) socket.once(event, () => { socket.destroy(); resolve(false); });
});

/** Start the project's own PostgreSQL when the settings point to it and it isn't running. */
export async function startOwnPostgres(databaseUrl, log = console.log) {
  if (!existsSync(path.join(folder, "PG_VERSION"))) return false;
  const url = new URL(databaseUrl), port = Number(url.port || 5432);
  const configured = [...readFileSync(path.join(folder, "postgresql.conf"), "utf8").matchAll(/^\s*port\s*=\s*'?(\d+)/gm)].at(-1);
  if (!LOCAL.includes(url.hostname) || port !== Number(configured?.[1] ?? 5432) || await answers("127.0.0.1", port)) return false;
  log("Starting this project's database");
  // Detached, so closing this window doesn't stop the database.
  const code = await new Promise((resolve, reject) => {
    const child = spawn(postgresTool("pg_ctl"), ["-D", folder, "-l", path.join(root, ".local/postgres.log"), "-w", "start"], { detached: true, windowsHide: true, stdio: "ignore" });
    child.once("error", reject); child.once("exit", resolve);
  });
  if (code || !await answers("127.0.0.1", port)) throw new Error("This project's database didn't start. The reason is at the end of .local/postgres.log.");
  return true;
}

// Replaces an old site with this one on a server with Docker, step by step as docs/SERVER.md says, then updates it.
// It starts and stops containers and restarts Docker, so it only runs on a computer that is thrown away
// afterwards: GitHub's. See .github/workflows/server.yml.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import http from "node:http";
import https from "node:https";
import path from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { loadEnvironment, openWritable, root } from "../../tools/lib/database.mjs";
import { ORIGINAL, originalDatabase } from "../fixtures/original-database.mjs";
import { launch, shot, visitor } from "../journeys/browser.mjs";
import { register, signIn } from "../journeys/accounts.mjs";
import { checkCopy, copyEverything } from "../journeys/moving.mjs";

if (process.env.GITHUB_ACTIONS !== "true") throw new Error("This test takes over a whole server. It only runs on GitHub.");
const work = path.join(root, ".local/server"), shared = path.join(work, "shared.git"), author = path.join(work, "author"), site = path.join(work, "site"), old = path.join(work, "old");
const ADDRESS = "https://serrian.test", LIVE = "http://127.0.0.1:3003";
mkdirSync(path.join(old, "artwork"), { recursive: true });
const run = (program, args, options = {}) => execFileSync(program, args, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"], ...options });
const git = (folder, ...args) => run("git", ["-C", folder, "-c", "user.name=Test", "-c", "user.email=test@example.test", ...args]).trim();
const step = text => console.log(`\n=== ${text}`);
/** One of the server's commands, shown as it would look there. */
function serrian(...args) {
  console.log(`$ ./serrian ${args.join(" ")}`);
  const done = spawnSync("./serrian", args, { cwd: site, encoding: "utf8", maxBuffer: 1e8 });
  const text = done.stdout + done.stderr;
  console.log(text.split("\n").slice(-45).join("\n"));
  return { ok: done.status === 0, text };
}
const works = (...args) => { const done = serrian(...args); assert.ok(done.ok, `./serrian ${args[0]} failed`); return done.text; };
const setting = name => new RegExp(`^${name}=(.*)$`, "m").exec(readFileSync(path.join(site, ".env"), "utf8"))[1];
const inspect = (name, format) => run("docker", ["inspect", "-f", format, name]).trim();
const sql = text => run("docker", ["exec", "serrian-tide-database", "psql", "-U", "serrian", "-d", "serrian_tide_claude", "-tAc", text]).trim();
const page3003 = (address = "/") => { const asked = spawnSync("curl", ["-sS", "-m", "10", LIVE + address], { encoding: "utf8" }); if (asked.status) console.log(asked.stderr.trim()); return asked.stdout; };
const isOld = () => page3003() === "The old site";
const isNew = () => { try { return JSON.parse(page3003("/api/health")).ok === true; } catch { return false; } };
/** The owner publishes a new version of the site. */
function publish(title, change) {
  change(); git(author, "add", "-A"); git(author, "commit", "-qm", title); git(author, "push", "-q", "origin", "HEAD:main");
}

step("The old site: its container, its database and its uploaded artwork");
const original = await originalDatabase(loadEnvironment());
const artwork = Buffer.from("A made-up picture"), name = createHash("sha256").update(artwork).digest("hex"), kept = path.join("objects", name.slice(0, 2), name);
mkdirSync(path.dirname(path.join(old, "artwork", kept)), { recursive: true });
writeFileSync(path.join(old, "artwork", kept), artwork);
run("docker", ["run", "-d", "--name", "serriantide", "--network", "host", "--restart", "unless-stopped", "--read-only", "-v", `${old}/artwork:/srv/serrian/artwork`,
  "-e", `DATABASE_URL=${original.url}`, "-e", "SERRIAN_ASSET_ROOT=/srv/serrian/artwork", "-e", "SERRIAN_WEBSITE_LISTEN=127.0.0.1",
  "-e", "BETTER_AUTH_URL=http://192.0.2.1:3003", "-e", `BETTER_AUTH_TRUSTED_ORIGINS=http://192.168.1.20:3003, ${ADDRESS}`,
  "node:24-bookworm-slim", "node", "-e", "process.on('SIGTERM',()=>process.exit());require('http').createServer((q,s)=>s.end('The old site')).listen(3003,'127.0.0.1')"]);
for (let tries = 0; tries < 30 && !isOld(); tries++) await wait(500);
assert.ok(isOld());

step("Install beside it");
git(root, "clone", "-q", "--bare", root, shared); git(shared, "update-ref", "refs/heads/main", git(root, "rev-parse", "HEAD")); git(shared, "symbolic-ref", "HEAD", "refs/heads/main");
for (const folder of [author, site]) git(root, "clone", "-q", shared, folder);
works("install");
assert.ok(isOld(), "the old site keeps running");
const trial = setting("SERRIAN_ADDRESS");

// Stands in for the tunnel: HTTPS outside, port 3003 inside, the visitor's address passed along.
run("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "2", "-subj", "/CN=serrian.test", "-keyout", `${work}/key.pem`, "-out", `${work}/cert.pem`], { stdio: "ignore" });
const tunnel = https.createServer({ key: readFileSync(`${work}/key.pem`), cert: readFileSync(`${work}/cert.pem`) }, (request, response) => {
  const inside = http.request(LIVE + request.url, { method: request.method, headers: { ...request.headers, "x-forwarded-proto": "https", "x-forwarded-for": "203.0.113.9" } }, answer => { response.writeHead(answer.statusCode, answer.headers); answer.pipe(response); });
  inside.on("error", () => response.writeHead(502).end()); request.pipe(inside); response.on("close", () => inside.destroy());
}).listen(8443, "127.0.0.1");
const browser = await launch({ args: ["--host-resolver-rules=MAP serrian.test:443 127.0.0.1:8443"] });
let screen;
try {
  step("Register, become the owner and bring everything over");
  const first = await visitor(browser, { baseURL: trial }); screen = first.page;
  const sable = await register(first.page, "Sable");
  assert.match(works("owner", sable.username), /is now the Website Owner/);
  works("collect");
  const imports = () => readdirSync(path.join(site, ".local/import")).filter(file => file.endsWith(".dump")).sort();
  assert.equal(imports().length, 1);
  assert.deepEqual(readFileSync(path.join(site, "storage/atlas-assets", kept)), artwork);
  await first.page.goto("/admin/transfer");
  await checkCopy(first.page, imports()[0]);
  await copyEverything(first.page);
  await signIn(first.page, ORIGINAL.username, ORIGINAL.password);
  await first.page.goto("/heavens/races?search=" + ORIGINAL.race);
  await first.page.getByText(ORIGINAL.race).first().waitFor();
  assert.equal(sql(`select u.username from website_owner w join "user" u on u.id=w.user_id`), ORIGINAL.username.toLowerCase());
  await first.page.goto("/admin/system"); await shot(first.page, "server-system", { fullPage: true });

  step("Take the old site's place, at the address its tunnel already uses");
  const pool = await openWritable(original.url, { testOnly: true });
  await pool.query("insert into skill (name, created_by_user_id) values ('Added Last Minute','original-owner')"); await pool.end();
  works("go-live");
  assert.equal(setting("SERRIAN_ADDRESS"), ADDRESS);
  assert.ok(isNew()); assert.equal(inspect("serriantide", "{{.State.Running}} {{.HostConfig.RestartPolicy.Name}}"), "false no");
  assert.equal(inspect("serrian-tide-site", `{{(index (index .HostConfig.PortBindings "3200/tcp") 0).HostIp}}`), "127.0.0.1", "still reachable only through the tunnel, like the old one");
  const live = await visitor(browser, { baseURL: ADDRESS, ignoreHTTPSErrors: true }); screen = live.page;
  await signIn(live.page, ORIGINAL.username, ORIGINAL.password);
  assert.ok((await live.context.cookies()).some(cookie => cookie.secure && /session/.test(cookie.name)), "the sign-in is only ever sent over HTTPS");

  step("Bring what people added to the old site since the first copy");
  works("collect");
  await live.page.goto("/admin/transfer");
  await checkCopy(live.page, imports().at(-1));
  await live.page.getByRole("radio", { name: /Bring in changes/ }).check();
  await live.page.getByLabel("Type UPDATE").fill("UPDATE");
  await live.page.getByRole("button", { name: "Bring in changes" }).click();
  await live.page.getByRole("heading", { name: "Changes were brought in" }).waitFor({ timeout: 240000 });
  assert.equal(sql("select count(*) from skill where name='Added Last Minute'"), "1");
  await shot(live.page, "server-updated", { fullPage: true });

  step("Back to the old site, and live again");
  works("go-back");
  assert.ok(isOld()); assert.equal(inspect("serriantide", "{{.HostConfig.RestartPolicy.Name}}"), "unless-stopped");
  works("go-live", ADDRESS);
  assert.ok(isNew());
  await live.page.goto("/profile"); assert.doesNotMatch(live.page.url(), /login/, "nobody has to sign in again");

  step("Email, once its two settings are in .env");
  const offersEmail = () => page3003("/forgot-password").includes("Email of your account"); assert.equal(offersEmail(), false);
  appendFileSync(path.join(site, ".env"), 'RESEND_API_KEY=re_made_up\nSERRIAN_EMAIL_FROM="Serrian Tide <noreply@serrian.test>"\n');
  works("restart");
  assert.equal(run("docker", ["exec", "serrian-tide-site", "printenv", "SERRIAN_EMAIL_FROM"]).trim(), "Serrian Tide <noreply@serrian.test>"); assert.ok(offersEmail());

  step("Backup and restore");
  const backup = /Backup (site-\d+) is complete/.exec(works("backup"))[1];
  sql("update skill set name='Spoiled' where name='Added Last Minute'");
  works("restore", backup);
  assert.equal(sql("select count(*) from skill where name='Added Last Minute'"), "1");
  assert.equal(serrian("restore", "site-20200101000000").ok, false);
  assert.ok(isNew(), "a backup that doesn't exist changes nothing");

  step("A good update");
  publish("Second version", () => writeFileSync(path.join(author, "public/version-check.txt"), "second"));
  works("update");
  assert.equal(page3003("/version-check.txt"), "second");
  assert.match(works("update"), /already the newest/);

  step("An update that changes the database and then doesn't start");
  publish("Broken version", () => {
    const journal = path.join(author, "drizzle/meta/_journal.json"), entries = JSON.parse(readFileSync(journal, "utf8")), last = entries.entries.at(-1);
    const tag = String(last.idx + 1).padStart(4, "0") + "_broken";
    entries.entries.push({ ...last, idx: last.idx + 1, when: last.when + 1000, tag });
    writeFileSync(journal, JSON.stringify(entries, null, 2));
    writeFileSync(path.join(author, `drizzle/${tag}.sql`), `UPDATE "skill" SET "name" = 'Damaged ' || "id";--> statement-breakpoint\nCREATE TABLE "left_over" ("id" integer);\n`);
    writeFileSync(path.join(author, "public/version-check.txt"), "third");
    appendFileSync(path.join(author, "tools/serve.mjs"), "\nprocess.exit(1);\n");
  });
  const broken = serrian("update");
  assert.equal(broken.ok, false); assert.match(broken.text, /The changes are in/, "the damage was really done"); assert.match(broken.text, /The site is back on/);
  assert.equal(page3003("/version-check.txt"), "second"); assert.ok(isNew());
  assert.equal(sql("select to_regclass('left_over') is null"), "t"); assert.equal(sql("select count(*) from skill where name='Added Last Minute'"), "1");

  step("An update that can't be built");
  publish("Unfinished version", () => writeFileSync(path.join(author, "next.config.ts"), "export default {"));
  const unbuilt = serrian("update");
  assert.equal(unbuilt.ok, false); assert.match(unbuilt.text, /couldn't be built. Nothing changed/);
  assert.equal(git(site, "status", "--porcelain"), ""); assert.ok(isNew());

  step("The server restarts");
  run("sudo", ["systemctl", "restart", "docker"]);
  for (let tries = 0; tries < 90 && !isNew(); tries++) await wait(1000);
  assert.ok(isNew()); assert.equal(inspect("serriantide", "{{.State.Running}}"), "false");
  await live.page.goto("/heavens/races?search=" + ORIGINAL.race);
  await live.page.getByText(ORIGINAL.race).first().waitFor();
  assert.match(works("status"), /Website Owner/);
  console.log("\nPASS server");
} catch (error) { if (screen) await shot(screen, "server-failed", { fullPage: true }).catch(() => {}); serrian("logs"); throw error; } finally {
  console.log(run("docker", ["ps", "-a"]));
  await browser.close(); tunnel.close(); }
process.exit(0);

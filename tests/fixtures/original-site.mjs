import { readFileSync } from "node:fs";
import path from "node:path";
import { root } from "../../tools/lib/database.mjs";

/** The tables only this site has. */
const OWN = ["administration", "membership", "store", "community", "transfer", "world-library"]
  .flatMap(name => [...readFileSync(path.join(root, `src/db/${name}-schema.ts`), "utf8").matchAll(/pgTable\("(\w+)"/g)].map(match => match[1]));

/** Turn a test database into something like the original site: without this site's tables, and with older ones of its own. */
export async function makeOriginal(pool) {
  await pool.query(`drop table ${OWN.join(", ")} cascade; drop schema drizzle cascade`);
  await pool.query("alter table skill drop column archive_reason; alter table skill add column old_notes text");
  await pool.query("create table world_atlas_map (id text primary key, world_name text not null); insert into world_atlas_map values ('m1','Old map'), ('m2','Another old map')");
}

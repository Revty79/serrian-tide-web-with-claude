import { readFileSync } from "node:fs";
import path from "node:path";
import { root } from "../../tools/lib/database.mjs";

/** The tables only this site has. */
const OWN = ["administration", "membership", "store", "community", "transfer", "world-library"]
  .flatMap(name => [...readFileSync(path.join(root, `src/db/${name}-schema.ts`), "utf8").matchAll(/pgTable\("(\w+)"/g)].map(match => match[1]));

/** Turn a test database into something like the original site: without this site's tables, and with older ones of its own. */
export async function makeOriginal(pool) {
  await pool.query(`drop table ${OWN.join(", ")}, tabletop_adventure_picture cascade; drop schema drizzle cascade`);
  await pool.query("alter table skill drop column archive_reason; alter table skill add column old_notes text");
  await pool.query("create table world_atlas_map (id text primary key, world_name text not null); insert into world_atlas_map values ('m1','Old map'), ('m2','Another old map')");
  // It counts its own new records on from the last one. Only a site that took over another one starts at a million.
  await pool.query(`do $$ declare one record; begin
    for one in select t.relname as tbl, a.attname as col, pg_get_serial_sequence(format('public.%I', t.relname), a.attname) as seq from pg_class t join pg_attribute a on a.attrelid=t.oid and a.attnum>0 and not a.attisdropped
      where t.relnamespace='public'::regnamespace and t.relkind='r' and pg_get_serial_sequence(format('public.%I', t.relname), a.attname) is not null loop
      execute format('select setval(%L, coalesce((select max(%I) from public.%I), 0) + 1, false)', one.seq, one.col, one.tbl);
    end loop; end $$`);
  // It keeps Fate settings, Fate rolls and armor layers in tables of their own, as its update 0197 made them.
  await pool.query(`alter table campaign drop column fate_point_share, drop column fate_point_rounding; alter table campaign_character_profile drop column fate_roll; alter table armor_profiles drop column armor_layer;
    create table campaign_fate_policy (campaign_id integer primary key references campaign(id) on delete cascade, policy text not null check (policy in ('full','half-up','half-down')));
    create table character_fate_roll (character_id integer primary key references campaign_character_profile(character_id) on delete cascade, policy text not null, face integer not null, award integer not null, rolled_at timestamp default now() not null,
      check (face between 1 and 10 and ((policy='full' and award=face) or (policy='half-up' and award=(face+1)/2) or (policy='half-down' and award=face/2))));
    create table item_armor_layer (item_id integer primary key references items(id) on delete cascade, layer text not null check (length(btrim(layer)) between 1 and 80))`);
}

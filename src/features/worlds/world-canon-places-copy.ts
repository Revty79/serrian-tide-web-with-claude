import "server-only";
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import type { WorldTransaction } from "./world-access-service";
import { canonPlaceRow, remapCanonIds } from "./world-canon-places";
import { projectWorldContent } from "./world-content-projection";
import type { WorldPermission } from "./world-permissions";

type Row = Record<string, unknown>;

/** Copies the ordinary places and settlements of an official World into a personal one, and returns how many were copied. */
export async function copyCanonPlaces(tx: WorldTransaction, permission: WorldPermission, copy: { sourceWorldId: string; targetWorldId: string; actorId: string; ids: Map<string, string> }) {
  const { sourceWorldId, targetWorldId, actorId } = copy, ids = new Map(copy.ids).set(sourceWorldId, targetWorldId);
  const places = sql`select g.id from world_geography g where g.world_id=${sourceWorldId} and g.archived_at is null
    and g.context in ('place','region','local area','settlement','building site')`;
  const read = async (table: string, where: ReturnType<typeof sql>) => (await tx.execute<{ row: Row }>(sql`select to_jsonb(s) as row from ${sql.identifier(table)} s where s.world_id=${sourceWorldId} and ${where}`)).rows
    .map(({ row }) => projectWorldContent(canonPlaceRow(row, actorId), { ...permission, protectedContent: false }));
  const geography = await read("world_geography", sql`s.id in (${places})`);
  for (const row of geography) ids.set(String(row.id), randomUUID());
  // A place whose parent is not copied becomes a top-level place.
  for (const row of geography) if (row.parent_id && !ids.has(String(row.parent_id))) row.parent_id = null;
  const tables: [string, Row[]][] = [
    ["world_geography", geography],
    ["world_settlement_profile", await read("world_settlement_profile", sql`s.geography_id in (${places})`)],
    ["world_town_place", await read("world_town_place", sql`s.geography_id in (${places}) and s.town_id in (${places})`)],
  ];
  for (const [table, rows] of tables) {
    if (!rows.length) continue;
    const target = sql.identifier(table);
    await tx.execute(sql`insert into ${target} select (jsonb_populate_record(null::${target}, value)).* from jsonb_array_elements(${JSON.stringify(rows.map(row => remapCanonIds(row, ids)))}::jsonb)`);
  }
  await tx.execute(sql`insert into world_settlement_history (geography_id, world_id, entry_id)
    select pairs.place, ${targetWorldId}, pairs.entry from (select (${JSON.stringify(Object.fromEntries(ids))}::jsonb ->> s.geography_id) as place, (${JSON.stringify(Object.fromEntries(copy.ids))}::jsonb ->> s.entry_id) as entry
      from world_settlement_history s where s.world_id=${sourceWorldId}) pairs where pairs.place is not null and pairs.entry is not null`);
  return geography.length;
}

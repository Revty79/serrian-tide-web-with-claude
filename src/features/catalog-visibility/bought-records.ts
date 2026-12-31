import "server-only";
import { getTableName, sql, type SQL } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { libraryGrant } from "@/db/store-schema";

/** Which column of a purchase names records of each library table. */
const GRANTED = { races: libraryGrant.raceId, creatures: libraryGrant.creatureId, skill: libraryGrant.skillId, derived_ability: libraryGrant.derivedAbilityId, items: libraryGrant.itemId } as const;

/** Records that came with something this person has from the Shop. They may use them, never change them. */
export function boughtWhere(table: { id: AnyPgColumn }, userId: string | SQL): SQL {
  const column = GRANTED[getTableName(table.id.table) as keyof typeof GRANTED];
  return sql`${table.id} in (select ${column} from ${libraryGrant} where ${libraryGrant.userId} = ${userId} and ${column} is not null)`;
}

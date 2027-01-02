import "server-only";
import { and, asc, eq, inArray, isNull, or, sql, type SQL } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { catalogVisibilityScopeActivation } from "@/db/catalog-preferences-schema";
import { creature } from "@/db/creature-schema";
import { derivedAbility } from "@/db/derived-ability-schema";
import { item } from "@/db/item-schema";
import { race } from "@/db/race-schema";
import { skill } from "@/db/skill-schema";
import type { CatalogKey } from "@/features/catalog-visibility/catalog-visibility";
import { setSystemCanonInTransaction, type SystemCanonRoot } from "@/features/catalog-visibility/system-canon-service";
import { type Member, Refused } from "../authority/core";
import { recordEvent } from "../authority/history";

// Members only see a library record once it is official (System Canon). These are the site's own records: made by
// the Website Owner, or by nobody. What members made for themselves is theirs, so it is never listed or changed here.

type Library = { id: CatalogKey; label: string; root: SystemCanonRoot; table: typeof race | typeof creature | typeof skill | typeof derivedAbility | typeof item; name: PgColumn; detail: SQL<string>; only?: SQL };
const LIBRARIES: Library[] = [
  { id: "race", label: "Races", root: "race", table: race, name: race.name, detail: sql<string>`${race.size}` },
  { id: "creature", label: "Creatures", root: "creature", table: creature, name: creature.canonicalName, detail: sql<string>`${creature.size}` },
  { id: "skill", label: "Skills", root: "skill", table: skill, name: skill.name, detail: sql<string>`concat_ws(', ', ${skill.classification}, 'tier ' || ${skill.tier})` },
  { id: "derivedAbility", label: "Derived Abilities", root: "derivedAbility", table: derivedAbility, name: derivedAbility.name, detail: sql<string>`''` },
  { id: "equipment", label: "Equipment", root: "item", table: item, name: item.name, detail: sql<string>`${item.category}`, only: eq(item.catalogScope, "equipment") },
  { id: "inventory", label: "Inventory", root: "item", table: item, name: item.name, detail: sql<string>`${item.category}`, only: eq(item.catalogScope, "inventory") },
];
/** Until someone claims the site, its administrators stand in for the owner. */
const siteOwn = ({ table, only }: Pick<Library, "table" | "only">) => and(only, isNull(table.archivedAt), or(isNull(table.createdByUserId),
  sql`${table.createdByUserId} in (select user_id from website_owner union all select user_id from user_role where role = 'admin' and not exists (select 1 from website_owner))`));

export const siteSkills = siteOwn(LIBRARIES.find(({ id }) => id === "skill")!), siteEquipment = siteOwn(LIBRARIES.find(({ id }) => id === "equipment")!), siteCreatures = siteOwn(LIBRARIES.find(({ id }) => id === "creature")!), siteItems = siteOwn({ table: item });

export type LibraryPicks = Partial<Record<CatalogKey, number[]>>;

/** Quick enough for every visit to Admin: are there Races that no member can see yet? */
export async function librariesAreHidden() {
  const { rows: [row] } = await db.execute<{ hidden: boolean }>(sql`select not exists (select 1 from races where is_system_canon) and exists (select 1 from races where ${siteOwn(LIBRARIES[0])}) as hidden`);
  return row.hidden;
}

export async function libraryReport() {
  return Promise.all(LIBRARIES.map(async library => {
    const { id, label, table, name, detail } = library;
    const rows = await db.select({ id: table.id, name: sql<string>`${name}`, detail, official: table.isSystemCanon }).from(table).where(siteOwn(library)).orderBy(asc(name), asc(table.id));
    return { id, label, official: rows.filter(row => row.official).length, waiting: rows.filter(row => !row.official).map(row => ({ id: row.id, name: row.name, detail: row.detail })) };
  }));
}

export async function publishLibraries(member: Member, picks: LibraryPicks) {
  if (!member.roles.includes("admin")) throw new Refused("Only an administrator can mark official content.");
  const chosen = LIBRARIES.map(library => ({ library, ids: [...new Set(picks[library.id] ?? [])] })).filter(({ ids }) => ids.length);
  if (chosen.some(({ ids }) => ids.some(id => !Number.isSafeInteger(id) || id <= 0))) throw new Refused("That list isn’t readable. Reload this page and tick them again.");
  if (!chosen.length) throw new Refused("Tick at least one record first.");
  return db.transaction(async tx => {
    const marked: Record<string, number> = {};
    for (const { library, ids } of chosen) {
      const { table, root, id: catalogKey, label } = library;
      const found = await tx.select({ id: table.id, official: table.isSystemCanon }).from(table).where(and(siteOwn(library), inArray(table.id, ids))).orderBy(asc(table.id)).for("update");
      if (found.length !== ids.length) throw new Refused(`Some of those ${label} are gone, archived or belong to a member, so nothing was changed. Reload this page and tick them again.`);
      const waiting = found.filter(row => !row.official);
      for (const { id } of waiting) await setSystemCanonInTransaction(tx, member.id, { root, id, isSystemCanon: true });
      if (!waiting.length) continue;
      marked[label] = waiting.length;
      // With official records to choose from, members' own "official only" and "mine only" views start to count.
      await tx.insert(catalogVisibilityScopeActivation).values({ catalogKey, activationMethod: "manual", activatedByUserId: member.id }).onConflictDoNothing();
    }
    const total = Object.values(marked).reduce((sum, count) => sum + count, 0);
    if (total) await recordEvent(tx, { actorId: member.id, action: "system.libraries-published", resulting: { marked: total, ...marked } });
    return total;
  });
}

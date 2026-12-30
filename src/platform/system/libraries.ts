import "server-only";
import { and, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { item } from "@/db/item-schema";
import { classifySystemCanon } from "@/features/catalog-visibility/canon-classification-service";
import { setSystemCanonInTransaction } from "@/features/catalog-visibility/system-canon-service";
import { type Member, Refused } from "../authority/core";
import { recordEvent } from "../authority/history";

// Races, Creatures, Skills and Items arrive unmarked. Until they are marked as official (System Canon), only
// administrators see them. The original classifier decides which records are official; nothing is matched by name.

const ITEM_SOURCE = "serrian-tide-item-canon";
const KINDS = { race: "Races", creature: "Creatures", skill: "Skills", derivedAbility: "Derived Abilities" } as const;

/** Quick enough for every visit to Admin: is there shipped content that nobody marked yet? */
export async function librariesAreHidden() {
  const { rows: [row] } = await db.execute<{ hidden: boolean }>(sql`select not exists (select 1 from races where is_system_canon) and exists (select 1 from races where source_system is not null and created_by_user_id is null) as hidden`);
  return row.hidden;
}

export async function libraryReport() {
  const plan = await classifySystemCanon();
  const { rows: [items] } = await db.execute<{ total: number; official: number }>(sql`select count(*)::int as total, count(*) filter (where is_system_canon)::int as official from items where source_system = ${ITEM_SOURCE}`);
  const kinds = (Object.keys(KINDS) as (keyof typeof KINDS)[]).map(key => ({ label: KINDS[key] as string, total: plan.catalogs[key].expected, official: plan.catalogs[key].alreadyCanon.length, problems: plan.catalogs[key].missing.length + plan.catalogs[key].duplicates.length }));
  // Shipped with the site but added after the official list was settled, so the owner decides.
  const later = plan.catalogs.skill.ambiguousUntouched.filter(row => !row.isSystemCanon && !row.createdByUserId).map(({ id, name }) => ({ id, name }));
  return { ready: plan.ready, kinds, items, later, waiting: kinds.reduce((sum, kind) => sum + kind.total - kind.official, 0) };
}

export async function publishLibraries(member: Member, include: { items: boolean; later: boolean }) {
  if (!member.roles.includes("admin")) throw new Refused("Only an administrator can mark official content.");
  const { rows: [{ name }] } = await db.execute<{ name: string }>(sql`select current_database() as name`);
  const { later, ready, waiting } = await libraryReport();
  if (waiting && !ready) throw new Refused("Some expected records are missing or appear twice, so nothing was changed.");
  let marked = 0;
  if (waiting) marked += Object.values((await classifySystemCanon({ apply: true, administratorEmail: member.email, expectedDatabase: name })).classified).reduce<number>((sum, value) => sum + Number(value), 0);
  await db.transaction(async tx => {
    const chosen = include.items ? await tx.select({ id: item.id }).from(item).where(and(eq(item.sourceSystem, ITEM_SOURCE), eq(item.isSystemCanon, false), isNull(item.createdByUserId))) : [];
    for (const { id } of chosen) await setSystemCanonInTransaction(tx, member.id, { root: "item", id, isSystemCanon: true });
    if (include.later) for (const { id } of later) await setSystemCanonInTransaction(tx, member.id, { root: "skill", id, isSystemCanon: true });
    marked += chosen.length + (include.later ? later.length : 0);
    if (marked) await recordEvent(tx, { actorId: member.id, action: "system.libraries-published", resulting: { marked } });
  });
  return marked;
}

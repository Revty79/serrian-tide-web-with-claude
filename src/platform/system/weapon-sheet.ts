import "server-only";
import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { item, weaponProfile } from "@/db/item-schema";
import { lockMechanicsReferenceGraph } from "@/features/special-abilities/reference-service";
import list from "../../../data/weapons/sheet.json";
import { type Member, Refused } from "../authority/core";
import { recordEvent } from "../authority/history";
import { siteItems } from "./libraries";
import { backUpBefore } from "./service";

// The owner's weapon sheet: every number that differs from the imported one, as [imported, sheet].
// A bow's whole shot is one cost, so the sheet's Attack also stands under Nock / Draw / Shoot. The site charges it once.

const PARTS = ["damage", "attack", "draw", "reload", "durability"] as const;
type Part = typeof PARTS[number];
type Entry = { id: string; name: string } & Partial<Record<Part, number[]>>;
const columns = { damage: weaponProfile.damage, attack: weaponProfile.initiativeCost, draw: weaponProfile.drawInitiativeCost, reload: weaponProfile.reloadInitiativeCost, durability: item.durability };
const entries = new Map((list as Entry[]).map(entry => [entry.id, entry]));

/** Every weapon on the sheet that the site has by that ID and name, and what the sheet still changes about it. */
export async function weaponSheet(from: Pick<typeof db, "select"> = db) {
  const rows = await from.select({ id: item.id, key: item.canonicalId, name: item.name, ...columns }).from(item).innerJoin(weaponProfile, eq(weaponProfile.itemId, item.id))
    .where(and(siteItems, inArray(item.canonicalId, [...entries.keys()]))).orderBy(asc(item.name), asc(item.id));
  return rows.flatMap(row => {
    const entry = entries.get(row.key)!;
    if (entry.name !== row.name) return [];
    const differ = PARTS.flatMap(part => {
      const [was, now] = entry[part] ?? [], has = row[part];
      return now === undefined || has !== null && has !== "" && Number(has) === now ? [] : [{ part, has, now, waiting: Number(has) === was }];
    });
    // Only what is still as it was imported. A number that someone entered since is theirs.
    return [{ id: row.id, name: row.name, changes: differ.filter(({ waiting }) => waiting), own: differ.filter(({ waiting }) => !waiting) }];
  });
}

/** Backs up the site first, then puts in every number of the sheet that is still waiting, or none of them. Gives how many weapons changed. */
export async function applyWeaponSheet(member: Member, backUp?: () => Promise<string>) {
  if (!member.roles.includes("admin")) throw new Refused("Only an administrator can change the site’s weapons.");
  const waiting = async (from?: Pick<typeof db, "select">) => (await weaponSheet(from)).filter(({ changes }) => changes.length);
  if (!(await waiting()).length) throw new Refused("Every weapon already has the numbers of the sheet.");
  const backup = await backUpBefore("weapon", backUp);
  return db.transaction(async tx => {
    await lockMechanicsReferenceGraph(tx);
    // The backup takes a while. What someone wrote meanwhile isn't overwritten.
    const weapons = await waiting(tx), updatedAt = new Date();
    for (const { id, changes } of weapons) {
      const next = Object.fromEntries(changes.map(({ part, now }) => [part, now])) as Partial<Record<Part, number>>;
      await tx.update(item).set({ durability: next.durability, updatedAt }).where(eq(item.id, id));
      await tx.update(weaponProfile).set({ damage: next.damage === undefined ? undefined : String(next.damage), initiativeCost: next.attack, drawInitiativeCost: next.draw, reloadInitiativeCost: next.reload, updatedAt }).where(eq(weaponProfile.itemId, id));
    }
    await recordEvent(tx, { actorId: member.id, action: "system.weapon-sheet-used", subject: `${weapons.length} weapons`, resulting: { corrected: weapons.length, backup } });
    return weapons.length;
  });
}

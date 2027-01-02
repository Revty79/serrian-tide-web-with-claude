import "server-only";
import { and, asc, eq, inArray, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { item, weaponFiringMode, weaponProfile } from "@/db/item-schema";
import { magazineProfile } from "@/db/magazine-schema";
import { transferRecord } from "@/db/transfer-schema";
import { lockMechanicsReferenceGraph } from "@/features/special-abilities/reference-service";
import list from "../../../data/weapons/sheet.json";
import { type Member, Refused } from "../authority/core";
import { recordEvent } from "../authority/history";
import { siteItems } from "./libraries";
import { backUpBefore } from "./service";

// The owner's weapon sheet and the answers that went with it: every number that differs from the imported one, as [imported, now].
// Durability is five times the sheet's, and five times what armor came with. What had a decimal is rounded up.
// A bow's whole shot is one cost, so the sheet's Attack also stands under Nock / Draw / Shoot. The site charges it once.

const PARTS = ["damage", "attack", "draw", "reload", "durability", "settle", "fill"] as const;
type Part = typeof PARTS[number];
type Entry = { id: string; name: string; modes?: Record<string, number[]> } & Partial<Record<Part, number[]>>;
/** `settle` is what a round adds to the time between shots, `fill` what one charge of a power cell costs. */
const columns = { damage: weaponProfile.damage, attack: weaponProfile.initiativeCost, draw: weaponProfile.drawInitiativeCost, reload: weaponProfile.reloadInitiativeCost, durability: item.durability,
  settle: weaponProfile.ammunitionRecoilResetInitiativeModifier, fill: magazineProfile.fillInitiativeCostPerRound };
const entries = new Map((list as Entry[]).map(entry => [entry.id, entry]));
type Change = { part: Part | "mode"; mode?: { id: number; name: string }; has: string | number | null; now: number; waiting: boolean };

export const weaponSheetSize = entries.size;

/**
 * Every weapon and armor on the list that this site has, and what the list still changes about it. An Item from the original
 * site is known by its ID, whatever it is called now. The starter library has other Items under the same IDs, so there the name counts too.
 */
export async function weaponSheet(from: Pick<typeof db, "select"> = db) {
  const arrived = from.select({ key: transferRecord.recordKey }).from(transferRecord).where(and(eq(transferRecord.tableName, "items"), eq(transferRecord.recordKey, sql`jsonb_build_array(${item.id}::text)::text`), ne(transferRecord.checksum, "not-chosen")));
  const rows = await from.select({ id: item.id, arrived: sql<boolean>`exists (${arrived})`, key: item.canonicalId, name: item.name, profile: weaponProfile.id, ...columns }).from(item).leftJoin(weaponProfile, eq(weaponProfile.itemId, item.id)).leftJoin(magazineProfile, eq(magazineProfile.itemId, item.id))
    .where(and(siteItems, inArray(item.canonicalId, [...entries.keys()]))).orderBy(asc(item.name), asc(item.id));
  const withModes = rows.filter(row => row.profile && entries.get(row.key)!.modes).map(row => row.profile!);
  const modes = withModes.length ? await from.select({ id: weaponFiringMode.id, profile: weaponFiringMode.weaponProfileId, name: weaponFiringMode.name, has: weaponFiringMode.baseRecoilResetInitiativeCost }).from(weaponFiringMode).where(inArray(weaponFiringMode.weaponProfileId, withModes)).orderBy(asc(weaponFiringMode.sortOrder)) : [];
  return rows.flatMap(row => {
    const entry = entries.get(row.key)!;
    const listed = entry.name === row.name ? null : entry.name;
    if (listed && !row.arrived) return [];
    const differ = (part: Change["part"], pair: number[] | undefined, has: Change["has"], mode?: Change["mode"]): Change[] => {
      const [was, now] = pair ?? [];
      return now === undefined || has !== null && has !== "" && Number(has) === now ? [] : [{ part, mode, has, now, waiting: Number(has) === was }];
    };
    const all = [...PARTS.flatMap(part => differ(part, entry[part], row[part])), ...modes.filter(mode => mode.profile === row.profile).flatMap(({ id, name, has }) => differ("mode", entry.modes?.[name], has, { id, name }))];
    // Only what is still as it was imported. A number that someone entered since is theirs.
    return [{ id: row.id, name: row.name, listed, changes: all.filter(({ waiting }) => waiting), own: all.filter(({ waiting }) => !waiting) }];
  });
}

/** Backs up the site first, then puts in every number of the list that is still waiting, or none of them. Gives how many weapons and armors changed. */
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
      const next = Object.fromEntries(changes.filter(({ part }) => part !== "mode").map(({ part, now }) => [part, now])) as Partial<Record<Part, number>>;
      await tx.update(item).set({ durability: next.durability, updatedAt }).where(eq(item.id, id));
      await tx.update(weaponProfile).set({ damage: next.damage === undefined ? undefined : String(next.damage), initiativeCost: next.attack, drawInitiativeCost: next.draw, reloadInitiativeCost: next.reload, ammunitionRecoilResetInitiativeModifier: next.settle, updatedAt }).where(eq(weaponProfile.itemId, id));
      if (next.fill !== undefined) await tx.update(magazineProfile).set({ fillInitiativeCostPerRound: next.fill }).where(eq(magazineProfile.itemId, id));
      for (const { mode, now } of changes) if (mode) await tx.update(weaponFiringMode).set({ baseRecoilResetInitiativeCost: now, updatedAt }).where(eq(weaponFiringMode.id, mode.id));
    }
    await recordEvent(tx, { actorId: member.id, action: "system.weapon-sheet-used", subject: `${weapons.length} weapons and armors`, resulting: { corrected: weapons.length, backup } });
    return weapons.length;
  });
}

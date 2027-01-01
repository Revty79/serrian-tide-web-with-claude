import "server-only";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { armorProfile, item } from "@/db/item-schema";
import { normalizeArmorLayer, suggestedArmorLayer } from "@/features/items/armor-layers";
import { type Member, Refused } from "../authority/core";
import { recordEvent } from "../authority/history";
import { siteEquipment } from "./libraries";

/** The site's own armor and its layers, with a suggestion where the name already says it. */
export async function armorLayers() {
  const rows = await db.select({ id: item.id, name: item.name, covers: armorProfile.coverage, soak: armorProfile.baseSoak, layer: armorProfile.armorLayer })
    .from(armorProfile).innerJoin(item, eq(item.id, armorProfile.itemId)).where(siteEquipment).orderBy(asc(item.name), asc(item.id));
  return rows.map(row => ({ ...row, suggested: row.layer ? "" : suggestedArmorLayer(row.name) }));
}

/** Gives how many pieces changed. Armor that isn't in the list, or isn't the site's own, stays as it is. */
export async function setArmorLayers(member: Member, chosen: ReadonlyMap<number, string>) {
  if (!member.roles.includes("admin")) throw new Refused("Only an administrator can set the layers of the site’s armor.");
  const changes = (await armorLayers()).flatMap(({ id, name, layer }) => {
    const next = normalizeArmorLayer(chosen.get(id) ?? layer);
    return next === layer ? [] : [{ id, name, from: layer, to: next }];
  });
  if (!changes.length) throw new Refused("Nothing was changed.");
  await db.transaction(async tx => {
    for (const { id, to } of changes) {
      await tx.update(armorProfile).set({ armorLayer: to, updatedAt: new Date() }).where(eq(armorProfile.itemId, id));
      await tx.update(item).set({ updatedAt: new Date() }).where(eq(item.id, id));
    }
    await recordEvent(tx, { actorId: member.id, action: "system.armor-layers-set", subject: `${changes.length} ${changes.length === 1 ? "piece" : "pieces"} of armor`,
      previous: Object.fromEntries(changes.map(({ name, from }) => [name, from])), resulting: Object.fromEntries(changes.map(({ name, to }) => [name, to])) });
  });
  return changes.length;
}

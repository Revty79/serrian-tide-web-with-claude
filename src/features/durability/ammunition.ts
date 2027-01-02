import "server-only";
import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import type { db } from "@/db";
import { campaign } from "@/db/campaign-schema";
import { inventoryInstanceLocation as packed } from "@/db/container-schema";
import { inventoryInstanceCustody as custody } from "@/db/inventory-access-schema";
import { item } from "@/db/item-schema";
import { firearmMagazineAttachment as attachment } from "@/db/magazine-schema";
import { campaignCharacter, campaignCharacterItem as stack, campaignCharacterItemInstance as copy, campaignCharacterProfile as profile } from "@/db/realm-schema";
import { campaignCharacterFirearmState as launcher } from "@/db/tabletop-operations-schema";
import { availableLooseQuantity } from "@/features/items/inventory-access";
import { readInventoryAccessInTransaction } from "@/features/items/inventory-access-service";
import { durability } from "./rules";
import { wearDown, type Wear } from "./wear-service";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

// An arrow or a bolt that has worn is a copy of its own. While it is loaded, it is kept with the bow or the magazine that holds it, and the rounds loaded there count it.

/** What someone can load of a kind: what lies loose in their pack, and the worn ones that still hold, the least worn first. */
export async function ammunitionAtHand(tx: Tx, characterId: number, itemId: number) {
  const worn = await tx.select({ id: copy.id, cost: copy.unitCostCredits, lost: copy.durabilityLost, maximum: item.durability, wears: campaign.gearWears }).from(copy)
    .innerJoin(item, eq(item.id, copy.itemId)).innerJoin(campaignCharacter, eq(campaignCharacter.id, copy.characterId)).innerJoin(campaign, eq(campaign.id, campaignCharacter.campaignId))
    .leftJoin(custody, eq(custody.instanceId, copy.id)).leftJoin(packed, eq(packed.instanceId, copy.id))
    .where(and(eq(copy.characterId, characterId), eq(copy.itemId, itemId), isNull(copy.retiredAt), isNull(custody.instanceId), isNull(packed.instanceId), inArray(copy.equipmentState, ["inactive", "equipped"])))
    .orderBy(asc(copy.durabilityLost), asc(copy.id));
  return { loose: availableLooseQuantity(await readInventoryAccessInTransaction(tx, characterId), itemId), worn: worn.filter(({ maximum, lost, wears }) => !durability(maximum, lost, wears)?.broken) };
}

const held = (tx: Tx, holder: number) => tx.select({ id: copy.id }).from(copy).where(eq(copy.loadedIn, holder)).orderBy(asc(copy.durabilityLost), asc(copy.id));

/** Worn ones are loaded when there aren't enough fresh ones. They join the loose stack for the moment it takes to load from it. */
export async function loadWorn(tx: Tx, { characterId, itemId, rounds, into, holds }: { characterId: number; itemId: number; rounds: number; into: number; holds: number }): Promise<void> {
  await forgetShot(tx, into, holds);
  const { loose, worn } = await ammunitionAtHand(tx, characterId, itemId), taken = worn.slice(0, Math.max(0, rounds - loose));
  if (!taken.length) return;
  await tx.update(copy).set({ loadedIn: into, equipmentState: "inactive", retiredAt: new Date(), retirementReason: "Loaded", updatedAt: new Date() }).where(inArray(copy.id, taken.map(({ id }) => id)));
  await addLoose(tx, characterId, itemId, taken.length, taken.reduce((sum, { cost }) => sum + cost, 0) / taken.length);
}

/** What was loaded is back in the loose stack. The worn ones among it are copies of their own again. */
export async function unloadWorn(tx: Tx, { characterId, itemId, from, holds }: { characterId: number; itemId: number; from: number; holds: number }): Promise<void> {
  await forgetShot(tx, from, holds);
  const back = await tx.update(copy).set({ loadedIn: null, retiredAt: null, retirementReason: "", updatedAt: new Date() }).where(eq(copy.loadedIn, from)).returning({ id: copy.id });
  if (!back.length) return;
  const mine = and(eq(stack.characterId, characterId), eq(stack.itemId, itemId)), [loose] = await tx.select({ quantity: stack.quantity }).from(stack).where(mine).for("update");
  if (loose.quantity > back.length) await tx.update(stack).set({ quantity: loose.quantity - back.length }).where(mine);
  else await tx.delete(stack).where(mine);
}

/** The worn ones among what was shot. Fresh ones go first, so these are the ones that no loaded round accounts for. */
export async function shotCopies(tx: Tx, launcherId: number): Promise<number[]> {
  const [magazine] = await tx.select({ id: attachment.magazineInstanceId, rounds: copy.loadedRounds }).from(attachment).innerJoin(copy, eq(copy.id, attachment.magazineInstanceId)).where(eq(attachment.weaponInstanceId, launcherId));
  const [own] = magazine ? [] : await tx.select({ rounds: launcher.loadedRounds }).from(launcher).where(eq(launcher.itemInstanceId, launcherId));
  const copies = await held(tx, magazine?.id ?? launcherId);
  return copies.slice(0, Math.max(0, copies.length - (magazine?.rounds ?? own?.rounds ?? 0))).map(({ id }) => id);
}

/** Those that were shot and never came back are used up. */
export async function spend(tx: Tx, copies: number[]): Promise<void> {
  if (copies.length) await tx.update(copy).set({ loadedIn: null, retirementReason: "Shot", updatedAt: new Date() }).where(inArray(copy.id, copies));
}
async function forgetShot(tx: Tx, holder: number, holds: number): Promise<void> {
  const copies = await held(tx, holder);
  await spend(tx, copies.slice(0, Math.max(0, copies.length - holds)).map(({ id }) => id));
}

async function addLoose(tx: Tx, characterId: number, itemId: number, quantity: number, cost: number): Promise<void> {
  await tx.insert(stack).values({ characterId, itemId, quantity, unitCostCredits: cost }).onConflictDoUpdate({ target: [stack.characterId, stack.itemId],
    set: { quantity: sql`${stack.quantity} + ${quantity}`, unitCostCredits: sql`(${stack.quantity} * ${stack.unitCostCredits} + ${quantity * cost}) / (${stack.quantity} + ${quantity})` } });
}

/** One that was shot belongs to its owner again: with the others as good as new, or as a copy with the wear it has now. */
export async function regain(tx: Tx, { characterId, itemId, instanceId, loss, cost, cause, encounterId }:
  { characterId: number; itemId: number; instanceId: number | null; loss: number; cost: number; cause: string; encounterId: number }): Promise<{ instanceId: number | null; wear: Wear | null }> {
  let id = instanceId;
  if (id) await tx.update(copy).set({ loadedIn: null, retiredAt: null, retirementReason: "", updatedAt: new Date() }).where(eq(copy.id, id));
  else if (loss > 0) [{ id }] = await tx.insert(copy).values({ characterId, itemId, currentCharges: 0, unitCostCredits: cost }).returning({ id: copy.id });
  else await addLoose(tx, characterId, itemId, 1, cost);
  await tx.update(profile).set({ commerceVersion: sql`${profile.commerceVersion} + 1`, updatedAt: new Date() }).where(eq(profile.characterId, characterId));
  return { instanceId: id, wear: id ? await wearDown(tx, { characterId, instanceId: id }, loss, cause, "Struck with it", encounterId) : null };
}

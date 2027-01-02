import "server-only";
import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import type { db } from "@/db";
import { campaign } from "@/db/campaign-schema";
import { item } from "@/db/item-schema";
import { campaignCharacter, campaignCharacterProfile, campaignCharacterItem, campaignCharacterItemEquipmentState as worn, campaignCharacterItemInstance as copy, campaignCharacterItemWear } from "@/db/realm-schema";
import { lockEquipmentStateCharacterInTransaction, reconcileItemPassiveEffectsInTransaction } from "@/features/items/equipment-state-service";
import { availableLooseQuantity } from "@/features/items/inventory-access";
import { readInventoryAccessInTransaction } from "@/features/items/inventory-access-service";
import { ensure } from "@/features/tabletop-session/refusal";
import { BROKEN, durability, type Durability } from "./rules";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type State = "worn" | "wielded";
/** A piece as an action names it: a copy by its own number, or one out of a stack. */
export type Piece = { characterId: number; instanceId: number; itemId?: undefined; state?: undefined } | { characterId: number; instanceId: null; itemId: number; state: State };
export type Wear = { characterId: number; instanceId: number; name: string; lost: number; broke: boolean } & Durability;

/** Whether gear wears out in this Campaign. */
export async function gearWears(tx: Pick<Tx, "select">, campaignId: number): Promise<boolean> {
  const [row] = await tx.select({ wears: campaign.gearWears }).from(campaign).where(eq(campaign.id, campaignId));
  return row?.wears ?? true;
}

/** One piece leaves its stack and becomes a copy of its own, in hand or worn as it was. Only what has a story of its own needs that. */
async function singleOut(tx: Tx, characterId: number, itemId: number, state: State | "inactive"): Promise<number | null> {
  const mine = and(eq(campaignCharacterItem.characterId, characterId), eq(campaignCharacterItem.itemId, itemId));
  const [stack] = await tx.select().from(campaignCharacterItem).where(mine).for("update");
  if (!stack) return null;
  if (state === "inactive") {
    const used = await tx.select({ quantity: worn.quantity }).from(worn).where(and(eq(worn.characterId, characterId), eq(worn.itemId, itemId)));
    // What is packed in a container stays there.
    if (availableLooseQuantity(await readInventoryAccessInTransaction(tx, characterId), itemId) <= used.reduce((sum, { quantity }) => sum + quantity, 0)) return null;
  } else {
    const here = and(eq(worn.characterId, characterId), eq(worn.itemId, itemId), eq(worn.state, state)), [active] = await tx.select({ quantity: worn.quantity }).from(worn).where(here).for("update");
    if (!active) return null;
    if (active.quantity > 1) await tx.update(worn).set({ quantity: active.quantity - 1, updatedAt: new Date() }).where(here);
    else await tx.delete(worn).where(here);
  }
  if (stack.quantity > 1) await tx.update(campaignCharacterItem).set({ quantity: stack.quantity - 1 }).where(mine);
  else await tx.delete(campaignCharacterItem).where(mine);
  const [created] = await tx.insert(copy).values({ characterId, itemId, currentCharges: 0, unitCostCredits: stack.unitCostCredits, equipmentState: state, acquiredAt: stack.acquiredAt }).returning({ id: copy.id });
  await reconcileItemPassiveEffectsInTransaction(tx, characterId, [itemId]);
  // A sheet that was opened before this can't put the old number back.
  await tx.update(campaignCharacterProfile).set({ commerceVersion: sql`${campaignCharacterProfile.commerceVersion} + 1`, updatedAt: new Date() }).where(eq(campaignCharacterProfile.characterId, characterId));
  return created.id;
}

/** The exact copy that an action used. What was in a stack is singled out now. */
async function exactCopy(tx: Tx, { characterId, itemId, instanceId, state }: Piece): Promise<number | null> {
  if (instanceId !== null) return instanceId;
  const one = await singleOut(tx, characterId, itemId, state);
  if (one) return one;
  // It was singled out after the action began, by a parry or another blow.
  const [found] = await tx.select({ id: copy.id, state: copy.equipmentState }).from(copy).where(and(eq(copy.characterId, characterId), eq(copy.itemId, itemId), isNull(copy.retiredAt), eq(copy.equipmentState, state))).orderBy(desc(copy.durabilityLost), asc(copy.id)).limit(1);
  return found?.id ?? await singleOut(tx, characterId, itemId, "inactive");
}

/** Takes Durability from a piece, once for each cause. Gives nothing back when the piece has no Durability, is gone, or already paid for this. */
export async function wearDown(tx: Tx, piece: Piece, amount: number, cause: string, reason: string, encounterId: number | null): Promise<Wear | null> {
  if (!(amount > 0)) return null;
  const named = tx.select({ name: item.name, maximum: item.durability }).from(item);
  const [kind] = await (piece.instanceId === null ? named.where(eq(item.id, piece.itemId)) : named.innerJoin(copy, eq(copy.itemId, item.id)).where(eq(copy.id, piece.instanceId)));
  if (!kind || !durability(kind.maximum, 0)) return null;
  if (piece.characterId > 0) await lockEquipmentStateCharacterInTransaction(tx, piece.characterId);
  const [paid] = await tx.select({ id: campaignCharacterItemWear.id }).from(campaignCharacterItemWear).where(and(eq(campaignCharacterItemWear.characterId, piece.characterId), eq(campaignCharacterItemWear.cause, cause))).limit(1);
  const id = paid ? null : await exactCopy(tx, piece);
  const [now] = id ? await tx.select({ lost: copy.durabilityLost, owner: copy.characterId }).from(copy).where(eq(copy.id, id)).for("update") : [];
  if (!id || !now) return null;
  const maximum = kind.maximum!, lost = Math.min(Math.max(now.lost, maximum), now.lost + amount);
  if (lost === now.lost) return null;
  await tx.update(copy).set({ durabilityLost: lost, updatedAt: new Date() }).where(eq(copy.id, id));
  await tx.insert(campaignCharacterItemWear).values({ itemInstanceId: id, characterId: piece.characterId, encounterId, cause, reason, lostBefore: now.lost, lostAfter: lost });
  const after = durability(maximum, lost)!;
  return { characterId: now.owner, instanceId: id, name: kind.name, lost: lost - now.lost, broke: after.broken && now.lost < maximum, ...after };
}

/** What each worn piece took out of some damage, by its ownership key. Amounts round up once. */
export async function wearArmor(tx: Tx, characterId: number, pieces: Record<string, number>, cause: string, encounterId: number | null): Promise<Wear[]> {
  const result: Wear[] = [];
  for (const [key, amount] of Object.entries(pieces)) {
    const [kind, id] = key.split(":");
    if (kind !== "stack" && kind !== "instance") continue;
    const piece: Piece = kind === "instance" ? { characterId, instanceId: Number(id) } : { characterId, instanceId: null, itemId: Number(id), state: "worn" };
    const done = await wearDown(tx, piece, Math.ceil(Math.round(amount * 1e6) / 1e6), `${cause}:armor:${key}`, "It absorbed damage", encounterId);
    if (done) result.push(done);
  }
  return result;
}

/** What one copy has left. */
export async function pieceLeft(tx: Pick<Tx, "select">, instanceId: number): Promise<Durability | null> {
  const [piece] = await tx.select({ maximum: item.durability, lost: copy.durabilityLost }).from(copy).innerJoin(item, eq(item.id, copy.itemId)).where(eq(copy.id, instanceId));
  return piece ? durability(piece.maximum, piece.lost) : null;
}

/** Something broken can't be used to attack or defend until it is repaired. What has already begun goes on. */
export async function assertWhole(tx: Pick<Tx, "select">, instanceId: number): Promise<void> {
  const [piece] = await tx.select({ name: item.name, maximum: item.durability, lost: copy.durabilityLost, wears: campaign.gearWears }).from(copy).innerJoin(item, eq(item.id, copy.itemId))
    .innerJoin(campaignCharacter, eq(campaignCharacter.id, copy.characterId)).innerJoin(campaign, eq(campaign.id, campaignCharacter.campaignId)).where(eq(copy.id, instanceId));
  ensure(!piece || !durability(piece.maximum, piece.lost, piece.wears)?.broken, `${piece?.name} is broken. ${BROKEN}`);
}

/** What a piece has left, as the G.O.D. says: a repair, or a ruling. */
export async function setDurability(tx: Tx, { characterId, itemId, instanceId, left, reason, userId, encounterId }:
  { characterId: number; itemId: number; instanceId: number | null; left: number; reason: string; userId: string; encounterId: number | null }): Promise<Wear & { was: number }> {
  await lockEquipmentStateCharacterInTransaction(tx, characterId);
  const [kind] = await tx.select({ name: item.name, maximum: item.durability }).from(item).where(eq(item.id, itemId));
  ensure(kind && durability(kind.maximum, 0), "That has no Durability. Give the Item one in The Heavens → Equipment first.");
  const maximum = kind.maximum!;
  ensure(Number.isSafeInteger(left) && left >= 0 && left <= maximum, `Enter a whole number from 0 to ${maximum}.`);
  const [owned] = instanceId ? await tx.select({ id: copy.id }).from(copy).where(and(eq(copy.id, instanceId), eq(copy.characterId, characterId), eq(copy.itemId, itemId), isNull(copy.retiredAt))) : [];
  ensure(owned || !instanceId, "They don't have that any more.");
  ensure(instanceId || left < maximum, "That is as good as new already.");
  const states = instanceId ? [] : await tx.select({ state: worn.state }).from(worn).where(and(eq(worn.characterId, characterId), eq(worn.itemId, itemId)));
  const used = states.find(({ state }) => state === "wielded" || state === "worn")?.state as State | undefined;
  const id = owned?.id ?? await singleOut(tx, characterId, itemId, used ?? "inactive");
  ensure(id, "They don't have one of these outside a container. Take it out first.");
  const [now] = await tx.select({ lost: copy.durabilityLost }).from(copy).where(eq(copy.id, id)).for("update"), lost = maximum - left;
  ensure(now.lost !== lost, "That is what it has now.");
  await tx.update(copy).set({ durabilityLost: lost, updatedAt: new Date() }).where(eq(copy.id, id));
  await tx.insert(campaignCharacterItemWear).values({ itemInstanceId: id, characterId, encounterId, cause: `set:${crypto.randomUUID()}`, reason, lostBefore: now.lost, lostAfter: lost, setByUserId: userId });
  return { characterId, instanceId: id, name: kind.name, was: Math.max(0, maximum - now.lost), lost: lost - now.lost, broke: false, ...durability(maximum, lost)! };
}

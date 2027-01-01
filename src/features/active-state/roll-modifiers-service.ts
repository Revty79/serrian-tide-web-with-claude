import "server-only";

import { and, asc, eq, inArray, isNull } from "drizzle-orm";

import { campaignCharacterActiveModifier } from "@/db/realm-schema";
import { campaignSessionEncounterParticipant } from "@/db/tabletop-operations-schema";
import type { PercentileTargetModifier } from "@/features/tabletop-operations/percentile-resolution";

import type { ActiveHealthTransaction } from "./active-health-service";
import { isForNextRoll, modifierName, rollModifiersFor, withTemporaryAttributes, type RollModifierSource, type RollUse } from "./roll-modifiers";

type Saved = RollModifierSource & { id?: number; fromItem?: boolean };
type Local = { modifiers?: (RollModifierSource & { sourceName?: string; endedAt?: string; expiredAt?: string; expirationReason?: string })[] };

/** A Character or NPC keeps their modifiers on their record, a Creature in the fight it is in. */
async function current(tx: ActiveHealthTransaction, participantId: number, channels: string[]): Promise<Saved[]> {
  if (participantId > 0) return (await tx.select().from(campaignCharacterActiveModifier).where(and(eq(campaignCharacterActiveModifier.characterId, participantId),
    isNull(campaignCharacterActiveModifier.endedAt), inArray(campaignCharacterActiveModifier.modifierChannel, channels))).orderBy(asc(campaignCharacterActiveModifier.id)))
    .map(row => ({ id: row.id, channel: row.modifierChannel, targetKey: row.targetKey, amount: row.amount, label: row.label, fromItem: row.sourceKind === "item",
      ...(row.sourceKind === "god" ? {} : { from: row.sourceName }) }));
  const [row] = await tx.select({ state: campaignSessionEncounterParticipant.localStateJson }).from(campaignSessionEncounterParticipant)
    .where(eq(campaignSessionEncounterParticipant.characterId, participantId)).limit(1);
  return ((row?.state as Local | null)?.modifiers ?? []).filter(entry => !entry.endedAt && !entry.expiredAt && channels.includes(entry.channel))
    .map(({ channel, targetKey, amount, label, sourceName }) => ({ channel, targetKey, amount, label, ...(sourceName ? { from: sourceName } : {}) }));
}

/** What changes this roll of this person right now, for the roll's own list of bonuses and penalties. */
export async function readRollModifiersInTransaction(tx: ActiveHealthTransaction, participantId: number, use: RollUse): Promise<PercentileTargetModifier[]> {
  return rollModifiersFor(await current(tx, participantId, ["roll", "skill"]), use);
}

/** What Spells and the like add to or take from the damage of someone who fights without a weapon. Worn gear keeps its own rule. */
export async function readDamageModifiersInTransaction(tx: ActiveHealthTransaction, participantId: number): Promise<{ label: string; amount: number }[]> {
  return (await current(tx, participantId, ["damage"])).filter(({ fromItem }) => !fromItem).map(entry => ({ label: modifierName(entry), amount: entry.amount }));
}

export async function readTemporaryAttributesInTransaction<T extends Partial<Record<string, number>>>(tx: ActiveHealthTransaction, characterId: number, attributes: T): Promise<T> {
  return withTemporaryAttributes(attributes, await current(tx, characterId, ["attribute"]));
}

/** "+5% to the next roll" ends with the roll that used it. */
export async function spendNextRollModifiersInTransaction(tx: ActiveHealthTransaction, participantId: number, purpose: string, used: readonly PercentileTargetModifier[]): Promise<void> {
  if (!used.length) return;
  // Outside a fight a Spell is recorded as a Skill, and it uses what counts for the next attack roll.
  const kinds: readonly RollUse["kind"][] = purpose === "attack" || purpose === "defense" ? [purpose] : ["other", "attack"];
  const spent = (entry: RollModifierSource) => isForNextRoll(entry) && kinds.flatMap(kind => rollModifiersFor([entry], { kind })).some(one => used.some(({ label, kind, magnitude }) => label === one.label && kind === one.kind && magnitude === one.magnitude));
  if (participantId > 0) {
    const ids = (await current(tx, participantId, ["roll"])).filter(spent).map(({ id }) => id!);
    if (!ids.length) return;
    const { endModifierInTransaction } = await import("./active-effects-service");
    const { closeDurationBindingForEffectInTransaction } = await import("@/features/tabletop-operations/duration-lifecycle-service");
    for (const effectId of ids) {
      await endModifierInTransaction(tx, participantId, effectId, "Used by a roll.");
      await closeDurationBindingForEffectInTransaction(tx, { effectKind: "modifier", effectId, characterId: participantId, reason: "Used by a roll." });
    }
    return;
  }
  const where = eq(campaignSessionEncounterParticipant.characterId, participantId);
  const [row] = await tx.select({ state: campaignSessionEncounterParticipant.localStateJson }).from(campaignSessionEncounterParticipant).where(where).limit(1).for("update");
  const state = structuredClone(row?.state ?? {}) as Local;
  const ended = (state.modifiers ?? []).filter(entry => !entry.endedAt && !entry.expiredAt && spent({ ...entry, from: entry.sourceName }));
  if (!ended.length) return;
  for (const entry of ended) Object.assign(entry, { expiredAt: new Date().toISOString(), expirationReason: "Used by a roll." });
  await tx.update(campaignSessionEncounterParticipant).set({ localStateJson: state, updatedAt: new Date() }).where(where);
}

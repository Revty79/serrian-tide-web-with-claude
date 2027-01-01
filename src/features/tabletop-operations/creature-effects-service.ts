import "server-only";

import { and, eq } from "drizzle-orm";

import { campaignSessionEncounterParticipant as member } from "@/db/tabletop-operations-schema";
import type { ConditionApplyEffect, ModifierApplyEffect } from "@/features/mechanical-effects/models";

import { assertCombatWritableInTransaction } from "./combat-freeze-service";
import { captureCombatModifierTimingInTransaction, reconcileCombatModifierTimingInTransaction } from "./combat-modifier-timing-service";
import type { RuntimeIntegrationTransaction } from "./runtime-integration-service";

export type CreatureEffect = Record<string, unknown> & (ConditionApplyEffect | ModifierApplyEffect) & {
  sourceName?: string; appliedAt?: string; remainingValue?: number; endedAt?: string; expiredAt?: string };
export type CreatureEffects = { conditions?: CreatureEffect[]; modifiers?: CreatureEffect[] };
const listFor = (kind: CreatureEffect["kind"]) => kind === "condition.apply" ? "conditions" as const : "modifiers" as const;

/** A Creature keeps its conditions, bonuses and penalties in the fight it is in, in the order they came. */
async function change(tx: RuntimeIntegrationTransaction, encounterId: number, participantId: number, effect: CreatureEffect, edit: (state: CreatureEffects) => void) {
  await assertCombatWritableInTransaction(tx, encounterId);
  const where = and(eq(member.encounterId, encounterId), eq(member.characterId, participantId));
  const [row] = await tx.select({ kind: member.participantKind, state: member.localStateJson }).from(member).where(where).limit(1).for("update");
  if (row?.kind !== "creature" || !row.state || typeof row.state !== "object") throw new Error("The Creature is no longer in this fight.");
  const timing = effect.kind === "modifier.apply" ? await captureCombatModifierTimingInTransaction(tx, participantId, [effect]) : [];
  const state = structuredClone(row.state) as CreatureEffects & Record<string, unknown>;
  edit(state);
  await tx.update(member).set({ localStateJson: state, updatedAt: new Date() }).where(where);
  await reconcileCombatModifierTimingInTransaction(tx, timing);
}

export async function addCreatureEffectInTransaction(tx: RuntimeIntegrationTransaction, encounterId: number, participantId: number, effect: CreatureEffect) {
  const list = listFor(effect.kind);
  await change(tx, encounterId, participantId, effect, (state) => {
    state[list] = [...(Array.isArray(state[list]) ? state[list] : []), { ...effect, appliedAt: new Date().toISOString() }];
  });
}

/** `place` is its place in the list, which never changes: what has ended stays on record. */
export async function endCreatureEffectInTransaction(tx: RuntimeIntegrationTransaction, encounterId: number, participantId: number, kind: CreatureEffect["kind"], place: number, note: string) {
  const list = listFor(kind);
  const [row] = await tx.select({ state: member.localStateJson }).from(member).where(and(eq(member.encounterId, encounterId), eq(member.characterId, participantId))).limit(1).for("update");
  const effect = (row?.state as CreatureEffects | undefined)?.[list]?.[place];
  if (!effect || effect.endedAt || effect.expiredAt) throw new Error("That has already ended.");
  await change(tx, encounterId, participantId, effect, (state) => { Object.assign(state[list]![place]!, { endedAt: new Date().toISOString(), endNote: note }); });
  return effect;
}

import "server-only";

import { and, eq } from "drizzle-orm";
import type { db } from "@/db";
import { campaignSessionEncounterParticipant } from "@/db/tabletop-operations-schema";
import { applyAreaDamage, applyAreaHealing, applyFullBodyDamage, applyFullBodyHealing, applyMovingHealing } from "@/features/active-state/health-rules";
import type { ActiveHealthAnatomy, ActiveHealthState } from "@/features/active-state/models";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
type JsonObject = Record<string, unknown>;

function object(value: unknown): JsonObject {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value as JsonObject : {};
}

function poolKeyForSelection(snapshot: JsonObject, poolKey: string | null | undefined, hitLocationNumber: number | null | undefined): string {
  const explicit = poolKey?.trim();
  if (explicit) return explicit;
  if (Number.isSafeInteger(hitLocationNumber)) {
    const locations = Array.isArray(snapshot.hitLocations) ? snapshot.hitLocations.map(object) : [];
    const location = locations.find((entry) => entry.hitLocationNumber === hitLocationNumber);
    if (typeof location?.hpPoolCanonicalId === "string" && location.hpPoolCanonicalId.trim()) return location.hpPoolCanonicalId.trim();
  }
  throw new Error("Direct Creature Health application requires the exact HP Pool or Hit Location selection.");
}

function assertPool(snapshot: JsonObject, poolKey: string): void {
  const pools = Array.isArray(snapshot.hpPools) ? snapshot.hpPools.map(object) : [];
  if (!pools.some((entry) => entry.canonicalId === poolKey)) {
    throw new Error("The selected HP Pool is not part of this direct Creature occurrence's frozen anatomy.");
  }
}

/** A Creature in a fight keeps its Health with the fight. Same body and state as everyone else's, so the same rules apply. */
export function creatureOccurrenceBody(participantId: number, snapshotValue: unknown, healthValue: unknown): { anatomy: ActiveHealthAnatomy; state: ActiveHealthState } {
  const snapshot = object(snapshotValue), health = object(healthValue);
  const amount = (value: unknown) => typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : 0;
  const pools = (Array.isArray(snapshot.hpPools) ? snapshot.hpPools.map(object) : []).map((pool, sortOrder) => ({ key: String(pool.canonicalId), name: String(pool.poolName ?? ""),
    maximumHp: typeof pool.maximumHp === "number" ? pool.maximumHp : null, percentage: null, sortOrder }));
  const total = object(snapshot.core).totalHp;
  return {
    anatomy: { kind: "creature", totalMaximumHp: typeof total === "number" ? total : null, maximumHpNote: null, pools, hitLocations: [] },
    state: { characterId: participantId, totalDamage: amount(health.totalDamage), injuries: [],
      pools: Object.entries(object(health.poolDamage)).map(([poolKey, damage]) => ({ poolKey, poolNameSnapshot: pools.find(({ key }) => key === poolKey)?.name ?? poolKey, damage: amount(damage) })) },
  };
}

export async function resolveDirectCreaturePoolInTransaction(
  tx: Transaction,
  input: { encounterId: number; sceneId: number; sessionId: number; campaignId: number; participantId: number; poolKey?: string | null; hitLocationNumber?: number | null },
): Promise<string> {
  const [participant] = await tx.select({ kind: campaignSessionEncounterParticipant.participantKind, snapshot: campaignSessionEncounterParticipant.creatureSnapshotJson })
    .from(campaignSessionEncounterParticipant)
    .where(and(
      eq(campaignSessionEncounterParticipant.encounterId, input.encounterId),
      eq(campaignSessionEncounterParticipant.sceneId, input.sceneId),
      eq(campaignSessionEncounterParticipant.sessionId, input.sessionId),
      eq(campaignSessionEncounterParticipant.campaignId, input.campaignId),
      eq(campaignSessionEncounterParticipant.characterId, input.participantId),
    )).limit(1).for("update");
  if (!participant || participant.kind !== "creature" || !object(participant.snapshot)) throw new Error("The direct Creature occurrence anatomy is missing or malformed.");
  const key = poolKeyForSelection(object(participant.snapshot), input.poolKey, input.hitLocationNumber);
  assertPool(object(participant.snapshot), key);
  return key;
}

export async function applyDirectCreatureHealthInTransaction(
  tx: Transaction,
  input: { encounterId: number; sceneId: number; sessionId: number; campaignId: number; participantId: number; effectKind: "health.damage" | "health.heal"; amount: number; application: "area" | "full-body" | "moves-on"; poolKey?: string | null; hitLocationNumber?: number | null; partAmounts?: Record<string, number>; /** The part that healing which moves on starts with. */ first?: string },
): Promise<Record<string, unknown>> {
  if (input.participantId >= 0) throw new Error("Direct Creature state requires its negative occurrence-local participant key.");
  const [participant] = await tx.select({ kind: campaignSessionEncounterParticipant.participantKind, snapshot: campaignSessionEncounterParticipant.creatureSnapshotJson, localState: campaignSessionEncounterParticipant.localStateJson })
    .from(campaignSessionEncounterParticipant)
    .where(and(
      eq(campaignSessionEncounterParticipant.encounterId, input.encounterId),
      eq(campaignSessionEncounterParticipant.sceneId, input.sceneId),
      eq(campaignSessionEncounterParticipant.sessionId, input.sessionId),
      eq(campaignSessionEncounterParticipant.campaignId, input.campaignId),
      eq(campaignSessionEncounterParticipant.characterId, input.participantId),
    )).limit(1).for("update");
  if (!participant || participant.kind !== "creature" || !object(participant.snapshot) || !object(participant.localState)) throw new Error("The direct Creature occurrence-local state is missing or malformed.");
  const snapshot = object(participant.snapshot);
  const next = structuredClone(object(participant.localState));
  const health = object(next.health);
  const { anatomy, state } = creatureOccurrenceBody(input.participantId, snapshot, health);
  const poolKey = input.application !== "area" ? null : poolKeyForSelection(snapshot, input.poolKey, input.hitLocationNumber);
  if (poolKey !== null) assertPool(snapshot, poolKey);
  const after = input.effectKind === "health.damage"
    ? poolKey === null ? applyFullBodyDamage(state, anatomy, input.amount, input.partAmounts) : applyAreaDamage(state, anatomy, poolKey, input.amount)
    : input.application === "moves-on" ? applyMovingHealing(state, anatomy, input.amount, input.poolKey?.trim() || input.first)
    : poolKey === null ? applyFullBodyHealing(state, input.amount) : applyAreaHealing(state, anatomy, poolKey, input.amount);
  health.totalDamage = after.totalDamage;
  health.poolDamage = Object.fromEntries(after.pools.map((pool) => [pool.poolKey, pool.damage]));
  const lost = (pools: ActiveHealthState["pools"]) => pools.find((pool) => pool.poolKey === poolKey)?.damage ?? 0;
  const result: Record<string, unknown> = poolKey === null
    ? { kind: input.effectKind, scope: input.application, before: state.totalDamage, after: after.totalDamage }
    : { kind: input.effectKind, poolKey, before: lost(state.pools), after: lost(after.pools), totalDamage: after.totalDamage };
  next.health = health;
  const updated = await tx.update(campaignSessionEncounterParticipant).set({ localStateJson: next, updatedAt: new Date() }).where(and(
    eq(campaignSessionEncounterParticipant.encounterId, input.encounterId),
    eq(campaignSessionEncounterParticipant.sceneId, input.sceneId),
    eq(campaignSessionEncounterParticipant.sessionId, input.sessionId),
    eq(campaignSessionEncounterParticipant.campaignId, input.campaignId),
    eq(campaignSessionEncounterParticipant.characterId, input.participantId),
  )).returning({ characterId: campaignSessionEncounterParticipant.characterId });
  if (!updated.length) throw new Error("The direct Creature occurrence changed before Health could be applied.");
  return result;
}
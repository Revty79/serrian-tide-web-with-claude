import { effectiveCreatureSnapshotInTransaction } from '@/features/forms/effective-form-service';
import "server-only";
import { and, asc, eq } from "drizzle-orm";
import type { db } from "@/db";
import { campaignCharacter, campaignCreatureNpcProfile } from "@/db/realm-schema";
import { campaignSessionEncounterParticipant } from "@/db/tabletop-operations-schema";
import { readActiveHealthInTransaction, addInjuryInTransaction } from "@/features/active-state/active-health-service";
import type { OwnedEncounterRuntimeContext } from "./runtime-integration-service";
import { borrowedLives, combatConditionState, mayWake, onBorrowedLife } from "./combat-condition-state";
import { combatHealthOutcome, type CombatBody } from "./combat-health-outcome";
import { recordCombatConditionInTransaction } from "./combat-condition-service";
import { combatLimbConditions } from "./combat-limb-state";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
const object = (value: unknown): Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};

export async function lockMember(tx: Transaction, encounterId: number, participantId: number) {
  const [participant] = await tx.select({ local: campaignSessionEncounterParticipant.localStateJson, snapshot: campaignSessionEncounterParticipant.creatureSnapshotJson,
    npcKind: campaignCharacter.npcKind, persistentSnapshot: campaignCreatureNpcProfile.currentSnapshotJson }).from(campaignSessionEncounterParticipant)
    .leftJoin(campaignCharacter, eq(campaignCharacter.id, campaignSessionEncounterParticipant.characterId))
    .leftJoin(campaignCreatureNpcProfile, eq(campaignCreatureNpcProfile.characterId, campaignSessionEncounterParticipant.characterId))
    .where(and(eq(campaignSessionEncounterParticipant.encounterId, encounterId), eq(campaignSessionEncounterParticipant.characterId, participantId)))
    .limit(1).for("update", { of: campaignSessionEncounterParticipant });
  if (!participant) throw new Error("Damage outcome requires the exact Encounter participant.");
  return participant;
}

/** The Health someone in this fight has right now, one entry for each HP pool. */
export async function readBody(tx: Transaction, participantId: number, participant: Awaited<ReturnType<typeof lockMember>>): Promise<CombatBody> {
  if (participantId < 0) {
    const snapshot = object(participant.snapshot), health = object(object(participant.local).health), maximum = object(snapshot.core).totalHp;
    return {
      totalDamage: Number(health.totalDamage ?? 0),
      totalMaximumHp: typeof maximum === "number" ? maximum : null,
      pools: (Array.isArray(snapshot.hpPools) ? snapshot.hpPools.map(object) : []).map((pool) => ({ key: String(pool.canonicalId), name: String(pool.poolName ?? ""),
        maximumHp: typeof pool.maximumHp === "number" ? pool.maximumHp : null, damage: Number(object(health.poolDamage)[String(pool.canonicalId)] ?? 0) })),
      locations: (Array.isArray(snapshot.hitLocations) ? snapshot.hitLocations.map(object) : []).map((entry) => ({
        number: Number(entry.hitLocationNumber), name: String(entry.locationName ?? ""),
        poolKey: typeof entry.hpPoolCanonicalId === "string" ? entry.hpPoolCanonicalId : null, specialEffect: entry.locationEffect })),
    };
  }
  return readOwnBody(tx, participantId, participant.npcKind, participant.persistentSnapshot);
}

/** The same for a Character or an NPC anywhere, from their own sheet. */
export async function readOwnBody(tx: Transaction, characterId: number, npcKind: string | null, persistentSnapshot: string | null): Promise<CombatBody> {
  const health = await readActiveHealthInTransaction(tx, characterId, npcKind ?? "race");
  let locations: CombatBody["locations"] = health.anatomy.hitLocations.map((entry) => ({ number: entry.result, name: entry.name, poolKey: entry.poolKey, specialEffect: entry.locationEffect }));
  if (npcKind === "creature" && persistentSnapshot) {
    const snapshot = object(await effectiveCreatureSnapshotInTransaction(tx, characterId, JSON.parse(persistentSnapshot)));
    const authored = Array.isArray(snapshot.hitLocations) ? snapshot.hitLocations.map(object) : [];
    locations = locations.map((location) => ({ ...location, specialEffect: authored.find((entry) => entry.hitLocationNumber === location.number)?.locationEffect }));
  }
  return { totalDamage: health.view.totalDamage, totalMaximumHp: health.anatomy.totalMaximumHp, locations,
    pools: health.anatomy.pools.map((pool) => ({ key: pool.key, name: pool.name, maximumHp: pool.maximumHp,
      damage: health.state.pools.find((entry) => entry.poolKey === pool.key)?.damage ?? 0 })) };
}

function withLimbs(local: Record<string, unknown>, limbs: CombatBody["pools"], effectId: number | null) {
  const known = combatLimbConditions(local);
  const added = limbs.filter((limb) => !known.some((entry) => entry.poolKey === limb.key && !entry.recoveredAt));
  if (added.length) local.limbConditions = [...known, ...added.map((limb) => ({ poolKey: limb.key, name: limb.name,
    sourceEffectId: effectId, incapacitatedAt: new Date().toISOString() }))];
  return added;
}

async function recordFall(tx: Transaction, context: OwnedEncounterRuntimeContext, participantId: number, local: Record<string, unknown>,
  fall: { dead: boolean; reason: string; requestKey: string; effectId?: number; evidence: Record<string, unknown> }) {
  const known = combatConditionState(local).status;
  if (known === "dead") return;
  await recordCombatConditionInTransaction(tx, context, { participantId, status: fall.dead ? "dead" : "incapacitated", reason: fall.reason,
    requestKey: fall.requestKey, initiativeTreatment: fall.dead ? "preserve" : "zero", evidence: fall.evidence });
  if (!fall.dead && known === "incapacitated") return;
  const { recordCreatureDefeatFameInTransaction } = await import("./combat-fame-service");
  await recordCreatureDefeatFameInTransaction(tx, context, { participantId, effectId: fall.effectId,
    requestKey: "automatic-kill-fame:" + (fall.effectId ?? fall.requestKey), reason: fall.reason, automatic: true });
}

export async function recordCombatDamageOutcomeInTransaction(tx: Transaction, context: OwnedEncounterRuntimeContext,
  effect: { id: number; targetParticipantId: number; finalValueJson: unknown }, result: Record<string, unknown>) {
  const final = object(effect.finalValueJson);
  if (object(final.effect).kind !== "health.damage") return result;
  const application = object(final.application);
  const ordinary = object(application.ordinaryAttack);
  const ruling = object(ordinary.ruling);
  const participant = await lockMember(tx, context.encounterId, effect.targetParticipantId);
  const local = structuredClone(object(participant.local));
  const previousOutcome = (Array.isArray(local.damageOutcomes) ? local.damageOutcomes.map(object) : []).find((entry) => entry.effectId === effect.id);
  if (previousOutcome) return { ...result, combatOutcome: previousOutcome };
  const body = await readBody(tx, effect.targetParticipantId, participant);
  // Damage to one place is checked there. Damage to the whole body is checked everywhere.
  const poolKey = typeof application.poolKey === "string" ? application.poolKey : typeof result.poolKey === "string" ? result.poolKey : null;
  const found = combatHealthOutcome(body, poolKey, onBorrowedLife(local));
  const pool = found.pool ?? body.pools.find(({ key }) => key === poolKey) ?? null;
  const injuries = Array.isArray(local.injuries) ? [...local.injuries] : [];
  if (typeof ruling.injuryName === "string" && ruling.injuryName.trim()) {
    if (effect.targetParticipantId > 0) await addInjuryInTransaction(tx, { characterId: effect.targetParticipantId,
      name: ruling.injuryName, notes: String(ruling.reason), poolKey: String(application.poolKey),
      hitLocationNumber: Number(application.hitLocationNumber), damageAmount: Number(object(final.effect).amount) }, participant.npcKind ?? "race");
    injuries.push({ effectId: effect.id, name: ruling.injuryName, reason: ruling.reason, damageAmount: object(final.effect).amount,
      hitLocationNumber: application.hitLocationNumber, poolKey: application.poolKey, recordedByUserId: context.ownerUserId });
    local.injuries = injuries;
  }
  withLimbs(local, found.limbs, effect.id);
  const defeated = ruling.defeated === true || found.dead;
  const unconscious = !defeated && found.unconscious;
  const reason = defeated && !found.dead ? String(ruling.reason) : found.reason;
  const evidence = { effectId: effect.id, damageAmount: object(final.effect).amount, totalDamage: body.totalDamage, totalMaximumHp: body.totalMaximumHp,
    location: application.hitLocationNumber, poolKey: pool?.key ?? poolKey, locationMaximumHp: pool?.maximumHp ?? null, locationDamage: pool?.damage ?? 0,
    locationRemainingHp: pool?.maximumHp == null ? null : pool.maximumHp - pool.damage,
    rule: defeated && !found.dead ? "god-ruling" : found.rule,
    ruling: Object.keys(ruling).length ? ruling : null, defeated, dead: defeated, unconscious,
    limbIncapacitated: found.limbs.length > 0, limbName: found.limbs.map(({ name }) => name).join(", ") || null,
    locationConsequenceRequiresGodRuling: !defeated && !found.pool && !found.limbs.length && pool?.maximumHp != null && pool.damage >= pool.maximumHp };
  local.damageOutcomes = [...(Array.isArray(local.damageOutcomes) ? local.damageOutcomes : []), evidence];
  if (defeated && !local.defeat) local.defeat = { effectId: effect.id, recordedByUserId: context.ownerUserId,
    reason,
    defeatValueXp: typeof ruling.defeatValueXp === "number" ? ruling.defeatValueXp : null,
    credit: null, distribution: null, awards: [], recordedAt: new Date().toISOString() };
  await saveLocal(tx, context.encounterId, effect.targetParticipantId, local);
  if (defeated || unconscious) await recordFall(tx, context, effect.targetParticipantId, object(participant.local),
    { dead: defeated, reason, requestKey: `damage-effect:${effect.id}`, effectId: effect.id, evidence });
  return { ...result, combatOutcome: evidence };
}

async function saveLocal(tx: Transaction, encounterId: number, participantId: number, local: Record<string, unknown>) {
  await tx.update(campaignSessionEncounterParticipant).set({ localStateJson: local, updatedAt: new Date() })
    .where(and(eq(campaignSessionEncounterParticipant.encounterId, encounterId), eq(campaignSessionEncounterParticipant.characterId, participantId)));
}

/** Not all damage comes from an attack. Poison, fire and traps wear someone
 * down too, and people arrive already hurt. Compares everyone's Health with
 * the condition on record, and returns whoever got worse. */
export async function reviewCombatHealthInTransaction(tx: Transaction, context: OwnedEncounterRuntimeContext) {
  const members = await tx.select({ id: campaignSessionEncounterParticipant.characterId }).from(campaignSessionEncounterParticipant)
    .where(eq(campaignSessionEncounterParticipant.encounterId, context.encounterId)).orderBy(asc(campaignSessionEncounterParticipant.sortOrder));
  const changed: { participantId: number; status: "dead" | "incapacitated" | "limb" | "alive"; reason: string }[] = [];
  for (const { id } of members) {
    const participant = await lockMember(tx, context.encounterId, id);
    const local = structuredClone(object(participant.local)), known = combatConditionState(local);
    if (known.status === "dead") continue;
    const body = await readBody(tx, id, participant), found = combatHealthOutcome(body, null, onBorrowedLife(local));
    const over = borrowedLives(local).filter(({ status }) => status === "ended");
    if (over.length) {
      for (const life of over) life.status = "settled";
      found.reason = `${over[0].spell} is over. ${found.reason}`;
      await saveLocal(tx, context.encounterId, id, local);
      if (!found.dead) changed.push({ participantId: id, status: "alive", reason: `${over[0].spell} is over, and they live.` });
    }
    const limbs = withLimbs(local, found.limbs, null);
    const fell = found.dead || found.unconscious && (known.status === "able" || mayWake(local));
    if (!limbs.length && !fell) continue;
    if (found.dead && !local.defeat) local.defeat = { effectId: null, recordedByUserId: context.ownerUserId, reason: found.reason,
      defeatValueXp: null, credit: null, distribution: null, awards: [], recordedAt: new Date().toISOString() };
    await saveLocal(tx, context.encounterId, id, local);
    if (limbs.length) changed.push({ participantId: id, status: "limb", reason: limbs.map(({ name }) => name + " disabled").join(", ") });
    if (!fell) continue;
    changed.push({ participantId: id, status: found.dead ? "dead" : "incapacitated", reason: found.reason });
    await recordFall(tx, context, id, object(participant.local), { dead: found.dead, reason: found.reason,
      requestKey: `health:${id}:${known.revision + 1}`, evidence: { effectId: null, totalDamage: body.totalDamage, totalMaximumHp: body.totalMaximumHp,
        poolKey: found.pool?.key ?? null, locationMaximumHp: found.pool?.maximumHp ?? null, locationDamage: found.pool?.damage ?? null, rule: found.rule,
        defeated: found.dead, dead: found.dead, unconscious: found.unconscious } });
  }
  return changed;
}

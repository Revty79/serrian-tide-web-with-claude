import "server-only";
import { and, eq } from "drizzle-orm";
import { campaignCharacter, campaignCharacterActiveCondition } from "@/db/realm-schema";
import { campaign } from "@/db/campaign-schema";
import { campaignSessionEncounterParticipant as member, campaignSessionEncounterEffect as effect,
  campaignSessionEncounterEffectPlan as plan, campaignSessionEncounter as encounter } from "@/db/tabletop-operations-schema";
import { readActiveHealthInTransaction, persistActiveHealthStateInTransaction } from "@/features/active-state/active-health-service";
import { applyConditionInTransaction } from "@/features/active-state/active-effects-service";
import { bindPersistedEffectDurationInTransaction } from "./duration-lifecycle-service";
import { resolveManualActionEffectInTransaction } from "./action-effect-plan-service";
import { assertFrozenActionSourceSnapshot } from "./action-effect-bridge";
import { revivalOf } from "./combat-recovery-spells";
import { combatHealthOutcome } from "./combat-health-outcome";
import { lockMember, readBody } from "./combat-damage-outcome-service";
import { borrowedLives, combatBlockers, combatConditionState, combatObject as object, onBorrowedLife, recoveryDue } from "./combat-condition-state";
import { wakesUnasked } from "@/features/tabletop-battle/authority";
import { combatParticipationState } from "./combat-participation-service";
import { combatLimbConditions } from "./combat-limb-state";
import { assertCombatWritableInTransaction } from "./combat-freeze-service";
import { assertNoOpenDeclarationCheckpoint } from "./declaration-checkpoint-service";
import { loadInitiativeEngineInTransaction, persistInitiativeEngineInTransaction, lockOwnedEncounterRuntimeInTransaction,
  type OwnedEncounterRuntimeContext, type RuntimeIntegrationTransaction as Tx } from "./runtime-integration-service";
import type { ActionDeclarationActor } from "./action-declaration-service";

const records = (value: unknown) => Array.isArray(value) ? value.map(object) : [];
/** Owning duration services already authorize their writes. Reuse the same
 * encounter lock/context when an effect expires outside timeline advancement. */
export async function reconcileExpiredCombatRecoveryInTransaction(tx: Tx, encounterId: number, participantId?: number) {
  const [owner] = await tx.select({ userId: campaign.createdByUserId }).from(encounter)
    .innerJoin(campaign, eq(campaign.id, encounter.campaignId)).where(eq(encounter.id, encounterId));
  if (!owner) throw new Error("The bound recovery Encounter no longer exists.");
  const context = await lockOwnedEncounterRuntimeInTransaction(tx, encounterId, owner.userId);
  await reconcileCombatRecoveryInTransaction(tx, context, participantId);
}
async function targetRow(tx: Tx, encounterId: number, participantId: number) {
  const [row] = await tx.select({ id: member.participantId, local: member.localStateJson, snapshot: member.creatureSnapshotJson, npcKind: campaignCharacter.npcKind })
    .from(member).leftJoin(campaignCharacter, eq(campaignCharacter.id, member.characterId))
    .where(and(eq(member.encounterId, encounterId), eq(member.characterId, participantId))).for("update", { of: member });
  if (!row) throw new Error("Recovery requires the exact retained Encounter member.");
  return row;
}
async function conditionEnded(tx: Tx, id: number, conditionId: number, local: Record<string, unknown>) {
  if (id < 0) {
    const condition = records(local.conditions).find((entry) => entry.effectPlanEffectId === conditionId);
    return !!condition && !!(condition.expiredAt || condition.endedAt);
  }
  const [condition] = await tx.select().from(campaignCharacterActiveCondition)
    .where(and(eq(campaignCharacterActiveCondition.characterId, id), eq(campaignCharacterActiveCondition.id, conditionId)));
  return !!condition?.resolvedAt;
}

/** Recalculate blockers after owning effects finish. Ordinary healing only clears
 * HP exhaustion, never death or an unrelated condition. No action is executed.
 * Once nothing keeps someone unconscious, they wake at once only where the
 * G.O.D. automated conditions. Otherwise a recovery roll is due (ruling 9). */
export async function reconcileCombatRecoveryInTransaction(tx: Tx, context: OwnedEncounterRuntimeContext, participantId?: number) {
  const members = await tx.select({ id: member.characterId }).from(member).where(and(eq(member.encounterId, context.encounterId),
    ...(participantId === undefined ? [] : [eq(member.characterId, participantId)])));
  for (const { id } of members) {
    const row = await targetRow(tx, context.encounterId, id);
    let local = object(row.local);
    // Once the Spell is over, the wounds they have decide. Whoever looks at everyone's Health next says so.
    const lives = borrowedLives(local), over = [];
    for (const life of lives) if (life.status === "active" && await conditionEnded(tx, id, life.conditionId, local)) over.push(Object.assign(life, { status: "ended" }));
    if (over.length) {
      const lent = over.reduce((sum, life) => sum + (life.lent ?? 0), 0);
      local = { ...local, combatRevivals: lives };
      if (lent && id > 0) {
        const { anatomy, state } = await readActiveHealthInTransaction(tx, id, row.npcKind ?? "race");
        await persistActiveHealthStateInTransaction(tx, anatomy, { ...state, totalDamage: state.totalDamage + lent });
      } else if (lent) local.health = { ...object(local.health), totalDamage: Number(object(local.health).totalDamage ?? 0) + lent };
      await tx.update(member).set({ localStateJson: local }).where(eq(member.participantId, row.id));
    }
    const previous = combatConditionState(local), condition = object(local.combatCondition), blockers = combatBlockers(local);
    const limbs = combatLimbConditions(local);
    const health = id > 0 && (limbs.some((limb) => !limb.recoveredAt) || blockers.some((blocker) => !blocker.resolvedAt && ["total-hp-exhausted", "head-hp-zero", "whole-body-hp-zero"].includes(String(blocker.evidence?.rule))))
      ? await readActiveHealthInTransaction(tx, id, row.npcKind ?? "race") : null;
    const maximum = health?.anatomy.totalMaximumHp ?? object(object(row.snapshot).core).totalHp;
    const damage = health?.view.totalDamage ?? object(local.health).totalDamage;
    let changed = false;
    let limbsChanged = false;
    for (const limb of limbs.filter((entry) => !entry.recoveredAt)) {
      const poolMaximum = health ? health.anatomy.pools.find((entry) => entry.key === limb.poolKey)?.maximumHp
        : records(object(row.snapshot).hpPools).find((entry) => entry.canonicalId === limb.poolKey)?.maximumHp;
      const poolDamage = health?.state.pools.find((entry) => entry.poolKey === limb.poolKey)?.damage ?? object(object(local.health).poolDamage)[limb.poolKey] ?? 0;
      if (typeof poolMaximum === "number" && Number(poolDamage) < poolMaximum) {
        limb.recoveredAt = new Date().toISOString(); limbsChanged = true;
      }
    }
    if (limbsChanged) {
      local = { ...local, limbConditions: limbs };
      await tx.update(member).set({ localStateJson: local, updatedAt: new Date() }).where(eq(member.participantId, row.id));
    }
    for (const blocker of blockers.filter((entry) => !entry.resolvedAt && entry.status === "incapacitated" && !recoveryDue(entry))) {
      const ended = blocker.conditionId !== undefined && await conditionEnded(tx, id, blocker.conditionId, local);
      const totalRestored = typeof maximum === "number" && typeof damage === "number" && damage < maximum;
      const key = String(blocker.evidence?.poolKey);
      const poolMaximum = health ? health.anatomy.pools.find((entry) => entry.key === key)?.maximumHp
        : records(object(row.snapshot).hpPools).find((entry) => entry.canonicalId === key)?.maximumHp;
      const poolDamage = health?.state.pools.find((entry) => entry.poolKey === key)?.damage ?? object(object(local.health).poolDamage)[key] ?? 0;
      const poolRestored = ["head-hp-zero", "whole-body-hp-zero"].includes(String(blocker.evidence?.rule)) && typeof poolMaximum === "number" && Number(poolDamage) < poolMaximum
        && (typeof maximum !== "number" || totalRestored);
      const healed = blocker.evidence?.rule === "total-hp-exhausted" && totalRestored || poolRestored;
      if (ended || healed) { blocker.resolvedAt = new Date().toISOString(); blocker.resolution = "The owning effect/Health service resolved this blocker."; changed = true; }
    }
    if (previous.status === "incapacitated" && blockers.every((entry) => entry.resolvedAt || recoveryDue(entry))) {
      const due = blockers.filter((entry) => !entry.resolvedAt);
      if (await wakesUnasked(tx, context, id)) for (const blocker of due) {
        blocker.resolvedAt = new Date().toISOString(); blocker.resolution = "Woke at once, as the G.O.D. automated conditions."; changed = true;
      } else if (!due.length) {
        blockers.push({ key: `recovery-due:${previous.revision}`, status: "incapacitated", evidence: { rule: "recovery-due" },
          reason: "Nothing keeps them unconscious any more. A recovery roll or the G.O.D. decides whether they wake." });
        changed = true;
      }
    }
    const active = blockers.filter((entry) => !entry.resolvedAt);
    const status = active.some((entry) => entry.status === "dead") ? "dead" : active.some((entry) => entry.status === "defeated") ? "defeated" : active.length ? "incapacitated" : "able";
    if (changed || previous.status !== status) {
      await tx.update(member).set({ localStateJson: { ...local, combatCondition: { ...condition, blockers, status,
        reason: active.map(({ reason }) => reason).join(" ") || "Recovery effects resolved the mechanical blockers.", revision: previous.revision + 1,
        history: [...records(condition.history), { event: "effect-recovery-reconciled", previous, status, recordedAt: new Date().toISOString() }] } }, updatedAt: new Date() }).where(eq(member.participantId, row.id));
    }
    if (previous.status !== "able" && status === "able" && !combatParticipationState(local).departed && context.encounterStatus === "active") {
      const before = await loadInitiativeEngineInTransaction(tx, context.encounterId, true);
      if (before.runtime.status === "active" && before.participants.some((entry) => entry.characterId === id && entry.participationStatus === "suspended")) {
        await persistInitiativeEngineInTransaction(tx, context, before, { ...before,
          participants: before.participants.map((entry) => entry.characterId === id ? { ...entry, participationStatus: "active" as const } : entry) }, "correction");
      }
    }
  }
}

/** A Spell that brings back the dead has worked. The G.O.D. says who it reaches. */
export async function reviveInTransaction(tx: Tx, context: OwnedEncounterRuntimeContext, actor: ActionDeclarationActor,
  input: { planId: number; effectId: number; people: readonly number[]; rounds?: number; reason: string }) {
  if (actor.authority !== "god-owner") throw new Error("Only the G.O.D. can say who comes back to life.");
  await assertCombatWritableInTransaction(tx, context.encounterId); await assertNoOpenDeclarationCheckpoint(tx, context.encounterId);
  const [saved] = await tx.select().from(plan).where(and(eq(plan.id, input.planId), eq(plan.encounterId, context.encounterId))).for("update");
  const [outcome] = await tx.select().from(effect).where(and(eq(effect.id, input.effectId), eq(effect.planId, input.planId))).for("update");
  if (!saved || !outcome || outcome.status === "declined" || outcome.status === "manual-resolved" || !outcome.effectKey.startsWith("spell-revival:")) throw new Error("This Spell has nobody left to bring back.");
  const source = assertFrozenActionSourceSnapshot(saved.sourceSnapshotJson), revival = revivalOf(source.authoredData);
  if (!revival) throw new Error("This Spell doesn't bring back the dead at the caster's level.");
  const people = [...new Set(input.people)];
  if (!people.length || revival.limit !== null && people.length > revival.limit) throw new Error(revival.limit === 1 ? "This Spell brings back one person." : "Choose who comes back to life.");
  if (revival.borrowed !== (input.rounds !== undefined) || input.rounds !== undefined && (!Number.isSafeInteger(input.rounds) || input.rounds <= 0)) throw new Error("Enter how many Rounds the Spell lasts.");
  for (const id of people) {
    const person = await lockMember(tx, context.encounterId, id), local = structuredClone(object(person.local)), blockers = combatBlockers(local);
    if (!blockers.some((entry) => !entry.resolvedAt && ["dead", "defeated"].includes(entry.status))) throw new Error("Choose someone who has died.");
    const body = await readBody(tx, id, person);
    if (body.totalMaximumHp === null) throw new Error("Their sheet has no total Health. Enter it first.");
    // Back for good, the part that killed them has as much as they have. On borrowed life, every wound stays.
    const mended = new Map(revival.borrowed ? [] : body.pools.filter(({ key }) => combatHealthOutcome({ ...body, totalDamage: 0 }, key).pool)
      .map((pool) => [pool.key, Math.max(0, pool.maximumHp! - revival.health)]));
    const totalDamage = Math.max(0, body.totalMaximumHp - revival.health), lent = revival.borrowed ? Math.max(0, body.totalDamage - totalDamage) : 0;
    if (id > 0) {
      const { anatomy, state } = await readActiveHealthInTransaction(tx, id, person.npcKind ?? "race");
      await persistActiveHealthStateInTransaction(tx, anatomy, { ...state, totalDamage, pools: state.pools.map((pool) => ({ ...pool, damage: mended.get(pool.poolKey) ?? pool.damage })) });
    } else local.health = { ...object(local.health), totalDamage, poolDamage: { ...object(object(local.health).poolDamage), ...Object.fromEntries(mended) } };
    for (const blocker of blockers.filter((entry) => !entry.resolvedAt && (["dead", "defeated"].includes(entry.status) || recoveryDue(entry) || ["head-hp-zero", "total-hp-exhausted"].includes(String(entry.evidence?.rule)))))
      Object.assign(blocker, { resolvedAt: new Date().toISOString(), resolution: `${source.displayName}: ${input.reason}` });
    const earlier = borrowedLives(local).map((life) => ({ ...life, status: "settled" as const }));
    local.combatRevivals = earlier;
    if (revival.borrowed) {
      const lasting = { kind: "condition.apply" as const, name: source.displayName, description: `Alive only while the Spell lasts. What would still kill them when it ends does.${lent ? ` ${lent} of their Health is the Spell's and ends with it.` : ""}`, duration: { kind: "combat-rounds" as const, value: input.rounds! } };
      let conditionId = outcome.id;
      if (id > 0) {
        const condition = await applyConditionInTransaction(tx, { characterId: id, effect: lasting, source: { kind: "spell", id: source.identity, name: source.displayName }, sourceEffectKey: `revival:${outcome.id}` });
        conditionId = condition.id;
        await bindPersistedEffectDurationInTransaction(tx, context, { kind: "condition", id: condition.id, characterId: id, duration: condition.duration });
      } else local.conditions = [...records(local.conditions), { ...lasting, effectPlanEffectId: outcome.id, sourceName: source.displayName, appliedAt: new Date().toISOString() }];
      local.combatRevivals = [...earlier, { effectId: outcome.id, conditionId, spell: source.displayName, status: "active", ...lent && { lent } }];
    }
    await tx.update(member).set({ localStateJson: { ...local, combatCondition: { ...object(local.combatCondition), blockers } }, updatedAt: new Date() })
      .where(and(eq(member.encounterId, context.encounterId), eq(member.characterId, id)));
  }
  await resolveManualActionEffectInTransaction(tx, context, actor, saved.id, outcome.id, `Back to life: ${people.length}`, input.reason);
  for (const id of people) await reconcileCombatRecoveryInTransaction(tx, context, id);
}

/** Who in this fight lives only while a Spell lasts. */
export async function readBorrowedLivesInTransaction(tx: Tx, encounterId: number) {
  const members = await tx.select({ id: member.characterId, local: member.localStateJson }).from(member).where(eq(member.encounterId, encounterId));
  return members.filter(({ local }) => onBorrowedLife(local)).map(({ id }) => id);
}

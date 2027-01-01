import "server-only";
import type { db } from "@/db";
import type { ActionEffectPlanProposal, ActionEffectProposal, FrozenActionSourceSnapshot } from "@/features/tabletop-operations/action-effect-bridge";
import type { OwnedEncounterRuntimeContext } from "@/features/tabletop-operations/runtime-integration-service";
import { isPoison } from "@/features/poison/poison";
import { readPoisonStanding } from "@/features/poison/poison-service";
import { incomingFactsForEffect, incomingFactsFromFrozenSource } from "./source-facts";
import { readIncomingEffectEncounterTargetInTransaction } from "./incoming-effect-target-service";
import { resolveIncomingEffectProposal, incomingObject } from "./effect-proposal";
import type { IncomingEffectTarget } from "./models";
import type { MechanicalEffect } from "@/features/mechanical-effects";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** The hit that brought this along, such as the bite that carries a venom. */
function carrier(effects: readonly ActionEffectProposal[], { effectKey, targetParticipantId, finalValue }: ActionEffectProposal) {
  const bullet = /^weapon-hit:.*:bullet:(\d+):/.exec(effectKey)?.[1], hit = incomingObject(incomingObject(finalValue).application).weaponHit === true;
  const key = bullet ? `firearm-bullet:${bullet}` : hit ? `ordinary-attack:target:${targetParticipantId}` : "";
  // A hit that does no damage of its own, such as venom that is spat, says nothing about getting through.
  return effects.find((effect) => effect.effectKey === key && incomingObject(effect.calculatedValue).grossDamage !== 0);
}
/** What is already in the body. Nothing worn or natural stops it any more. */
const inside = (target: IncomingEffectTarget): IncomingEffectTarget => ({ ...target, protection: { ...target.protection, worn: [], natural: [], temporary: [] } });

export async function resolveIncomingEffectPlanInTransaction(tx: Transaction, context: OwnedEncounterRuntimeContext,
  source: FrozenActionSourceSnapshot, proposal: ActionEffectPlanProposal): Promise<ActionEffectPlanProposal> {
  const targets = new Map<string, IncomingEffectTarget>();
  const effects: ActionEffectProposal[] = [];
  for (const effect of proposal.effects) {
    const original = incomingObject(effect.finalValue).effect as MechanicalEffect | undefined, kind = original?.kind;
    if (effect.status === "declined" || !["health.damage", "condition.apply", "modifier.apply"].includes(String(kind))) { effects.push(effect); continue; }
    const key = `${effect.targetParticipantId}:${kind === "health.damage"}`;
    let target = targets.get(key);
    if (!target) {
      target = await readIncomingEffectEncounterTargetInTransaction(tx, context, effect.targetParticipantId, kind === "health.damage");
      targets.set(key, target);
    }
    const facts = incomingFactsForEffect(incomingFactsFromFrozenSource(source), original!, incomingObject(incomingObject(effect.authoredValue).instruction));
    if (!isPoison(facts.damageType)) { effects.push(resolveIncomingEffectProposal(effect, source, target)); continue; }
    const poison = { ...target, poison: await readPoisonStanding(tx, effect.targetParticipantId, context.encounterId) };
    // Armor that stops the whole bite keeps its venom out. Once the bite is through, armor no longer helps against the venom.
    const hit = original?.kind === "health.damage" && original.timing?.mode === "over-time" ? carrier(effects, effect) : undefined;
    effects.push(hit?.status === "declined" ? { ...effect, finalValue: null, applicationSupported: false, godReviewRequired: false, status: "declined", amendmentReason: "The hit didn't get through, so its poison didn't either." }
      : resolveIncomingEffectProposal(effect, source, hit ? inside(poison) : poison));
  }
  return { ...proposal, effects, status: effects.some(({ status }) => status === "requires-god-ruling") ? "requires-god-ruling" : proposal.status };
}

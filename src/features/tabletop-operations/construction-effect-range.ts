import type { FrozenActionAuthoredEffect } from './action-effect-bridge';
import type { SpellTargetGroup } from '@/features/spell-construction/spell-target-groups';
import { resolveSpellCombatRange, type SpellRangeSelections } from '@/features/spell-construction/combat-range';

export function freezeConstructionEffectRanges(effects: readonly FrozenActionAuthoredEffect[], groups: readonly SpellTargetGroup[], ranges: SpellRangeSelections, godAuthority: boolean): FrozenActionAuthoredEffect[] {
  return effects.map(effect => {
    const group = groups.find(group => group.id === effect.instruction.targetGroupId);
    if (!group) return effect;
    const target = group.kind === 'aoe' ? 'area' : effect.targetParticipantIds[0];
    const range = resolveSpellCombatRange(group, ranges[`${group.id}:${target}`], godAuthority);
    return { ...effect, requiresGodReview: effect.requiresGodReview || range.requiresRuling,
      instruction: { ...effect.instruction, spellRange: { ruleId: group.rangeRuleId ?? null, ...range, ...(range.requiresRuling && !effect.requiresGodReview ? { onlyRange: true } : {}) } } };
  });
}

type Range = { requiresRuling?: boolean; onlyRange?: boolean; ruleId?: string } | undefined;
const settled = (effect: FrozenActionAuthoredEffect, more = {}): FrozenActionAuthoredEffect => {
  const range = effect.instruction.spellRange as Range;
  return !range?.requiresRuling ? effect : { ...effect, requiresGodReview: !range.onlyRange,
    instruction: { ...effect.instruction, spellRange: { ruleId: range.ruleId, requiresRuling: false, reason: '', ...more } } };
};
/** A Spell that acts again in a later Round is where it was. Its range was settled the first time. */
export const settledRanges = (effects: readonly FrozenActionAuthoredEffect[]) => effects.map(effect => settled(effect));

/** The map already knows these distances, in feet, so nobody has to confirm the range. */
export function confirmMeasuredRanges(effects: readonly FrozenActionAuthoredEffect[], measured: Readonly<Record<string, number>>): FrozenActionAuthoredEffect[] {
  return effects.map(effect => {
    const target = effect.instruction.targetGroupKind === 'aoe' ? 'area' : effect.targetParticipantIds[0];
    const distanceFeet = measured[`${effect.instruction.targetGroupId}:${target}`];
    return distanceFeet === undefined ? effect : settled(effect, { evidence: { distanceFeet } });
  });
}

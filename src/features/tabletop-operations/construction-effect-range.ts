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

/** The map already knows these distances, in feet, so nobody has to confirm the range. */
export function confirmMeasuredRanges(effects: readonly FrozenActionAuthoredEffect[], measured: Readonly<Record<string, number>>): FrozenActionAuthoredEffect[] {
  return effects.map(effect => {
    const range = effect.instruction.spellRange as { requiresRuling?: boolean; onlyRange?: boolean; ruleId?: string } | undefined;
    const target = effect.instruction.targetGroupKind === 'aoe' ? 'area' : effect.targetParticipantIds[0];
    const distanceFeet = measured[`${effect.instruction.targetGroupId}:${target}`];
    if (!range?.requiresRuling || distanceFeet === undefined) return effect;
    return { ...effect, requiresGodReview: !range.onlyRange,
      instruction: { ...effect.instruction, spellRange: { ruleId: range.ruleId, requiresRuling: false, reason: '', evidence: { distanceFeet } } } };
  });
}

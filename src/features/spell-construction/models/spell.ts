import type { PractitionerLevel, SpellMastery } from './rules';
import type { ConditionApplyEffect, ModifierApplyEffect } from '@/features/mechanical-effects/models';

export const SPELL_SCHEMA_VERSION = 7;

export const TRADITIONS = [
  'Spellcraft/Talismanism/Faith',
  'Psionics',
  'Bardic Resonance',
] as const;

export type Tradition = (typeof TRADITIONS)[number];

export const SPELL_CASTING_SYSTEMS = [
  'Spellcraft',
  'Talismanism',
  'Faith',
  'Psyonics',
  'Bardic Resonance',
] as const;

export type SpellCastingSystem = (typeof SPELL_CASTING_SYSTEMS)[number];

export type SpellSide = 'allies' | 'enemies';

/** What lands on the parts of a body, so it can also be for the whole of it. */
export const FULL_BODY_EFFECTS: readonly string[] = ['damage', 'healing', 'transfer-life-force'];

export interface EffectSelection {
  id: string;
  ruleId: string;
  quantity: number;
  description?: string;
  /** Optional shared damage vocabulary for this Damage effect; never a calculation input. */
  damageType?: string;
  /** Without this, casting the Spell deals the damage. "weapon-hits" adds it to
   * each hit with a weapon. "later" is only dealt when its description happens. */
  damageApplication?: 'weapon-hits' | 'later';
  /** Without this, everyone the Spell reaches. In combat, "allies" is the caster's
   * side with the caster, and "enemies" the other side. */
  affects?: SpellSide;
  /** The amount counts for every part of the body instead of one. See FULL_BODY_EFFECTS. Costs double. */
  fullBody?: true;
  /** Optional explicit consequence; the construction rule still owns calculation. */
  runtimeApplication?: {
    effect: ConditionApplyEffect | ModifierApplyEffect;
    /** What the same part does besides, such as −2 Dexterity next to −2 Strength. */
    also?: (ConditionApplyEffect | ModifierApplyEffect)[];
    harmful?: boolean;
    durationSource?: 'explicit' | 'construction';
    /** It gives the same however many successes, also in a Spell that counts per success. */
    scaling?: 'fixed';
  };
}

export interface ScaledAddOnSelection {
  id: string;
  ruleId: string;
  quantity: number;
  description?: string;
}

export interface MultiTargetSelection {
  ruleId: string;
  additionalTargets: number;
  description?: string;
}

export interface ModifierSelection {
  id: string;
  ruleId: string;
  quantity: number;
  description?: string;
}

export interface SpellContainer {
  id: string;
  containerRuleId: string;
  effects: EffectSelection[];
  rangeRuleId?: string;
  rangeDescription?: string;
  shape?: ScaledAddOnSelection;
  durations: ScaledAddOnSelection[];
  multiTarget?: MultiTargetSelection;
  modifiers: ModifierSelection[];
  children: SpellContainer[];
}

export interface ProgressiveSpellStructure {
  containers: SpellContainer[];
  modifiers: ModifierSelection[];
}

export type ProgressiveChange =
  | { kind: 'add-container'; parentContainerId?: string; container: SpellContainer }
  | { kind: 'remove-container'; containerId: string }
  | { kind: 'set-container-rule'; containerId: string; containerRuleId: string }
  | { kind: 'add-effect'; containerId: string; effect: EffectSelection }
  | { kind: 'remove-effect'; containerId: string; effectId: string }
  | { kind: 'set-effect'; containerId: string; effect: EffectSelection }
  | { kind: 'set-range'; containerId: string; rangeRuleId?: string; rangeDescription?: string }
  | { kind: 'set-shape'; containerId: string; shape?: ScaledAddOnSelection }
  | { kind: 'add-duration'; containerId: string; duration: ScaledAddOnSelection }
  | { kind: 'remove-duration'; containerId: string; durationId: string }
  | { kind: 'set-duration'; containerId: string; duration: ScaledAddOnSelection }
  | { kind: 'set-multi-target'; containerId: string; multiTarget?: MultiTargetSelection }
  | { kind: 'add-modifier'; modifier: ModifierSelection }
  | { kind: 'remove-modifier'; modifierId: string }
  | { kind: 'set-modifier'; modifier: ModifierSelection };

export interface ProgressiveMilestone {
  level: PractitionerLevel;
  tierName: string;
  condition: string;
  description: string;
  notes: string;
  flavorLine: string;
  changes: ProgressiveChange[];
}

export interface ProgressiveSpellData {
  enabled: boolean;
  costMode: 'original-base';
  milestones: ProgressiveMilestone[];
}

export interface CalculationSnapshot {
  totalMana: number;
  castingTime: number;
  spellMastery: SpellMastery;
  calculatedAt: string;
  ruleProfileId: string;
  ruleProfileVersion: number;
}

export interface SpellDocument {
  schemaVersion: number;
  id: string;
  name: string;
  tradition: Tradition;
  castingSystem?: SpellCastingSystem;
  frameworkSkillId?: number;
  sphere: string;
  discipline: string;
  resonance: string;
  practitionerLevel?: PractitionerLevel;
  containers: SpellContainer[];
  modifiers: ModifierSelection[];
  description: string;
  notes: string;
  flavorLine: string;
  progressive: ProgressiveSpellData;
  calculation?: CalculationSnapshot;
  createdAt: string;
  modifiedAt: string;
}

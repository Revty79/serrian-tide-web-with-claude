import { formatRuntimeDuration } from "@/features/active-state/active-effects";
import type { ActiveManaPool } from "@/features/active-state/active-mana";
import { resolveActiveHealthView } from "@/features/active-state/health-rules";
import { hitPointsForMissingMana } from "@/features/active-state/life-for-mana";
import type {
  ActiveHealthAnatomy,
  ActiveHealthState,
  ActiveHealthView,
} from "@/features/active-state/models";
import {
  formatMechanicalEffectSummary,
  getMechanicalEffectRequirements,
  modifierChange,
  planMechanicalEffect,
  type MechanicalEffect,
  type MechanicalEffectApplication,
  type MechanicalEffectPlan,
} from "@/features/mechanical-effects";
import { tablePrice } from "@/features/spell-construction/at-the-table";
import { backlashOf } from "@/features/spell-construction/backlash";
import { castingTerms, usingComponents, type CastingTerms } from "@/features/spell-construction/casting-terms";
import type { RawCastingCircumstanceId } from "@/features/spell-construction/data/rawCastingRules";
import { calculateCastingCircumstance } from "@/features/spell-construction/engine/calculateCastingCircumstance";
import { calculatePractitioner } from "@/features/spell-construction/engine/calculatePractitioner";
import { calculateSpell } from "@/features/spell-construction/engine/calculateSpell";
import {
  hasProgressiveSpellModifier,
  resolveProgressiveSpellForLevel,
} from "@/features/spell-construction/engine/progressiveSpell";
import { validateSpell } from "@/features/spell-construction/engine/validateSpell";
import {
  adaptSpellToMechanicalEffects,
  type AdaptedSpellMechanicalEffect,
} from "@/features/spell-construction/mechanical-effects-adapter";
import { analyzeSpellTargetGroups, spellReach, type SpellReach } from "@/features/spell-construction/spell-target-groups";
import type { PractitionerLevel } from "@/features/spell-construction/models/rules";
import { calculatePerSuccessQuantity, type PercentileResolution } from "@/features/tabletop-operations/percentile-resolution";
import type {
  SpellCastingSystem,
  SpellDocument,
  SpellSide,
} from "@/features/spell-construction/models/spell";

export type SpellCastSourceRequest =
  | { kind: "catalog"; allocationId: number }
  | { kind: "personal"; savedSpellId: number }
  /** Made up during play, or a known one changed for the moment, with the tabletop Spell calculator. */
  | { kind: "table"; tableSpellId: number }
  | {
      kind: "raw-saved";
      savedSpellId: number;
      circumstance: RawCastingCircumstanceId;
    }
  | {
      kind: "raw-formula";
      document: unknown;
      circumstance: RawCastingCircumstanceId;
    };

export type LoadedSpellCastSource = {
  kind: SpellCastSourceRequest["kind"];
  identity: string;
  label: string;
  spell: SpellDocument;
  circumstance: RawCastingCircumstanceId;
  /** The Skill that is rolled: a Catalog Spell's own, also when it was changed for this casting. */
  allocationId?: number;
  /** The known Spell this one was changed from. The changes count from its price. */
  known?: SpellDocument;
};

export type SpellCastRuntimeSelections = {
  ranges?: import('@/features/spell-construction/combat-range').SpellRangeSelections;
  targetGroups: Record<string, number[]>;
  applications: Record<string, {
    poolKey?: string | null;
    hitLocationNumber?: number | null;
  }>;
  /** Chosen targets who are enemies, for Spells that treat the two sides differently. */
  enemies?: number[];
};

export type SpellCastRequest = {
  casterCharacterId: number;
  source: SpellCastSourceRequest;
  selections: SpellCastRuntimeSelections;
  /** What the G.O.D. says to roll, for a Spell that is not a Skill of its own. */
  target?: number;
  /** The caster is short of Mana and casts anyway. If the Spell works, it takes hit points for the rest. */
  risksLife?: boolean;
  /** How many of its components the caster uses. All of them when this is left out. */
  components?: number;
};

/** What a Spell takes from a caster who is short of Mana. Nothing when it fails. */
export type SpellLifeCost = {
  missingMana: number;
  hitPoints: number;
  /** What the caster has now. Null when nobody knows. */
  hitPointsLeft: number | null;
};

/** What the casting roll needs. A Spell that is a Skill uses its own percentage. */
export type SpellCastCheck = { label: string; target: number | null; fromGod: boolean };

export type SpellCastTargetContext = {
  characterId: number;
  campaignId: number;
  name: string;
  isNpc: boolean;
  npcKind: "race" | "creature";
  anatomy: ActiveHealthAnatomy;
  state: ActiveHealthState;
};

export type SpellCasterContext = {
  characterId: number;
  campaignId: number;
  name: string;
  system: SpellCastingSystem;
  practitionerLevel: PractitionerLevel;
  mana: ActiveManaPool;
};

export type SpellCastPlanStatus =
  | "ready"
  | "needs-selection"
  | "insufficient-mana"
  | "invalid";

export type SpellCastTargetGroup = {
  id: string;
  kind: "target" | "aoe";
  containerPath: readonly string[];
  label: string;
  rangeLabel: string | null;
  rangeRuleId?: string;
  shapeLabel: string | null;
  capacity: number | null;
  selfTargeted: boolean;
  automaticEffectIds: readonly string[];
  selectedTargetIds: number[];
  missingSelection: boolean;
};

export function analyzeAuthoredSpellTargetGroups(
  spell: SpellDocument,
  practitionerLevel: PractitionerLevel,
): SpellCastTargetGroup[] {
  const effectiveSpell = hasProgressiveSpellModifier(spell)
    ? resolveProgressiveSpellForLevel(spell, practitionerLevel).resolvedSpell
    : spell;
  const adapted = adaptSpellToMechanicalEffects(effectiveSpell);
  return analyzeSpellTargetGroups(effectiveSpell, adapted.effects).groups.map((group) => ({
    ...group,
    selectedTargetIds: [],
    missingSelection: true,
  }));
}

export type PlannedSpellCastApplication = {
  applicationKey: string;
  spellEffectId: string;
  ruleId: string;
  targetGroupId: string;
  targetCharacterId: number;
  targetName: string;
  order: number;
  application: MechanicalEffectApplication;
  plan: MechanicalEffectPlan;
  /** Until the casting roll says which part is hit. */
  awaitsRoll?: true;
};

export type PlannedSpellAutomaticEffect = {
  spellEffectId: string;
  ruleId: string;
  targetGroupId: string | null;
  summary: string;
  affects?: SpellSide;
};

export type PlannedSpellManualEffect = {
  spellEffectId: string;
  ruleId: string;
  title: string;
  description: string;
};

export type SpellCastTargetResult = {
  characterId: number;
  name: string;
  anatomy: ActiveHealthAnatomy;
  initialHealth: ActiveHealthView;
  finalHealth: ActiveHealthView;
};

export type SpellCastPlan = {
  status: SpellCastPlanStatus;
  ready: boolean;
  source: Omit<LoadedSpellCastSource, "spell" | "allocationId" | "known">;
  spell: { id: string; name: string; tradition: string };
  caster: Omit<SpellCasterContext, "mana">;
  castingCircumstance: RawCastingCircumstanceId;
  activeProgressiveTier: PractitionerLevel | null;
  currentMana: number;
  maximumMana: number;
  finalManaCost: number;
  manaAfterCast: number;
  /** Null when the caster has the Mana. */
  life: SpellLifeCost | null;
  finalInitiativeCost: number;
  finalOutOfCombatCastingTimeSeconds: number;
  warnings: string[];
  issues: string[];
  targetGroups: SpellCastTargetGroup[];
  reach: SpellReach;
  terms: CastingTerms;
  componentsUsed: number;
  /** The damage that hits the caster when a Spell with Backlash Risk fails. Empty when the G.O.D. decides what happens to them. */
  backlash: string[] | null;
  automaticEffects: PlannedSpellAutomaticEffect[];
  automaticApplications: PlannedSpellCastApplication[];
  manualEffects: PlannedSpellManualEffect[];
  targetResults: SpellCastTargetResult[];
  check: SpellCastCheck | null;
};

export type SpellCastAccessSubject = {
  userId: string;
  roles: readonly string[];
};

export type SpellCastAccessEntity = {
  characterId: number;
  campaignId: number;
  playerUserId: string;
  campaignOwnerUserId: string;
  isNpc: boolean;
  npcKind: "race" | "creature";
  isCampaignMember: boolean;
};

export function canInitiateSpellCast(
  subject: SpellCastAccessSubject,
  caster: SpellCastAccessEntity,
): boolean {
  if (
    subject.roles.includes("god") &&
    subject.userId === caster.campaignOwnerUserId
  ) {
    return caster.npcKind !== "creature";
  }
  return (
    subject.roles.includes("player") &&
    !caster.isNpc &&
    caster.isCampaignMember &&
    caster.playerUserId === subject.userId
  );
}

export function canTargetSpellCast(
  subject: SpellCastAccessSubject,
  caster: SpellCastAccessEntity,
  target: SpellCastAccessEntity,
): boolean {
  if (caster.campaignId !== target.campaignId) return false;
  if (
    subject.roles.includes("god") &&
    subject.userId === caster.campaignOwnerUserId &&
    subject.userId === target.campaignOwnerUserId
  ) {
    return true;
  }
  return (
    subject.roles.includes("player") &&
    caster.playerUserId === subject.userId &&
    caster.isCampaignMember &&
    !caster.isNpc &&
    !target.isNpc
  );
}

export function getSpellCastApplicationKey(
  spellEffectId: string,
  targetCharacterId: number,
): string {
  return `${spellEffectId}:${targetCharacterId}`;
}

export function resolveSpellCastTargetSelection(
  group: Pick<SpellCastTargetGroup, "id" | "capacity" | "selfTargeted">,
  casterCharacterId: number,
  supplied: readonly number[] = [],
): { selected: number[]; issue: string | null } {
  const selected = group.selfTargeted ? [casterCharacterId] : [...supplied];
  let issue: string | null = null;
  if (new Set(selected).size !== selected.length) issue = `Target group ${group.id} contains a duplicate Character target.`;
  if (!issue && group.selfTargeted && supplied.length > 0 && (supplied.length !== 1 || supplied[0] !== casterCharacterId)) {
    issue = `Self-range target group ${group.id} may only target the caster.`;
  }
  if (!issue && group.capacity !== null && selected.length > group.capacity) {
    issue = `Target group ${group.id} allows at most ${group.capacity} Character target${group.capacity === 1 ? "" : "s"}.`;
  }
  return { selected, issue };
}

/** Hit points make up for the Mana a caster doesn't have, by the owner's ruling of January 1, 2027. */
function lifeCost(manaCost: number, currentMana: number): SpellLifeCost | null {
  const missingMana = manaCost - currentMana;
  return missingMana > 0 ? { missingMana, hitPoints: hitPointsForMissingMana(missingMana), hitPointsLeft: null } : null;
}

function emptyPlan(input: {
  source: LoadedSpellCastSource;
  caster: SpellCasterContext;
  circumstance: RawCastingCircumstanceId;
  activeTier: PractitionerLevel | null;
  finalManaCost: number;
  finalInitiativeCost: number;
  finalOutOfCombatCastingTimeSeconds: number;
  warnings: string[];
  issues: string[];
}): SpellCastPlan {
  return {
    status: "invalid",
    ready: false,
    source: {
      kind: input.source.kind,
      identity: input.source.identity,
      label: input.source.label,
      circumstance: input.source.circumstance,
    },
    spell: {
      id: input.source.spell.id,
      name: input.source.spell.name,
      tradition: input.source.spell.tradition,
    },
    caster: {
      characterId: input.caster.characterId,
      campaignId: input.caster.campaignId,
      name: input.caster.name,
      system: input.caster.system,
      practitionerLevel: input.caster.practitionerLevel,
    },
    castingCircumstance: input.circumstance,
    activeProgressiveTier: input.activeTier,
    currentMana: input.caster.mana.currentMana,
    maximumMana: input.caster.mana.maximumMana,
    finalManaCost: input.finalManaCost,
    manaAfterCast: Math.max(0, input.caster.mana.currentMana - input.finalManaCost),
    life: lifeCost(input.finalManaCost, input.caster.mana.currentMana),
    finalInitiativeCost: input.finalInitiativeCost,
    finalOutOfCombatCastingTimeSeconds: input.finalOutOfCombatCastingTimeSeconds,
    warnings: input.warnings,
    issues: input.issues,
    targetGroups: [],
    reach: { leaveOut: 0, add: 0, sides: [] },
    terms: {},
    componentsUsed: 0,
    backlash: null,
    automaticEffects: [],
    automaticApplications: [],
    manualEffects: [],
    targetResults: [],
    check: null,
  };
}

/** An effect after a successful casting roll. "Per success" counts every success. Other damage gains one for each
 * success after the first. Fixed healing and other fixed amounts gain nothing. */
function withSuccesses(effect: MechanicalEffect, perSuccess: boolean, roll: PercentileResolution): MechanicalEffect {
  if (effect.kind !== "health.damage" && effect.kind !== "health.heal") return effect;
  if (perSuccess) return { ...effect, amount: calculatePerSuccessQuantity(roll, effect.amount).appliedQuantity };
  return effect.kind === "health.damage" ? { ...effect, amount: effect.amount + roll.additionalSuccesses } : effect;
}

export function planSpellCast(input: {
  source: LoadedSpellCastSource;
  caster: SpellCasterContext;
  selections?: SpellCastRuntimeSelections;
  targets?: readonly SpellCastTargetContext[];
  check?: SpellCastCheck;
  /** A failed roll only leaves something to plan when the Spell has Backlash Risk. Then it all goes to the caster. */
  roll?: PercentileResolution;
  risksLife?: boolean;
  components?: number;
}): SpellCastPlan {
  const selections = input.selections ?? { targetGroups: {}, applications: {} };
  const { components } = castingTerms(input.source.spell), componentsUsed = input.components ?? components?.count ?? 0;
  const spell = usingComponents(input.source.spell, componentsUsed);
  const progressive = hasProgressiveSpellModifier(spell)
    ? resolveProgressiveSpellForLevel(
        spell,
        input.caster.practitionerLevel,
      )
    : null;
  const effectiveSpell = progressive?.resolvedSpell ?? spell;
  const castingCalculation = progressive?.castingCalculation ?? calculateSpell(effectiveSpell);
  const validationCalculation = progressive?.resolvedConstructionCalculation
    ?? calculateSpell(effectiveSpell);
  const validation = validateSpell(effectiveSpell, undefined, validationCalculation);
  const { known } = input.source;
  const practitioner = calculatePractitioner(
    known ? tablePrice(effectiveSpell, known, effectiveSpell.practitionerLevel ?? input.caster.practitionerLevel) : castingCalculation,
    input.caster.practitionerLevel,
  ).calculation;
  const finalCast = calculateCastingCircumstance(
    practitioner,
    input.source.circumstance,
  );
  const warnings = validation.issues
    .filter(({ severity }) => severity === "WARNING")
    .map(({ message, explanation }) => `${message}: ${explanation}`);
  const validationErrors = validation.issues
    .filter(({ severity }) => severity === "ERROR")
    .map(({ message, explanation }) => `${message}: ${explanation}`);
  const base = {
    source: input.source,
    caster: input.caster,
    circumstance: input.source.circumstance,
    activeTier: progressive?.level ?? null,
    finalManaCost: finalCast.finalCastingMana,
    finalInitiativeCost: finalCast.finalCombatCastingTime,
    finalOutOfCombatCastingTimeSeconds: finalCast.finalOutOfCombatCastingTimeSeconds,
    warnings,
  };
  if (validationErrors.length) return emptyPlan({ ...base, issues: validationErrors });

  const adaptation = adaptSpellToMechanicalEffects(effectiveSpell);
  if (!adaptation.valid) {
    return emptyPlan({
      ...base,
      issues: adaptation.issues.map(({ message }) => message),
    });
  }

  // Only damage and healing can be multiplied here. The G.O.D. applies anything else that grows with each success.
  // Rounds and steps only count in a fight. On the sheet, nothing would ever end a bonus that lasts one Round.
  const byHand = ({ scaling, definition: { effect } }: AdaptedSpellMechanicalEffect) => effect.kind === "manual"
    || !!input.check && "duration" in effect && effect.duration.kind.startsWith("combat-")
    || !!input.check && scaling === "per-success" && effect.kind !== "health.damage" && effect.kind !== "health.heal";
  const terms = castingTerms(effectiveSpell), backlash = terms.backlash ? backlashOf(adaptation) : [];
  const strikesBack = input.roll?.succeeded === false, parts = strikesBack ? backlash : adaptation.effects;
  const automaticEffects = parts.filter((adapted) => !byHand(adapted));
  const manualEffects: PlannedSpellManualEffect[] = parts.flatMap((adapted) => {
    const effect = adapted.definition.effect;
    if (!byHand(adapted)) return [];
    return [{
      spellEffectId: adapted.spellEffectId,
      ruleId: adapted.ruleId,
      ...(effect.kind === "manual" ? { title: effect.title, description: effect.description }
        : "duration" in effect && adapted.scaling !== "per-success" ? { title: effect.kind === "modifier.apply" ? modifierChange(effect) : effect.description || effect.name,
          description: `${formatRuntimeDuration(effect.duration).label}. Rounds and steps only count in a fight, so the G.O.D. decides how long it helps here.` }
        : { title: "For each success", description: formatMechanicalEffectSummary(effect) }),
    }];
  });
  const targetAnalysis = analyzeSpellTargetGroups(effectiveSpell, automaticEffects);
  const issues: string[] = [];

  for (const effect of automaticEffects) {
    if (!targetAnalysis.groupByEffectId.has(effect.spellEffectId)) {
      issues.push(
        `${effect.spellEffectId} has no applicable Target or AoE container in its ancestry.`,
      );
    }
  }

  // What strikes back goes to the caster alone. Groups that do nothing then are still the ones that were chosen.
  if (!strikesBack) for (const suppliedGroupId of Object.keys(selections.targetGroups)) {
    if (!targetAnalysis.groups.some(({ id }) => id === suppliedGroupId)) {
      issues.push(`Runtime target selection references unknown target group ${suppliedGroupId}.`);
    }
  }

  const targetGroups: SpellCastTargetGroup[] = [];
  for (const authoredGroup of targetAnalysis.groups) {
    const { selected, issue } = resolveSpellCastTargetSelection(
      authoredGroup,
      input.caster.characterId,
      selections.targetGroups[authoredGroup.id],
    );
    targetGroups.push({ ...authoredGroup, selectedTargetIds: selected, missingSelection: selected.length === 0 });
    if (issue) issues.push(issue);
  }
  const plannedAutomaticEffects: PlannedSpellAutomaticEffect[] = automaticEffects.map(
    (adapted) => ({
      spellEffectId: adapted.spellEffectId,
      ruleId: adapted.ruleId,
      targetGroupId: targetAnalysis.groupByEffectId.get(adapted.spellEffectId) ?? null,
      summary: formatMechanicalEffectSummary(adapted.definition.effect),
      ...(adapted.affects ? { affects: adapted.affects } : {}),
    }),
  );

  const targetsById = new Map((input.targets ?? []).map((target) => [target.characterId, target]));
  const workingStates = new Map<number, ActiveHealthState>();
  const initialStates = new Map<number, ActiveHealthState>();
  const groupsById = new Map(targetGroups.map((group) => [group.id, group]));
  const automaticApplications: PlannedSpellCastApplication[] = [];
  const enemies = new Set(selections.enemies);
  if (enemies.has(input.caster.characterId)) issues.push("A caster cannot be their own enemy.");
  let order = 0;

  for (const adapted of automaticEffects) {
    const groupId = targetAnalysis.groupByEffectId.get(adapted.spellEffectId);
    const group = groupId ? groupsById.get(groupId) : null;
    if (!group || group.missingSelection && !strikesBack) continue;
    for (const targetCharacterId of strikesBack ? [input.caster.characterId] : group.selectedTargetIds) {
      if (adapted.affects && enemies.has(targetCharacterId) !== (adapted.affects === "enemies")) continue;
      const target = targetsById.get(targetCharacterId);
      if (!target) {
        issues.push(
          `Target Character ${targetCharacterId} was not loaded for target group ${group.id}.`,
        );
        continue;
      }
      if (target.campaignId !== input.caster.campaignId) {
        issues.push(`Target Character ${targetCharacterId} is outside the caster's Campaign.`);
        continue;
      }
      const applicationKey = getSpellCastApplicationKey(
        adapted.spellEffectId,
        targetCharacterId,
      );
      const selection = selections.applications[applicationKey] ?? {};
      // The casting roll picks the part that is hit, as it does in a fight.
      const rolled = !!input.check && adapted.definition.effect.kind === "health.damage"
        && getMechanicalEffectRequirements(adapted.definition.effect).includes("hit-location-or-hp-pool");
      const application: MechanicalEffectApplication = {
        targetCharacterId,
        poolKey: rolled ? null : selection.poolKey,
        hitLocationNumber: rolled ? input.roll ? input.roll.resultTotal % 10 : null : selection.hitLocationNumber,
      };
      if (!initialStates.has(targetCharacterId)) {
        initialStates.set(targetCharacterId, target.state);
        workingStates.set(targetCharacterId, target.state);
      }
      const currentState = workingStates.get(targetCharacterId) ?? target.state;
      const plan = planMechanicalEffect({
        effect: input.roll ? withSuccesses(adapted.definition.effect, adapted.scaling === "per-success", input.roll) : adapted.definition.effect,
        source: adapted.definition.source,
        application,
        health: { anatomy: target.anatomy, state: currentState },
      });
      automaticApplications.push({
        applicationKey,
        spellEffectId: adapted.spellEffectId,
        ruleId: adapted.ruleId,
        targetGroupId: group.id,
        targetCharacterId,
        targetName: target.name,
        order,
        application,
        plan,
        ...(rolled && !input.roll ? { awaitsRoll: true as const } : {}),
      });
      order += 1;
      if (plan.status === "invalid") {
        issues.push(...plan.issues.map(({ message }) => (
          `${adapted.spellEffectId} on ${target.name}: ${message}`
        )));
      } else if (plan.status === "ready" && plan.healthResult) {
        workingStates.set(targetCharacterId, plan.healthResult.nextState);
      }
    }
  }

  const expectedApplicationKeys = new Set(
    automaticApplications.map(({ applicationKey }) => applicationKey),
  );
  if (!strikesBack) for (const suppliedApplicationKey of Object.keys(selections.applications)) {
    if (!expectedApplicationKeys.has(suppliedApplicationKey)) {
      issues.push(`Runtime application selection ${suppliedApplicationKey} is not part of this cast.`);
    }
  }

  const targetResults: SpellCastTargetResult[] = [];
  for (const [characterId, initialState] of initialStates) {
    const target = targetsById.get(characterId)!;
    targetResults.push({
      characterId,
      name: target.name,
      anatomy: target.anatomy,
      initialHealth: resolveActiveHealthView(target.anatomy, initialState),
      finalHealth: resolveActiveHealthView(
        target.anatomy,
        workingStates.get(characterId) ?? initialState,
      ),
    });
  }

  const missingSelection = targetGroups.some(({ missingSelection }) => missingSelection)
    || automaticApplications.some(({ plan, awaitsRoll }) => plan.status === "needs-selection" && !awaitsRoll)
    || input.check?.target === null;
  const insufficientMana = !input.risksLife && input.caster.mana.currentMana < finalCast.finalCastingMana;
  const status: SpellCastPlanStatus = issues.length
    ? "invalid"
    : insufficientMana
      ? "insufficient-mana"
      : missingSelection
        ? "needs-selection"
        : "ready";

  return {
    ...emptyPlan({ ...base, issues }),
    status,
    ready: status === "ready",
    issues: insufficientMana && !issues.length
      ? [
          `This needs ${finalCast.finalCastingMana} Mana, and ${input.caster.name} has ${input.caster.mana.currentMana} ${input.caster.system} Mana.`,
        ]
      : issues,
    targetGroups,
    reach: spellReach(effectiveSpell),
    terms: { ...terms, ...(components ? { components } : {}) },
    componentsUsed,
    backlash: terms.backlash ? backlash.flatMap(({ definition: { effect } }) => effect.kind === "manual" ? [] : [formatMechanicalEffectSummary(effect)]) : null,
    automaticEffects: plannedAutomaticEffects,
    automaticApplications,
    manualEffects,
    targetResults,
    check: input.check ?? null,
  };
}

export type SpellCastExecutionResult = {
  success: true;
  spell: SpellCastPlan["spell"];
  caster: SpellCastPlan["caster"];
  source: SpellCastPlan["source"];
  castingCircumstance: RawCastingCircumstanceId;
  roll: Pick<PercentileResolution, "resultTotal" | "finalTarget" | "succeeded" | "totalSuccesses" | "criticalSuccess" | "criticalFailure">;
  /** Less than the Spell costs when it also took hit points. */
  manaSpent: number;
  /** Hit points that went into the Spell, and what is left of them. */
  life: { hitPoints: number; hitPointsLeft: number | null } | null;
  finalMana: ActiveManaPool;
  automaticEffects: Array<{
    applicationKey: string;
    spellEffectId: string;
    targetCharacterId: number;
    targetName: string;
    summary: string;
  }>;
  manualEffects: PlannedSpellManualEffect[];
  /** It failed and struck back at its caster. */
  backlash: boolean;
  targetResults: SpellCastTargetResult[];
};

export type SpellCastExecutionOperations = {
  loadAndPlan: () => Promise<SpellCastPlan>;
  /** Makes the casting roll. A success leaves something to apply, and so does a failure of a Spell with Backlash Risk. */
  roll: (plan: SpellCastPlan) => Promise<{ resolution: PercentileResolution; plan: SpellCastPlan | null }>;
  spendMana: (plan: SpellCastPlan, amount: number) => Promise<ActiveManaPool>;
  /** Takes the hit points and says how many are left. */
  takeLife: (plan: SpellCastPlan, hitPoints: number) => Promise<number | null>;
  applyAutomaticEffect: (
    application: PlannedSpellCastApplication,
  ) => Promise<void>;
};

export type SpellCastTransactionRunner = (
  operation: (
    operations: SpellCastExecutionOperations,
  ) => Promise<SpellCastExecutionResult>,
) => Promise<SpellCastExecutionResult>;

export async function executeSpellCastInTransaction(
  runTransaction: SpellCastTransactionRunner,
  confirmed: boolean,
): Promise<SpellCastExecutionResult> {
  if (!confirmed) throw new Error("Spell casting requires explicit confirmation.");
  return runTransaction(async (operations) => {
    const plan = await operations.loadAndPlan();
    if (!plan.ready || plan.status !== "ready") {
      throw new Error(plan.issues[0] ?? (
        plan.status === "needs-selection"
          ? "Spell casting is missing one or more required runtime selections."
          : plan.status === "insufficient-mana"
            ? "The caster does not have enough Current Mana."
            : "The Spell cast is invalid."
      ));
    }
    const manaSpent = Math.min(plan.finalManaCost, plan.currentMana);
    const finalMana = await operations.spendMana(plan, manaSpent);
    // A failed Spell has used its Mana too.
    const { resolution, plan: outcome } = await operations.roll(plan);
    const automaticEffects: SpellCastExecutionResult["automaticEffects"] = [];
    for (const application of outcome?.automaticApplications ?? []) {
      if (application.plan.status !== "ready") {
        throw new Error(
          `Automatic Spell application ${application.applicationKey} is no longer ready.`,
        );
      }
      await operations.applyAutomaticEffect(application);
      automaticEffects.push({
        applicationKey: application.applicationKey,
        spellEffectId: application.spellEffectId,
        targetCharacterId: application.targetCharacterId,
        targetName: application.targetName,
        summary: application.plan.summary,
      });
    }
    // Only a Spell that works takes its caster's life.
    const life = plan.life && resolution.succeeded
      ? { hitPoints: plan.life.hitPoints, hitPointsLeft: await operations.takeLife(plan, plan.life.hitPoints) }
      : null;
    return {
      success: true,
      spell: plan.spell,
      caster: plan.caster,
      source: plan.source,
      castingCircumstance: plan.castingCircumstance,
      roll: { resultTotal: resolution.resultTotal, finalTarget: resolution.finalTarget, succeeded: resolution.succeeded, totalSuccesses: resolution.totalSuccesses,
        criticalSuccess: resolution.criticalSuccess, criticalFailure: resolution.criticalFailure },
      manaSpent,
      life,
      finalMana,
      automaticEffects,
      manualEffects: outcome?.manualEffects ?? [],
      backlash: !resolution.succeeded && !!outcome,
      targetResults: outcome?.targetResults ?? [],
    };
  });
}

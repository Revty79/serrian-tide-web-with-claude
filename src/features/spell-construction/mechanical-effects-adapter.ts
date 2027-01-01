import {
  MECHANICAL_EFFECT_SCHEMA_VERSION,
  type MechanicalEffect,
  type MechanicalEffectDefinition,
  type MechanicalEffectSource,
  type RuntimeDuration,
  validateMechanicalEffect,
} from "@/features/mechanical-effects";

import { rulesById } from "./data/spellRules";
import { eachRound, type EachRound } from "./each-round";
import { normalizeDamageTypes } from "@/features/damage-types/damage-types";
import { resolveProgressiveSpellForLevel } from "./engine/progressiveSpell";
import { validateSpell } from "./engine/validateSpell";
import { normalizeSpellRuntimeApplication, STRUCTURED_RUNTIME_FAMILIES } from './runtime-application';
import type { PractitionerLevel } from "./models/rules";
import type {
  EffectSelection,
  SpellContainer,
  SpellDocument,
  SpellSide,
} from "./models/spell";

export type SpellMechanicalEffectAdapterIssue = {
  code:
    | "duplicate-effect-id"
    | "invalid-effect-id"
    | "invalid-effect-quantity"
    | "invalid-damage-type"
    | "unknown-effect-rule"
    | "invalid-mechanical-effect";
  message: string;
  spellEffectId: string | null;
  ruleId: string | null;
  containerId: string | null;
  containerPath: readonly string[];
};

export type AdaptedSpellMechanicalEffect = {
  spellEffectId: string;
  ruleId: string;
  containerId: string;
  containerPath: readonly string[];
  definition: MechanicalEffectDefinition;
  damageType?: string;
  harmful?: boolean;
  scaling?: 'fixed' | 'per-success';
  affects?: SpellSide;
  /** It acts again every Round while the Spell lasts. */
  eachRound?: EachRound;
};

/** Frozen per-effect source metadata; the universal Health effect stays unchanged. */
export function spellEffectSourceMetadata(entry: AdaptedSpellMechanicalEffect) {
  return {
    spellEffectId: entry.spellEffectId,
    ruleId: entry.ruleId,
    containerPath: entry.containerPath,
    ...(entry.harmful === undefined ? {} : { harmful: entry.harmful }),
    ...(entry.affects ? { affects: entry.affects } : {}),
    ...(entry.eachRound ? { eachRound: entry.eachRound } : {}),
    construction: true,
    ...(entry.ruleId === "damage" ? { damageType: entry.damageType ?? "" } : {}),
  };
}

export type SpellMechanicalEffectsAdapterResult =
  | {
      valid: true;
      source: MechanicalEffectSource;
      effects: AdaptedSpellMechanicalEffect[];
      issues: [];
    }
  | {
      valid: false;
      source: MechanicalEffectSource;
      effects: [];
      issues: SpellMechanicalEffectAdapterIssue[];
    };

type LocatedSpellEffect = {
  effect: EffectSelection;
  containerId: string;
  containerPath: string[];
  containers: SpellContainer[];
};

function locateSpellEffects(containers: readonly SpellContainer[]): LocatedSpellEffect[] {
  const located: LocatedSpellEffect[] = [];
  const visit = (container: SpellContainer, ancestors: SpellContainer[]) => {
    const containers = [...ancestors, container];
    const containerPath = containers.map(entry => entry.id);
    for (const effect of container.effects) {
      located.push({ effect, containerId: container.id, containerPath, containers });
    }
    for (const child of container.children) visit(child, containers);
  };
  for (const container of containers) visit(container, []);
  return located;
}

function issueFor(
  located: LocatedSpellEffect,
  code: SpellMechanicalEffectAdapterIssue["code"],
  message: string,
): SpellMechanicalEffectAdapterIssue {
  return {
    code,
    message,
    spellEffectId: located.effect.id || null,
    ruleId: located.effect.ruleId || null,
    containerId: located.containerId,
    containerPath: located.containerPath,
  };
}

function manualEffectFor(
  effect: EffectSelection,
  rule: NonNullable<ReturnType<typeof rulesById.effects.get>>,
): MechanicalEffect {
  const authoredDescription = effect.description?.trim();
  return {
    kind: "manual",
    title: `${rule.name} — Manual G.O.D. Resolution`,
    description: [
      STRUCTURED_RUNTIME_FAMILIES.includes(rule.id)
        ? `${rule.name} (${rule.id}) needs an explicitly authored runtime Condition or Modifier, or Manual G.O.D. resolution.`
        : `${rule.name} (${rule.id}) is not automated by the current Mechanical Effects vocabulary.`,
      `Quantity: ${effect.quantity}.`,
      `Rule definition: ${rule.definition}`,
      `Rule guidance: ${rule.usageGuidance}`,
      authoredDescription
        ? `Authored effect description (not mechanically interpreted): ${authoredDescription}`
        : null,
    ].filter((line): line is string => Boolean(line)).join("\n"),
  };
}

/** A part outside the container with the duration lasts as long as the rest, when the Spell has only one. */
const nearestDurations = ({ containers }: LocatedSpellEffect, spell: SpellDocument) =>
  [...containers].reverse().find(container => container.durations.length)?.durations ?? onlyDurations(spell.containers);

/** How long the Spell's own durations make it last. A Round or a step can linger for more steps. */
function constructionDuration(located: LocatedSpellEffect, spell: SpellDocument): RuntimeDuration | null {
  const nearest = nearestDurations(located, spell);
  const lingering = nearest.filter(({ ruleId, quantity }) => ruleId === 'lingering' && Number.isSafeInteger(quantity) && quantity > 0);
  const others = nearest.filter(entry => !lingering.includes(entry)), linger = lingering[0]?.quantity ?? 0;
  if (lingering.length > 1 || others.length > 1) return null;
  const lasts = others[0]?.ruleId;
  if (lasts === 'combat-round') return { kind: 'combat-rounds', value: 1, ...(linger ? { linger } : {}) };
  if (lasts === 'combat-step') return { kind: 'combat-steps', value: 1 + linger };
  return linger && (!lasts || lasts === 'instantaneous') ? { kind: 'combat-steps', value: linger } : null;
}
function onlyDurations(containers: readonly SpellContainer[]): SpellContainer['durations'] {
  const every = (entries: readonly SpellContainer[]): SpellContainer['durations'][] => entries.flatMap(entry => [...entry.durations.length ? [entry.durations] : [], ...every(entry.children)]);
  const found = every(containers), key = (durations: SpellContainer['durations']) => durations.map(({ ruleId, quantity }) => `${ruleId}:${quantity}`).sort().join();
  return new Set(found.map(key)).size === 1 ? found[0]! : [];
}

/** Everything one part of a Spell does. Most do one thing. */
function mechanicalEffectsFor(located: LocatedSpellEffect, spell: SpellDocument): MechanicalEffect[] {
  const { effect } = located;
  if (effect.ruleId === 'damage' || effect.ruleId === 'healing' || !effect.runtimeApplication) return [mechanicalEffectFor(located)];
  const runtime = normalizeSpellRuntimeApplication(effect.ruleId, effect.runtimeApplication)!, effects = [runtime.effect, ...runtime.also ?? []];
  if (runtime.durationSource !== 'construction') return effects;
  const duration = constructionDuration(located, spell);
  return duration ? effects.map(entry => ({ ...entry, duration })) : [{ kind: 'manual', title: `${rulesById.effects.get(effect.ruleId)!.name} — Manual G.O.D. Resolution`,
    description: 'The selected construction duration has no unambiguous Condition/Modifier lifecycle. Instantaneous, absent or multiple durations require an explicit runtime duration or a G.O.D. ruling.' }];
}

function mechanicalEffectFor(located: LocatedSpellEffect): MechanicalEffect {
  const { effect } = located;
  const rule = rulesById.effects.get(effect.ruleId);
  if (!rule) throw new Error(`Unknown Spell effect rule ${JSON.stringify(effect.ruleId)}.`);

  if (effect.ruleId === "damage" && effect.damageApplication) {
    const amount = `${effect.quantity} ${effect.damageType ? effect.damageType + " " : ""}damage`, when = effect.description?.trim();
    return effect.damageApplication === "weapon-hits"
      ? { kind: "manual", title: "Damage added to a weapon", description: [`Adds ${amount} to each hit with the chosen weapon while the Spell lasts.`, when].filter(Boolean).join("\n") }
      : { kind: "manual", title: "Damage that comes later", description: [`${amount}, only when this happens. Casting the Spell doesn't deal it.`, when].filter(Boolean).join("\n") };
  }
  if (effect.ruleId === "damage") {
    return { kind: "health.damage", amount: effect.quantity, application: "localized" };
  }
  if (effect.ruleId === "healing") {
    if (effect.healingScope) {
      return { kind: "health.heal", amount: effect.quantity, scope: effect.healingScope };
    }
    return {
      kind: "manual",
      title: "Healing — Application Unspecified",
      description: [
        `Healing amount: ${effect.quantity}.`,
        "Healing Application has not been defined as Full Body or Area.",
        "Spell configuration or manual G.O.D. resolution is required.",
        effect.description?.trim()
          ? `Authored effect description (not mechanically interpreted): ${effect.description.trim()}`
          : null,
      ].filter((line): line is string => Boolean(line)).join("\n"),
    };
  }
  return manualEffectFor(effect, rule);
}

/** The confirmed scaling contract is Spell-wide, including nested modifiers. */
export function spellConstructionScaling(spell: SpellDocument): 'fixed' | 'per-success' {
  const modifiers = [...spell.modifiers];
  const visit = (containers: SpellContainer[]) => { for (const container of containers) { modifiers.push(...container.modifiers); visit(container.children); } };
  visit(spell.containers);
  return modifiers.some(entry => entry.ruleId === 'per-success-assignment' && entry.quantity > 0)
    && !modifiers.some(entry => entry.ruleId === 'static-assignment' && entry.quantity > 0) ? 'per-success' : 'fixed';
}

export function adaptSpellToMechanicalEffects(
  spell: SpellDocument,
): SpellMechanicalEffectsAdapterResult {
  const source: MechanicalEffectSource = {
    kind: "spell",
    id: spell.id,
    name: spell.name,
  };
  const locatedEffects = locateSpellEffects(spell.containers);
  const issues: SpellMechanicalEffectAdapterIssue[] = [];
  const seenIds = new Set<string>();

  for (const located of locatedEffects) {
    try { normalizeSpellRuntimeApplication(located.effect.ruleId, located.effect.runtimeApplication); }
    catch (error) { issues.push(issueFor(located, 'invalid-mechanical-effect', error instanceof Error ? error.message : 'Invalid runtime application.')); }
    if (located.effect.damageType !== undefined) {
      try {
        if (located.effect.ruleId !== "damage") throw new Error("Damage Type belongs only to a Spell Damage effect.");
        normalizeDamageTypes(located.effect.damageType, { multiple: true, label: "Spell Damage Type" });
      } catch (error) {
        issues.push(issueFor(located, "invalid-damage-type", error instanceof Error ? error.message : "Invalid Spell Damage Type."));
      }
    }
    if (!located.effect.id.trim()) {
      issues.push(issueFor(located, "invalid-effect-id", "Spell effect identity must not be blank."));
    } else if (seenIds.has(located.effect.id)) {
      issues.push(issueFor(
        located,
        "duplicate-effect-id",
        `Spell effect identity ${JSON.stringify(located.effect.id)} occurs more than once.`,
      ));
    } else {
      seenIds.add(located.effect.id);
    }
    if (!rulesById.effects.has(located.effect.ruleId)) {
      issues.push(issueFor(
        located,
        "unknown-effect-rule",
        `Spell effect rule ${JSON.stringify(located.effect.ruleId)} is not in the active rule profile.`,
      ));
    }
  }

  const locationsByEffectId = new Map(
    locatedEffects.map((located) => [located.effect.id, located]),
  );
  const spellValidation = validateSpell(spell);
  for (const validationIssue of spellValidation.issues) {
    if (
      validationIssue.severity !== "ERROR" ||
      !validationIssue.componentId ||
      !validationIssue.id.startsWith("effect-quantity:") &&
        !validationIssue.id.startsWith("effect-single-quantity:")
    ) {
      continue;
    }
    const located = locationsByEffectId.get(validationIssue.componentId);
    if (located) {
      issues.push(issueFor(located, "invalid-effect-quantity", validationIssue.explanation));
    }
  }

  if (issues.length) return { valid: false, source, effects: [], issues };

  const effects: AdaptedSpellMechanicalEffect[] = [];
  const scaling = spellConstructionScaling(spell);
  for (const located of locatedEffects) for (const [index, effect] of mechanicalEffectsFor(located, spell).entries()) {
    const validation = validateMechanicalEffect(effect);
    if (!validation.valid) {
      return {
        valid: false,
        source,
        effects: [],
        issues: [issueFor(
          located,
          "invalid-mechanical-effect",
          validation.issues.map(({ message }) => message).join(" "),
        )],
      };
    }
    // Bonuses, penalties and conditions last by themselves. Damage added to a weapon waits for its hits.
    const again = ["health.damage", "health.heal", "manual"].includes(effect.kind) && !located.effect.damageApplication
      ? eachRound(located.effect.description, nearestDurations(located, spell)) : undefined;
    effects.push({
      spellEffectId: index ? `${located.effect.id}/${index + 1}` : located.effect.id,
      ruleId: located.effect.ruleId,
      containerId: located.containerId,
      containerPath: located.containerPath,
      scaling: located.effect.runtimeApplication?.scaling ?? scaling,
      ...(located.effect.affects ? { affects: located.effect.affects } : {}),
      ...(again ? { eachRound: again } : {}),
      ...(located.effect.runtimeApplication?.harmful === undefined ? {} : { harmful: located.effect.runtimeApplication.harmful }),
      ...(located.effect.ruleId === "damage" && located.effect.damageType !== undefined ? {
        damageType: normalizeDamageTypes(located.effect.damageType, { multiple: true }),
      } : {}),
      definition: {
        schemaVersion: MECHANICAL_EFFECT_SCHEMA_VERSION,
        effect: validation.effect,
        source,
      },
    });
  }
  return { valid: true, source, effects, issues: [] };
}

export function adaptProgressiveSpellToMechanicalEffects(
  spell: SpellDocument,
  practitionerLevel: PractitionerLevel,
): SpellMechanicalEffectsAdapterResult {
  const { resolvedSpell } = resolveProgressiveSpellForLevel(spell, practitionerLevel);
  return adaptSpellToMechanicalEffects(resolvedSpell);
}

import { MODIFIER_ATTRIBUTE_KEYS, type ConditionApplyEffect, type ModifierApplyEffect, type TemporaryModifierChannel } from "@/features/mechanical-effects/models";
import { createEmptyProgressiveSpellData } from "./data/progressiveRules";
import type { RawCastingCircumstanceId } from "./data/rawCastingRules";
import { rulesById } from "./data/spellRules";
import { calculateCastingCircumstance, type CastingCircumstanceCalculation } from "./engine/calculateCastingCircumstance";
import { calculatePractitioner, type PractitionerBaseValues } from "./engine/calculatePractitioner";
import { calculateSpell, type SpellCalculation } from "./engine/calculateSpell";
import { getSpellMastery } from "./engine/mastery";
import { hasProgressiveSpellModifier, resolveProgressiveSpellForLevel } from "./engine/progressiveSpell";
import type { PractitionerLevel } from "./models/rules";
import type { EffectSelection, SpellContainer, SpellDocument } from "./models/spell";

// The tabletop Spell calculator: a Spell that someone makes up during play, or one they know that they change for one
// casting. The prices are those of the Spell creator. A changed Spell costs what the known one costs, plus what its new
// parts cost and less what its old parts did.

type Change = Readonly<{ key: string; label: string; each: number; channel?: TemporaryModifierChannel; targetKey?: string }>;
const changeOfRolls: readonly string[] = ["attack", "defense", "all"];
const onRolls = (key: string, label: string): readonly Change[] => [{ key, label, channel: "roll", targetKey: key, each: 5 },
  { key: `successes:${key}`, label: `${label}, in successes`, channel: "roll", targetKey: `successes:${key}`, each: 1 }];
/** What a Buff or Debuff can change by itself. Each step of it is 5% on rolls, or 1 success for twice the Mana, or 1 point.
 * What the site has no number for stays a condition that the G.O.D. sees. */
const buffs: readonly Change[] = [
  ...onRolls("attack", "Attack rolls"), ...onRolls("defense", "Defense rolls"), ...onRolls("all", "Every roll"),
  { key: "damage", label: "Damage", channel: "damage", targetKey: "self", each: 1 },
  { key: "soak", label: "Soak", channel: "soak", targetKey: "self", each: 1 },
  ...MODIFIER_ATTRIBUTE_KEYS.map(key => ({ key, label: key, channel: "attribute" as const, targetKey: key, each: 1 })),
  ...["Morale", "Resistance", "Resilience", "Coordination", "Stealth", "Perception"].map(label => ({ key: label.toLowerCase(), label, each: 5 })),
];
const initiative: readonly Change[] = [{ key: "initiative", label: "Initiative", channel: "initiative", targetKey: "self", each: 1 }];
const gives: Readonly<Record<string, readonly [sign: 1 | -1, changes: readonly Change[]]>> = {
  buff: [1, buffs], debuff: [-1, buffs], "accelerate-hasten": [1, initiative], "decelerate-slow": [-1, initiative],
};
export const changesFor = (ruleId: string): readonly Change[] => gives[ruleId]?.[1] ?? [];

function without<T extends object, K extends keyof T>(value: T, ...keys: K[]): Omit<T, K> {
  const rest = { ...value };
  for (const key of keys) delete rest[key];
  return rest;
}

/** Which of those changes a part makes, or "" when the G.O.D. applies it. */
export function changeOf({ ruleId, runtimeApplication }: EffectSelection): string {
  const effect = runtimeApplication?.effect;
  return !effect ? "" : changesFor(ruleId).find(({ key, channel, targetKey }) => effect.kind === "modifier.apply" ? effect.channel === channel && effect.targetKey === targetKey
    : !channel && effect.name.endsWith(`% ${key}`))?.key ?? "";
}
/** The same change counted the other way: in percent or in successes. */
export const inSuccessesKey = (key: string): string => key.startsWith("successes:") ? key.slice("successes:".length) : changeOfRolls.includes(key) ? `successes:${key}` : "";
export function withChange(part: EffectSelection, key: string, spellName: string): EffectSelection {
  const rest = without(part, "runtimeApplication"), had = part.runtimeApplication, change = changesFor(part.ruleId).find(entry => entry.key === key);
  if (!change) return rest;
  const sign = gives[part.ruleId]![0], amount = sign * change.each * part.quantity, duration = had?.effect.duration ?? { kind: "combat-steps", value: 1 }, label = spellName.trim() || "New Spell";
  const effect: ModifierApplyEffect | ConditionApplyEffect = change.channel ? { kind: "modifier.apply", label, channel: change.channel, targetKey: change.targetKey!, amount, duration }
    : { kind: "condition.apply", name: `${amount > 0 ? "+" : "−"}${Math.abs(amount)}% ${change.key}`, description: label, duration };
  return { ...rest, runtimeApplication: { ...had ?? { durationSource: "construction" }, effect, harmful: sign < 0 } };
}
/** A part with another size in the Spell creator. What it changes follows, unless someone set another amount. */
export function resizedPart(part: EffectSelection, quantity: number): EffectSelection {
  const next = { ...part, quantity }, key = changeOf(part), does = part.runtimeApplication?.effect;
  if (!does || !key) return next;
  const name = does.kind === "modifier.apply" ? does.label : does.description, same = withChange(part, key, name).runtimeApplication!.effect;
  const follows = same.kind === "modifier.apply" ? does.kind === same.kind && does.amount === same.amount : does.kind === same.kind && does.name === same.name;
  return follows ? withChange(next, key, name) : next;
}

/** A part with another size. What a known part does grows or shrinks with it. When that doesn't come out even,
 * the G.O.D. says what it does. */
export function resized(part: EffectSelection, quantity: number, spellName: string, known?: EffectSelection): EffectSelection {
  if (known?.ruleId !== part.ruleId) return withChange({ ...part, quantity }, changeOf(part), spellName);
  const rest = without(part, "runtimeApplication"), does = known.runtimeApplication;
  if (!does) return { ...rest, quantity };
  const grown = [does.effect, ...does.also ?? []].map(effect => effect.kind === "modifier.apply" ? { ...effect, amount: effect.amount * quantity / known.quantity } : effect);
  if (grown.some(effect => effect.kind === "modifier.apply" && (!Number.isInteger(effect.amount) || !effect.amount))) return { ...rest, quantity };
  const [effect, ...also] = grown;
  return { ...rest, quantity, runtimeApplication: { ...does, effect: effect!, ...does.also ? { also } : {} } };
}

/** A known Spell as it opens at the table: what it is at the caster's level. */
export function openAtTable(known: SpellDocument, level: PractitionerLevel): SpellDocument {
  const spell = without(hasProgressiveSpellModifier(known) ? resolveProgressiveSpellForLevel(known, level).resolvedSpell : known, "calculation");
  return structuredClone({ ...spell, practitionerLevel: level, modifiers: spell.modifiers.filter(({ ruleId }) => ruleId !== "progressive-spell"), progressive: createEmptyProgressiveSpellData() });
}

/** What the Spell costs before the caster's level and circumstance count. */
export function tablePrice(spell: SpellDocument, known: SpellDocument | null, level: PractitionerLevel): Required<PractitionerBaseValues> {
  const now = calculateSpell(spell), paid: SpellCalculation | null = known && (hasProgressiveSpellModifier(known) ? resolveProgressiveSpellForLevel(known, level).castingCalculation : calculateSpell(known));
  const mana = known ? paid!.totalMana + now.totalMana - calculateSpell(openAtTable(known, level)).totalMana : now.totalMana;
  return { baseSpellManaCost: mana, baseSpellMastery: getSpellMastery(mana), castingTimeAdjustment: now.castingTimeAdjustment };
}
export function castAtTable(spell: SpellDocument, known: SpellDocument | null, level: PractitionerLevel, circumstance: RawCastingCircumstanceId): CastingCircumstanceCalculation {
  return calculateCastingCircumstance(calculatePractitioner(tablePrice(spell, known, level), level).calculation, circumstance);
}

export const everyContainer = (containers: readonly SpellContainer[]): SpellContainer[] => containers.flatMap(entry => [entry, ...everyContainer(entry.children)]);
export const everyPart = (spell: Pick<SpellDocument, "containers">): EffectSelection[] => everyContainer(spell.containers).flatMap(({ effects }) => effects);

/** What counts of a Spell that someone sends. A known Spell keeps its own name, text and everything its parts do.
 * Nobody can send an effect that the price doesn't pay for. */
export function settleAtTable(sent: SpellDocument, known: SpellDocument | null): SpellDocument {
  const had = new Map(known ? everyPart(known).map(part => [part.id, part]) : []), name = known?.name ?? sent.name.trim();
  const settle = (container: SpellContainer): SpellContainer => ({ ...container, children: container.children.map(settle), effects: container.effects.map(part => {
    const own = had.get(part.id), { affects, damageType, fullBody } = part;
    const chosen = { ...affects ? { affects } : {}, ...damageType ? { damageType } : {}, ...fullBody ? { fullBody } : {} };
    if (own?.ruleId === part.ruleId) return resized({ ...without(own, "affects", "damageType", "fullBody"), ...chosen }, part.quantity, name, own);
    return withChange({ id: part.id, ruleId: part.ruleId, quantity: part.quantity, ...chosen }, changeOf(part), name);
  }) });
  return structuredClone({ ...without(known ?? sent, "calculation"), name, containers: sent.containers.map(settle), modifiers: sent.modifiers.filter(({ ruleId }) => ruleId !== "progressive-spell"), progressive: createEmptyProgressiveSpellData() });
}

export type TableChange = Readonly<{ kind: "added" | "removed" | "changed"; text: string; mana: number }>;
const sizes = (spell: SpellDocument) => new Map<string, string>([...everyContainer(spell.containers), spell].flatMap(entry => [
  ...entry.modifiers.map(({ id, quantity }) => [id, String(quantity)] as const),
  ..."effects" in entry ? [
    ...entry.effects.map(({ id, ruleId, quantity }) => [id, rulesById.effects.get(ruleId)?.stacking === "scalable" ? String(quantity) : ""] as const),
    ...entry.durations.map(({ id, ruleId, quantity }) => [id, rulesById.durations.get(ruleId)?.stacking === "scalable" ? String(quantity) : ""] as const),
    ...entry.shape ? [[`${entry.id}:shape`, entry.shape.quantity ? `+${entry.shape.quantity}` : "base size"] as const] : [],
    ...entry.multiTarget ? [[`${entry.id}:multi-target`, String(entry.multiTarget.additionalTargets)] as const] : [],
  ] : [],
]));
const notes = (spell: SpellDocument, other: SpellDocument, whole = new Set(everyPart(other).filter(({ fullBody }) => fullBody).map(({ id }) => id))) => new Map(everyPart(spell).map(part => [part.id, [part.damageType, part.affects && `${part.affects} only`,
  part.fullBody ? "the whole body" : part.ruleId === "healing" ? "one part, and what is left moves on" : whole.has(part.id) && "one part", changesFor(part.ruleId).find(({ key }) => key === changeOf(part))?.label].filter(Boolean).join(", ")]));

/** Everything that is different, each with what it adds to the cost or takes off. */
export function changesAtTable(from: SpellDocument, to: SpellDocument): TableChange[] {
  const lines = (spell: SpellDocument, other: SpellDocument) => {
    const size = sizes(spell), note = notes(spell, other);
    return new Map(calculateSpell(spell).breakdown.map(({ id, label, cost }) => [id, { label, mana: cost, size: size.get(id) ?? "", note: note.get(id) ?? "" }]));
  };
  const was = lines(from, to), now = lines(to, from), many = ({ label, size }: { label: string; size: string }) => size && size !== "1" && size !== "base size" ? `${label} ${size}` : label;
  return [
    ...[...was].flatMap(([id, before]): TableChange[] => {
      const after = now.get(id);
      if (!after) return [{ kind: "removed", text: many(before), mana: -before.mana }];
      const text = before.label !== after.label ? `${before.label} → ${after.label}` : before.size !== after.size ? `${after.label}: ${before.size} → ${after.size}`
        : before.note !== after.note ? `${after.label}: ${after.note || "everyone"}` : "";
      return text ? [{ kind: "changed", text, mana: after.mana - before.mana }] : [];
    }),
    ...[...now].flatMap(([id, after]): TableChange[] => was.has(id) ? [] : [{ kind: "added", text: many(after), mana: after.mana }]),
  ];
}

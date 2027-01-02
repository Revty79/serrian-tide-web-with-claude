import { inSuccesses } from "@/features/mechanical-effects/models";
import type { PercentileTargetModifier } from "@/features/tabletop-operations/percentile-resolution";

/** What is being rolled. A modifier for every roll counts for each of them. Casting a Spell is an attack roll: −10% accuracy
 * makes Spells harder to land (the owner, January 1, 2027). A Dodge is a defense roll, and the only one a modifier for Dodge rolls counts for. */
export type RollUse = Readonly<{ kind: "attack" | "defense" | "other"; dodge?: boolean; skillIds?: readonly number[] }>;
export type RollModifierSource = Readonly<{ channel: string; targetKey: string; amount: number; label: string; from?: string }>;

const next = "next:";
export const isForNextRoll = ({ channel, targetKey }: Pick<RollModifierSource, "channel" | "targetKey">) => channel === "roll" && targetKey.startsWith(next);

/** The bonuses and penalties that count for this roll. Each is listed by itself and they add up (ruling 46):
 * +10%, +15% and −5% give +20%. */
export function rollModifiersFor(modifiers: readonly RollModifierSource[], use: RollUse): PercentileTargetModifier[] {
  return modifiers.flatMap(modifier => {
    const { channel, targetKey, amount } = modifier;
    const counts = channel === "roll"
      ? ["all", use.kind, ...use.dodge ? ["dodge"] : []].includes(targetKey.split(":").at(-1)!)
      : channel === "skill" && !!use.skillIds?.some(id => targetKey === `skill:${id}`);
    return counts && amount ? [{ kind: amount > 0 ? "bonus" as const : "penalty" as const, label: modifierName(modifier), magnitude: Math.abs(amount), ...inSuccesses(modifier) ? { successes: true as const } : {} }] : [];
  });
}

/** Where it comes from, for example the name of the Spell. */
export const modifierName = ({ from, label }: Pick<RollModifierSource, "from" | "label">) => (from && from !== label ? `${from}: ${label}` : label).slice(0, 160);

/** Strength and the other Attributes with what is on them for now. An Attribute never goes below 0. */
export function withTemporaryAttributes<T extends Partial<Record<string, number>>>(attributes: T, modifiers: readonly Pick<RollModifierSource, "channel" | "targetKey" | "amount">[]): T {
  const changed = { ...attributes } as Record<string, number | undefined>;
  for (const { channel, targetKey, amount } of modifiers) {
    const value = changed[targetKey];
    if (channel === "attribute" && typeof value === "number" && Number.isFinite(value)) changed[targetKey] = value + amount;
  }
  for (const key of Object.keys(changed)) if (changed[key] !== attributes[key]) changed[key] = Math.max(0, changed[key]!);
  return changed as T;
}

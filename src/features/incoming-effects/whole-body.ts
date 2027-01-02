import type { IncomingEffectInput, IncomingEffectResolution } from "./models";
import { absorbed } from "@/features/durability/rules";
import { resolveIncomingEffect } from "./resolve-incoming-effect";

/** Damage to the whole body reaches every part once (owner's ruling, December 31, 2026).
 * Armor lowers it only in the parts it covers, so each part gets its own amount.
 * A part whose locations are protected differently has none: the G.O.D. decides that one. */
export function resolveWholeBodyDamage(supplied: IncomingEffectInput): IncomingEffectResolution {
  const whole = resolveIncomingEffect({ ...supplied, hitLocationKey: null });
  const locations = supplied.target.applicationLocations?.filter(({ poolKey }) => poolKey) ?? [];
  // Nothing depends on the place, or something else is wrong as well.
  if (whole.status !== "requires-god-ruling" || !locations.length || whole.issues.some(({ code }) => code !== "hit-location-required")) return whole;

  const results = locations.map((location) => ({ ...location, result: resolveIncomingEffect({ ...supplied, hitLocationKey: String(location.number) }) }));
  const issues = results.flatMap(({ result }) => result.issues);
  const healing = results.some(({ result }) => result.finalEffect?.disposition === "absorbed");
  if (issues.length || healing) {
    const known = new Set<string>();
    const open = issues.filter(({ code, message }) => !known.has(code + message) && known.add(code + message));
    if (healing) open.push({ code: "whole-body-absorption", stage: "interaction", sourceIds: [], message: "This body turns the damage into healing. Say how much it heals, and where." });
    return { ...whole, issues: open, explanation: open.map(({ message }) => `G.O.D. review: ${message}`) };
  }

  const parts = new Map<string, { name: string; amounts: Set<number> }>();
  for (const { poolKey, name, result } of results) {
    const part = parts.get(poolKey!) ?? { name, amounts: new Set<number>() };
    part.amounts.add(result.finalEffect!.damage);
    parts.set(poolKey!, part);
  }
  const amounts = [...parts].map(([poolKey, part]) => ({ poolKey, name: part.name, damage: part.amounts.size === 1 ? [...part.amounts][0] : null }));
  // One blow, so a piece that covers several parts wears once.
  const worn: Record<string, number> = {};
  for (const { result } of results) for (const [key, amount] of Object.entries(absorbed(result).worn)) worn[key] = Math.max(worn[key] ?? 0, amount);
  const explanation = amounts.map(({ name, damage }) => `${name}: ${damage ?? "to be decided"} damage.`);
  const open = amounts.filter(({ damage }) => damage === null).map(({ name }) => ({ code: "part-protection", stage: "worn" as const, sourceIds: [],
    message: `Only some of the ${name} is protected. Enter the damage that reaches it.` }));
  if (open.length) return { ...whole, parts: amounts, absorbed: worn, issues: open, explanation: [...explanation, ...open.map(({ message }) => `G.O.D. review: ${message}`)] };

  const highest = results.reduce((most, entry) => entry.result.finalEffect!.damage > most.result.finalEffect!.damage ? entry : most);
  return { ...highest.result, status: "resolved", input: whole.input, parts: amounts, absorbed: worn, explanation };
}

/** What each part loses, or nothing to say when every part loses the same. */
export function partAmounts(resolution: IncomingEffectResolution, decided?: number): Record<string, number> | undefined {
  const amounts = resolution.parts?.map(({ poolKey, damage }) => [poolKey, damage ?? decided ?? 0] as const);
  return amounts && new Set(amounts.map(([, damage]) => damage)).size > 1 ? Object.fromEntries(amounts) : undefined;
}

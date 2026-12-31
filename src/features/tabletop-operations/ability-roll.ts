/**
 * An Ability asks for an activation roll only when that is written down: a set roll target,
 * a choice left to the G.O.D., or words about a roll in its own text. Everything else just works.
 */
export type AbilityRoll = "automatic" | "fixed-roll" | "manual";

const ROLL_WORDS = /\b(?:roll(?:s|ed|ing)?|checks?)\b/i;

export function abilityRoll(authored: { resolutionMode: AbilityRoll; fixedRollTarget: number | null } | null | undefined,
  ...texts: Array<string | null | undefined>): AbilityRoll {
  if (authored) return authored.resolutionMode === "fixed-roll" && authored.fixedRollTarget === null ? "manual" : authored.resolutionMode;
  return texts.some((text) => text && ROLL_WORDS.test(text)) ? "manual" : "automatic";
}

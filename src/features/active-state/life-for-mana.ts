/** What life is worth, by the owner's ruling of January 1, 2027: 25 Mana for a hit point, 50 for a point of Constitution. */
export const MANA_FOR_LIFE = { "hit-points": 25, constitution: 50 } as const;
export type LifeKind = keyof typeof MANA_FOR_LIFE;

export function requireLifeAmount(kind: LifeKind, amount: number): number {
  if (!Object.hasOwn(MANA_FOR_LIFE, kind)) throw new Error("Choose hit points or Constitution.");
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    throw new Error(`Give a whole number of ${kind === "constitution" ? "points of Constitution" : "hit points"}.`);
  }
  return amount;
}

/** The hit points a Spell takes from a caster who is short of Mana, and only when it succeeds. Constitution never pays for it. */
export function hitPointsForMissingMana(missingMana: number): number {
  return Math.max(0, Math.ceil(missingMana / MANA_FOR_LIFE["hit-points"] - 0.000_001));
}

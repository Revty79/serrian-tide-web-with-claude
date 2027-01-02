import { parseDamageTypes } from "@/features/damage-types/damage-types";

// Rulings 29 to 31. An effect is a poison or venom only when it says so with the
// Damage Type Poison: its own, or that of the attack that carries it. Names and
// descriptions never decide it. What a poison does comes from its authored
// effects, and the G.O.D. decides whatever nobody has written down yet.

/** The Derived Ability that CON 40 gives. It never grows and is not Poison Immunity. */
export const POISON_RESISTANCE = "DA-CON-40-POISON-RESISTANCE";
/** The Special Ability, a Skill with its own progression. */
export const POISON_IMMUNITY = "Poison Immunity";

export const isPoison = (damageType: string | null | undefined) => !!damageType && parseDamageTypes(damageType).types.includes("Poison");

export type PoisonDefense = { name: string; note: string };
export type PoisonStanding = {
  /** What this person has against poison that no rule turns into a number yet. */
  defenses: PoisonDefense[];
  /** Poisons that already hurt this person again and again. */
  active: string[];
};

/** What is at work already, each once: "Bog Venom × 2". */
export const poisonsAtWork = (names: readonly string[]) => [...new Set(names)]
  .map((name) => { const times = names.filter((other) => other === name).length; return times > 1 ? `${name} × ${times}` : name; }).join(", ");

/** Why the G.O.D. has to look at this poison first, or nothing when the calculation stands. */
export function poisonQuestions(standing: PoisonStanding | undefined, repeats: boolean): string[] {
  if (!standing) return [];
  return [
    ...standing.defenses.map(({ name, note }) => `${name}: ${note}`),
    ...(repeats && standing.active.length ? [`Already poisoned by ${poisonsAtWork(standing.active)}. No rule says what a second poison does. Enter its damage to let both run, or prevent it.`] : []),
  ];
}

import type { SpellContainer } from "./models/spell";

/** How often a part of a Spell acts when its text says "each Round": the Rounds it names, then those in which it lingers.
 * With `open` the text names an end that only the G.O.D. can see, such as "until freed". */
export type EachRound = Readonly<{ rounds: number; more?: number; open?: true }>;

const counted = ["instantaneous", "combat-step", "combat-round", "lingering"];

export function eachRound(description: string | undefined, durations: SpellContainer["durations"]): EachRound | undefined {
  if (!description || !/\b(?:each|every|per) round\b/i.test(description)) return;
  const words = durations.map((duration) => duration.description ?? "").join("\n"), named = [...words.matchAll(/(\d+)\s+(?:combat\s+)?rounds?\b/gi)];
  const rounds = Math.max(1, ...named.map(([, number]) => Number(number)));
  // "Lingering (3 rounds)" is how long it acts. "Lingering (3 steps)" comes after that.
  const more = /lingering\s*\(\d+\s+rounds?\)/i.test(words) ? 0 : durations.reduce((sum, { ruleId, quantity }) => ruleId === "lingering" ? sum + quantity : sum, 0);
  const open = /\b(?:until|renewable)\b/i.test(description + "\n" + words) || durations.some(({ ruleId }) => !counted.includes(ruleId));
  return { rounds, ...(more > 0 ? { more } : {}), ...(open ? { open: true as const } : {}) };
}
export const describeEachRound = ({ rounds, more, open }: EachRound) => `Acts each Round · ${rounds === 1 ? "1 Round" : `${rounds} Rounds`}${more ? `, may linger ${more} more` : ""}${open ? ", then until the G.O.D. ends it" : ""}`;
/** One Spell can have several such parts. It goes on for as long as the longest. */
export const longest = (all: readonly EachRound[]): EachRound | undefined => !all.length ? undefined : {
  rounds: Math.max(...all.map(({ rounds }) => rounds)),
  ...(all.some(({ more }) => more) ? { more: Math.max(...all.map(({ more = 0 }) => more)) } : {}),
  ...(all.some(({ open }) => open) ? { open: true as const } : {}),
};

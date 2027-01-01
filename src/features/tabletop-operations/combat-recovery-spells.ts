import { combatObject as object } from "./combat-condition-state";

// Stable imported source identities, verified against the supplied catalog.
// Names/descriptions on a personal formula never authorize resurrection.
const SOURCES = {
  wellspring: "skill-28b72a29a435d069e1f7d2c444065a44bb3cb2c7be800f553fab9fc88df113c9",
  cycle: "skill-061f2434f971f446faa1faa0de29cf8016bd8f6966cfd50580dd4c625d53cd80",
} as const;
export type Revival = {
  /** The Health they come back with. */
  health: number;
  /** How many one cast brings back. */
  limit: number | null;
  /** They live only while the Spell lasts, with the wounds they have. What would still kill them when it ends does (owner's ruling of January 1, 2027). */
  borrowed: boolean;
};
/** Whether this Spell, cast by someone at their level, brings the dead back. */
export function revivalOf(authored: Record<string, unknown>): Revival | null {
  const casting = object(authored.casting);
  const level = String(casting.activeProgressiveTier ?? object(casting.caster).practitionerLevel);
  const rank = ["Apprentice", "Novice", "Master", "High Master", "Grand Master"].indexOf(level);
  if (authored.catalogSourceId === SOURCES.wellspring && rank === 4) return { health: 1, limit: 1, borrowed: false };
  if (authored.catalogSourceId === SOURCES.cycle && rank >= 3) return { health: 5, limit: null, borrowed: true };
  return null;
}

import { isLimbName, isVitalName, needsOwnRuling } from "./body-parts";

export type CombatBody = {
  totalDamage: number;
  totalMaximumHp: number | null;
  pools: { key: string; name: string; maximumHp: number | null; damage: number }[];
  locations: { number: number; name: string; poolKey: string | null; specialEffect?: unknown }[];
};
type Pool = CombatBody["pools"][number];
export type CombatHealthOutcome = {
  dead: boolean; unconscious: boolean; limbs: Pool[];
  /** The part that decided it. Null when it was the total. */
  pool: Pool | null;
  rule: "fatal-head" | "fatal-total" | "head-hp-zero" | "total-hp-exhausted" | null;
  reason: string;
};

/** What a body's Health means right now, by the owner's rulings of September 9
 * and December 31, 2026. A head, a neck of its own or a cephalothorax, and the
 * total of any body, are unconscious at 0 and dead at -1. A limb at 0 is only
 * lost. Name one HP pool to look at that part and the total, or none for all.
 * Nobody dies on borrowed life, and no part knocks them out. Only a total of 0 does. */
export function combatHealthOutcome(body: CombatBody, poolKey: string | null, borrowed = false): CombatHealthOutcome {
  const { totalDamage, totalMaximumHp } = body;
  const parts = body.pools.filter(({ key, maximumHp }) => (poolKey === null || key === poolKey) && maximumHp !== null && maximumHp > 0);
  // Several hit locations may point to one part. A part is what all of them agree it is.
  const every = (pool: Pool, named: (name: string) => boolean) => {
    const locations = body.locations.filter((entry) => entry.poolKey === pool.key);
    return named(pool.name) && locations.length > 0 && locations.every((entry) => named(entry.name) && !needsOwnRuling(entry.specialEffect));
  };
  // With more than one head, losing one is for the G.O.D. to decide.
  const oneHead = new Set(body.locations.filter(({ name }) => /head/i.test(name)).map((entry) => entry.poolKey)).size <= 1;
  const vital = oneHead && !borrowed ? parts.filter((pool) => every(pool, isVitalName)) : [];
  const left = (pool: Pool) => pool.maximumHp! - pool.damage;
  const limbs = parts.filter((pool) => left(pool) <= 0 && every(pool, isLimbName));
  const total = totalMaximumHp === null ? Infinity : totalMaximumHp - totalDamage;

  const none = { dead: false, unconscious: false, limbs, pool: null };
  const fatal = vital.find((pool) => left(pool) <= -1), out = vital.find((pool) => left(pool) <= 0);
  if (fatal) return { ...none, dead: true, pool: fatal, rule: "fatal-head", reason: `${fatal.name} at -1 Health or lower. Dead.` };
  if (total <= -1 && !borrowed) return { ...none, dead: true, rule: "fatal-total", reason: "Total Health at -1 or lower. Dead." };
  if (out) return { ...none, unconscious: true, pool: out, rule: "head-hp-zero", reason: `${out.name} at 0 Health. Unconscious.` };
  if (total <= 0) return { ...none, unconscious: true, rule: "total-hp-exhausted", reason: "Total Health at 0. Unconscious." };
  return { ...none, rule: null, reason: "" };
}

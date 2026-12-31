import { headDamageCondition, wholeBodyDamageCondition } from "./combat-condition-state";
import { limbDamageIncapacitates } from "./combat-limb-state";

export type CombatBody = {
  totalDamage: number;
  totalMaximumHp: number | null;
  pools: { key: string; name: string; maximumHp: number | null; damage: number }[];
  locations: { number: number; name: string; poolKey: string | null; specialEffect?: unknown }[];
};
type Pool = CombatBody["pools"][number];
export type CombatHealthOutcome = {
  dead: boolean; unconscious: boolean; incapacitated: boolean; limbs: Pool[];
  /** The part that decided it. Null when it was the total. */
  pool: Pool | null;
  rule: "fatal-head" | "fatal-whole-body" | "head-hp-zero" | "whole-body-hp-zero" | "total-hp-exhausted" | null;
  reason: string;
};

/** What a body's Health means right now: the owner's rules for the head, limbs,
 * one-part bodies and the total (docs/rules, 9 September and 31 December 2026).
 * Name one HP pool to check only that part, or none to check them all. */
export function combatHealthOutcome(body: CombatBody, poolKey: string | null): CombatHealthOutcome {
  const { locations, totalDamage, totalMaximumHp } = body;
  const pools = body.pools.filter(({ key }) => poolKey === null || key === poolKey);
  const head = (condition: "dead" | "unconscious") => pools.find((pool) => headDamageCondition({ poolDamage: pool.damage, poolKey: pool.key,
    poolName: pool.name, maximumHp: pool.maximumHp, locations, location: locations.find((entry) => entry.poolKey === pool.key) }) === condition);
  // Damage to a body that is all one part counts whether it was aimed there or at the whole of it.
  const whole = (condition: "dead" | "incapacitated") => pools.find((pool) => wholeBodyDamageCondition({ poolKey: pool.key,
    poolCount: body.pools.length, poolDamage: Math.max(pool.damage, totalDamage), maximumHp: pool.maximumHp, totalMaximumHp, locations }) === condition);
  const limbs = pools.filter((pool) => limbDamageIncapacitates({ poolKey: pool.key, poolName: pool.name, poolDamage: pool.damage, maximumHp: pool.maximumHp, locations }));
  const none = { dead: false, unconscious: false, incapacitated: false, limbs, pool: null };
  const fatalHead = head("dead"), fatalBody = whole("dead"), out = head("unconscious"), down = whole("incapacitated");
  if (fatalHead) return { ...none, dead: true, pool: fatalHead, rule: "fatal-head",
    reason: "Accumulated head damage reduced head HP to -1 or lower; the combatant is dead." };
  if (fatalBody) return { ...none, dead: true, pool: fatalBody, rule: "fatal-whole-body",
    reason: "Whole-body HP reached -1 or lower; the combatant is dead." };
  if (out) return { ...none, unconscious: true, incapacitated: true, pool: out, rule: "head-hp-zero",
    reason: "Head HP reached 0; the combatant is unconscious." };
  if (down) return { ...none, incapacitated: true, pool: down, rule: "whole-body-hp-zero",
    reason: "Whole-body HP reached 0; the combatant is incapacitated." };
  if (totalMaximumHp !== null && totalDamage >= totalMaximumHp) return { ...none, incapacitated: true, rule: "total-hp-exhausted",
    reason: "Total accumulated damage reached the authored HP maximum; unable to participate. Death requires a supported fatal rule or specific ruling." };
  return { ...none, rule: null, reason: "" };
}

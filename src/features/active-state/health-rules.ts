import type {
  ActiveHealthAnatomy,
  ActiveHealthPoolState,
  ActiveHealthState,
  ActiveHealthTrack,
  ActiveHealthView,
  LocalizedDamageInput,
  ResolvedLocalizedDamage,
} from "./models";
import { isVitalName } from "../tabletop-operations/body-parts";

const EPSILON = 0.000001;

function requirePositiveAmount(amount: number, label: string): number {
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error(`${label} must be a positive number.`);
  }
  return amount;
}

function poolDamageMap(pools: readonly ActiveHealthPoolState[]) {
  return new Map(pools.map((pool) => [pool.poolKey, pool]));
}

function setPoolDamage(
  pools: readonly ActiveHealthPoolState[],
  poolKey: string,
  poolName: string,
  damage: number,
): ActiveHealthPoolState[] {
  const existing = pools.find((pool) => pool.poolKey === poolKey);
  if (!existing) {
    return [...pools, { poolKey, poolNameSnapshot: poolName, damage }];
  }
  return pools.map((pool) =>
    pool.poolKey === poolKey
      ? { ...pool, poolNameSnapshot: poolName, damage }
      : pool,
  );
}

export function createEmptyActiveHealthState(characterId: number): ActiveHealthState {
  return { characterId, totalDamage: 0, pools: [], injuries: [] };
}

export function resolveLocalizedDamageTarget(
  anatomy: ActiveHealthAnatomy,
  input: LocalizedDamageInput,
): ResolvedLocalizedDamage {
  const amount = requirePositiveAmount(input.amount, "Damage");
  const hasLocation = input.hitLocationNumber !== null && input.hitLocationNumber !== undefined;
  const location = hasLocation
    ? anatomy.hitLocations.find((entry) => entry.result === input.hitLocationNumber)
    : null;

  if (hasLocation && !location) {
    throw new Error(`Hit Location ${input.hitLocationNumber} is not part of this anatomy.`);
  }

  const poolKey = location?.poolKey ?? input.poolKey?.trim() ?? "";
  if (!poolKey) {
    throw new Error("Damage requires a hit location mapped to an HP Pool or a direct HP Pool target.");
  }
  const pool = anatomy.pools.find((entry) => entry.key === poolKey);
  if (!pool) {
    throw new Error(`HP Pool ${JSON.stringify(poolKey)} is not part of the current anatomy.`);
  }
  if (location && !location.poolKey) {
    throw new Error(`Hit Location ${location.result} is not mapped to an HP Pool.`);
  }

  return {
    amount,
    poolKey: pool.key,
    poolName: pool.name,
    hitLocationNumber: location?.result ?? null,
    hitLocationName: location?.name ?? null,
  };
}

export function applyLocalizedDamage(
  state: ActiveHealthState,
  anatomy: ActiveHealthAnatomy,
  input: LocalizedDamageInput,
): ActiveHealthState {
  const target = resolveLocalizedDamageTarget(anatomy, input);
  const currentPoolDamage = poolDamageMap(state.pools).get(target.poolKey)?.damage ?? 0;
  return {
    ...state,
    totalDamage: state.totalDamage + target.amount,
    pools: setPoolDamage(
      state.pools,
      target.poolKey,
      target.poolName,
      currentPoolDamage + target.amount,
    ),
  };
}

export function applyAreaDamage(
  state: ActiveHealthState,
  anatomy: ActiveHealthAnatomy,
  poolKey: string,
  amountInput: number,
): ActiveHealthState {
  const amount = requirePositiveAmount(amountInput, "Damage");
  const pool = anatomy.pools.find((entry) => entry.key === poolKey);
  if (!pool) throw new Error(`HP Pool ${JSON.stringify(poolKey)} is not part of the current anatomy.`);
  const currentDamage = poolDamageMap(state.pools).get(poolKey)?.damage ?? 0;
  return {
    ...state,
    totalDamage: state.totalDamage + amount,
    pools: setPoolDamage(state.pools, pool.key, pool.name, currentDamage + amount),
  };
}

/** Whole-body damage reaches every part once, however many hit locations point
 * to it, and the total loses the sum. Name the amount for each part when armor
 * stopped a different share of it. */
export function applyFullBodyDamage(
  state: ActiveHealthState,
  anatomy: ActiveHealthAnatomy,
  amountInput: number,
  partAmounts?: Readonly<Record<string, number>>,
): ActiveHealthState {
  const amount = requirePositiveAmount(amountInput, "Damage");
  if (!anatomy.pools.length) return { ...state, totalDamage: state.totalDamage + amount };
  const damageByPool = poolDamageMap(state.pools);
  let pools = [...state.pools], lost = 0;
  for (const pool of anatomy.pools) {
    const dealt = partAmounts ? partAmounts[pool.key] ?? 0 : amount;
    if (!Number.isFinite(dealt) || dealt < 0) throw new Error(`Damage to ${pool.name} must be zero or more.`);
    if (dealt === 0) continue;
    pools = setPoolDamage(pools, pool.key, pool.name, (damageByPool.get(pool.key)?.damage ?? 0) + dealt);
    lost += dealt;
  }
  return { ...state, totalDamage: state.totalDamage + lost, pools };
}

/** Heals every injured part by up to the amount. The total gets back exactly
 * what the parts did. Damage that belongs to no part heals as one more part. */
export function applyFullBodyHealing(
  state: ActiveHealthState,
  amountInput: number,
): ActiveHealthState {
  const amount = requirePositiveAmount(amountInput, "Healing");
  const inParts = state.pools.reduce((sum, { damage }) => sum + damage, 0);
  const healed = state.pools.reduce((sum, { damage }) => sum + Math.min(damage, amount), 0)
    + Math.min(amount, Math.max(0, state.totalDamage - inParts));
  return {
    ...state,
    totalDamage: Math.max(0, state.totalDamage - healed),
    pools: state.pools.map((pool) => ({ ...pool, damage: Math.max(0, pool.damage - amount) })),
  };
}

/** Heals one part. The total gets back what the part did, and the rest of the treatment is lost. */
export function applyAreaHealing(
  state: ActiveHealthState,
  anatomy: ActiveHealthAnatomy,
  poolKey: string,
  amountInput: number,
): ActiveHealthState {
  const amount = requirePositiveAmount(amountInput, "Healing");
  const pool = anatomy.pools.find((entry) => entry.key === poolKey);
  if (!pool) throw new Error(`HP Pool ${JSON.stringify(poolKey)} is not part of the current anatomy.`);
  const currentDamage = poolDamageMap(state.pools).get(poolKey)?.damage ?? 0;
  const healed = Math.min(currentDamage, amount);
  return {
    ...state,
    totalDamage: Math.max(0, state.totalDamage - healed),
    pools: setPoolDamage(state.pools, pool.key, pool.name, currentDamage - healed),
  };
}

/** The injured parts of a body, the one that needs it most first: a Head or Neck that has nothing left,
 * then wherever the smallest share of its Health is left. */
function injuredParts(state: ActiveHealthState, anatomy: ActiveHealthAnatomy) {
  const body = anatomy.pools.map(({ key, name, maximumHp }) => ({ key, name, maximumHp }));
  const known = new Set(body.map(({ key }) => key));
  const gone = state.pools.filter(({ poolKey }) => !known.has(poolKey)).map(({ poolKey, poolNameSnapshot }) => ({ key: poolKey, name: poolNameSnapshot, maximumHp: null }));
  const damage = poolDamageMap(state.pools);
  return [...body, ...gone].flatMap(({ key, name, maximumHp }) => {
    const lost = damage.get(key)?.damage ?? 0;
    if (lost <= 0) return [];
    const left = maximumHp === null || maximumHp <= 0 ? 0 : (maximumHp - lost) / maximumHp;
    return [{ key, name, lost, left, first: isVitalName(name) && left <= 0 }];
  }).sort((a, b) => Number(b.first) - Number(a.first) || a.left - b.left);
}

/** Where healing for one part goes: to the part that was named, or else to the one that needs it most. */
export function partToHeal(state: ActiveHealthState, anatomy: ActiveHealthAnatomy, first?: string | null): string {
  const wanted = first?.trim().toLowerCase(), parts = injuredParts(state, anatomy).filter(({ key }) => anatomy.pools.some((pool) => pool.key === key));
  return (parts.find(({ key, name }) => key.toLowerCase() === wanted || name.trim().toLowerCase() === wanted) ?? parts[0] ?? anatomy.pools[0])?.key ?? "";
}

/** Healing that isn't for the whole body starts with one part. What that part doesn't need goes on to the
 * next, until it is used up or nothing is injured (owner's ruling of January 1, 2027). `first` is the part
 * the caster chose, by its key or its name. Without it, or when this body has no such part, it starts where
 * it is needed most. Damage that belongs to no part heals last. The total gets back exactly what was healed. */
export function applyMovingHealing(
  state: ActiveHealthState,
  anatomy: ActiveHealthAnatomy,
  amountInput: number,
  first?: string | null,
): ActiveHealthState {
  let rest = requirePositiveAmount(amountInput, "Healing");
  const wanted = first?.trim().toLowerCase(), parts = injuredParts(state, anatomy);
  const chosen = wanted ? parts.filter(({ key, name }) => key.toLowerCase() === wanted || name.trim().toLowerCase() === wanted) : [];
  const healed = new Map<string, number>();
  for (const { key, lost } of [...chosen, ...parts.filter((part) => !chosen.includes(part))]) {
    healed.set(key, Math.min(lost, rest));
    rest -= healed.get(key)!;
  }
  const inParts = state.pools.reduce((sum, { damage }) => sum + damage, 0);
  const elsewhere = Math.min(rest, Math.max(0, state.totalDamage - inParts));
  const total = [...healed.values()].reduce((sum, amount) => sum + amount, elsewhere);
  return {
    ...state,
    totalDamage: Math.max(0, state.totalDamage - total),
    pools: state.pools.map((pool) => ({ ...pool, damage: pool.damage - (healed.get(pool.poolKey) ?? 0) })),
  };
}

export function restoreAllHealth(state: ActiveHealthState, restoredAt = new Date()): ActiveHealthState {
  const timestamp = restoredAt.toISOString();
  return {
    ...state,
    totalDamage: 0,
    pools: state.pools.map((pool) => ({ ...pool, damage: 0 })),
    injuries: state.injuries.map((injury) =>
      injury.resolved
        ? injury
        : { ...injury, resolved: true, resolvedAt: timestamp, updatedAt: timestamp },
    ),
  };
}

function deriveTrack(
  name: string,
  maximumHp: number | null,
  damage: number,
): Omit<ActiveHealthTrack, "key" | "percentage" | "orphaned"> {
  if (maximumHp === null) {
    return { name, maximumHp: null, damage, remainingHp: null, overDamage: null };
  }
  return {
    name,
    maximumHp: Math.max(0, maximumHp),
    damage,
    remainingHp: Math.max(0, maximumHp - damage),
    overDamage: Math.max(0, damage - maximumHp),
  };
}

export function resolveActiveHealthView(
  anatomy: ActiveHealthAnatomy,
  state: ActiveHealthState,
): ActiveHealthView {
  const damageByPool = poolDamageMap(state.pools);
  const anatomyKeys = new Set(anatomy.pools.map((pool) => pool.key));
  const tracks: ActiveHealthTrack[] = anatomy.pools.map((pool) => ({
    key: pool.key,
    percentage: pool.percentage,
    orphaned: false,
    ...deriveTrack(pool.name, pool.maximumHp, damageByPool.get(pool.key)?.damage ?? 0),
  }));

  for (const persisted of state.pools) {
    if (!anatomyKeys.has(persisted.poolKey) && persisted.damage > EPSILON) {
      tracks.push({
        key: persisted.poolKey,
        percentage: null,
        orphaned: true,
        ...deriveTrack(persisted.poolNameSnapshot, null, persisted.damage),
      });
    }
  }

  return {
    ...state,
    anatomy,
    total: deriveTrack("Total Health", anatomy.totalMaximumHp, state.totalDamage),
    tracks,
    unresolvedInjuryCount: state.injuries.filter((injury) => !injury.resolved).length,
  };
}

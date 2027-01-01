import { isLimbName, isVitalName } from "./body-parts";

/** What aiming at a part costs on the roll, in percent: a limb 5, the head 10, the chest nothing
 * (owner's ruling of January 1, 2027). A Neck follows the head, as it does for injuries. */
export function calledShotPenalty(part: string): number {
  return isVitalName(part) ? 10 : isLimbName(part) ? 5 : 0;
}

export type AimPoint = Readonly<{ location: number; name: string; penalty: number }>;

/** Every part that can be aimed at, once each, although several rolls can hit it. */
export function aimPoints(locations: readonly Readonly<{ result: number; name: string; poolKey: string | null }>[]): AimPoint[] {
  const seen = new Set<string>();
  return [...locations].sort((a, b) => a.result - b.result).flatMap(({ result, name, poolKey }) => {
    const part = `${poolKey}\n${name.trim().toLowerCase()}`;
    if (poolKey === null || !name.trim() || seen.has(part)) return [];
    seen.add(part);
    return [{ location: result, name: name.trim(), penalty: calledShotPenalty(name) }];
  });
}

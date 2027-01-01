/** Fate Points at the start: given by the Campaign, or one 1d10 roll for each Character. */
export const FATE_SHARES = ["full", "half"] as const;
export const FATE_ROUNDINGS = ["up", "down"] as const;
export type FateShare = typeof FATE_SHARES[number];
export type FateRounding = typeof FATE_ROUNDINGS[number];
export type FateSetup = {
  fatePointMethod: "Assigned" | "Rolled";
  assignedFatePoints: number | null;
  /** Null in a Campaign from before this choice existed. Nobody rolls there until the G.O.D. makes it. */
  fatePointShare: FateShare | null;
  fatePointRounding: FateRounding | null;
};

export const rollsFatePoints = (setup: Pick<FateSetup, "fatePointMethod"> & Partial<Pick<FateSetup, "fatePointShare">>) =>
  setup.fatePointMethod === "Rolled" && !!setup.fatePointShare;

export function fatePointsFromRoll(roll: number, share: FateShare, rounding: FateRounding | null): number {
  if (!Number.isInteger(roll) || roll < 1 || roll > 10) throw new Error("A Fate Point roll is a whole number from 1 to 10.");
  if (share === "full") return roll;
  if (rounding === null) throw new Error("Choose whether half a Fate Point roll is rounded up or down.");
  return rounding === "up" ? Math.ceil(roll / 2) : Math.floor(roll / 2);
}

/** What a Character's own roll is worth in this Campaign, whatever its Fate Points say now. */
export const rolledFatePoints = (setup: Partial<Pick<FateSetup, "fatePointShare" | "fatePointRounding">>, roll: number | null | undefined) =>
  roll == null || !setup.fatePointShare ? null : fatePointsFromRoll(roll, setup.fatePointShare, setup.fatePointRounding ?? null);

/** What a saved draft may leave behind. Only the G.O.D. writes a number: a Player keeps what was given, rolled or changed by the G.O.D.
 * An empty field on a sheet that was open during the roll doesn't take the roll away. */
export const keptFatePoints = (setup: Pick<FateSetup, "fatePointMethod" | "assignedFatePoints">, { god, stored, written }: { god: boolean; stored: number | null; written: number | null }) =>
  (god ? written : null) ?? stored ?? (setup.fatePointMethod === "Rolled" ? null : setup.assignedFatePoints ?? 0);

export function describeFateRoll({ fatePointShare, fatePointRounding }: Pick<FateSetup, "fatePointShare" | "fatePointRounding">): string {
  return fatePointShare === "half" ? `Half of the 1d10 roll, rounded ${fatePointRounding === "down" ? "down" : "up"}` : "The full 1d10 roll";
}

/** What a Campaign keeps. Only the choices that count for its method are stored. */
export function normalizeFateSetup(input: { method: string; assigned: number | null; share: string | null; rounding: string | null }): FateSetup {
  if (input.method === "Assigned") {
    if (input.assigned === null || !Number.isInteger(input.assigned) || input.assigned < 0) throw new Error("Assigned Fate Points must be a whole number zero or greater.");
    return { fatePointMethod: "Assigned", assignedFatePoints: input.assigned, fatePointShare: null, fatePointRounding: null };
  }
  if (input.method !== "Rolled") throw new Error("Choose whether Fate Points are given or rolled.");
  const share = FATE_SHARES.find((value) => value === input.share), rounding = FATE_ROUNDINGS.find((value) => value === input.rounding);
  if (!share) throw new Error("Choose whether the full Fate Point roll counts, or half of it.");
  if (share === "half" && !rounding) throw new Error("Choose whether half a Fate Point roll is rounded up or down.");
  return { fatePointMethod: "Rolled", assignedFatePoints: null, fatePointShare: share, fatePointRounding: share === "half" ? rounding! : null };
}

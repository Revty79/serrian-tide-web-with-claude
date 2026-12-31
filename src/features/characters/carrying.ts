import { decimalMultiply, decimalSubtract } from "@/lib/decimal";

/**
 * Rulings 34 and 35. Carrying more than Strength allows is possible, but it
 * slows someone down: each 10% over takes 20% of their normal Movement, down
 * to nothing at 50%. No ruling covers the space between two steps, so only a
 * step that has been reached counts and the G.O.D. can decide otherwise.
 */
export type Load = { percentOver: number; movementPercent: number; betweenSteps: boolean };

export function carryingLoad(carried: number, capacity: number): Load {
  if (![carried, capacity].every((value) => Number.isFinite(value) && value >= 0)) throw new Error("Carrying needs a weight and a capacity.");
  const over = Math.max(0, decimalSubtract(carried, capacity));
  if (!over) return { percentOver: 0, movementPercent: 100, betweenSteps: false };
  if (!capacity) return { percentOver: Infinity, movementPercent: 0, betweenSteps: false };
  // The tiny margin only absorbs binary fractions, such as 0.3 of 3.
  const tenths = over * 10 / capacity;
  const steps = Math.min(5, Math.floor(tenths + 1e-9));
  return { percentOver: tenths * 10, movementPercent: 100 - steps * 20, betweenSteps: steps < 5 && tenths - steps > 1e-9 };
}

export function loadedMovement(movement: number, movementPercent: number): number {
  return Math.max(0, decimalMultiply(movement, movementPercent) / 100);
}

/** For example "12% over · Movement 80%", or nothing for someone within their capacity. */
export function overloadLabel(carried: number, capacity: number | null | undefined): string {
  if (capacity == null) return "";
  const { percentOver, movementPercent } = carryingLoad(carried, capacity);
  return percentOver ? `${percentOver === Infinity ? "" : `${Number(percentOver.toFixed(1))}% over · `}Movement ${movementPercent}%` : "";
}
